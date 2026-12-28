import { z } from 'zod';

// These rules follow the checks in supabase/migrations, not a general
// standard. A rule for a request accepts nothing the server refuses on form,
// apart from what is inside a cursor, which only the server reads. A rule for
// an answer accepts everything the server writes. Where a rule for a request
// is narrower than the server, its own comment says so.

export const whole = (min: number, max: number) =>
  z.number().int().min(min).max(max);

// private.as_uuid: any hex digit. z.uuid() also wants RFC version bits.
export const uuid = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$/);

const daysIn = (year: number, month: number) => {
  if (month !== 2) return [4, 6, 9, 11].includes(month) ? 30 : 31;
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
};

// private.as_time: its pattern, then a date on the calendar from year 1 and
// a time on the clock the server writes, 00:00:00 to 23:59:59. In a request
// that clock is narrower than the server: after its pattern, private.as_time
// casts to timestamptz, and the cast also takes 24:00:00 and a second
// numbered 60.
export const utcMoment = z
  .string()
  .regex(
    /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$/,
  )
  .refine((value) => {
    const [year, month, day, hour, minute, second] = value
      .split(/\D/)
      .map(Number);
    return (
      year >= 1 &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= daysIn(year, month) &&
      hour <= 23 &&
      minute <= 59 &&
      second <= 59
    );
  });

// A day as private.as_date takes it and Postgres writes it, 2026-11-27: the
// pattern, then the calendar a utcMoment is held to.
export const calendarDate = z
  .string()
  .refine(
    (value) =>
      /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) &&
      utcMoment.safeParse(`${value}T00:00:00Z`).success,
  );

export const centavos = whole(0, 2_000_000_000);

// Both bounds unknown, or both known and in order.
export const isCentavoRange = (min: number | null, max: number | null) =>
  min === null || max === null ? min === max : min <= max;

// A known amount, zero included, names what it is charged per.
export const hasBasis = (
  min: number | null,
  max: number | null,
  basis: string | null,
) => (min === null && max === null) || basis !== null;

export const moneyBasis = z.enum(['person', 'vehicle', 'group', 'item']);
export const fareBasis = z.enum(['person', 'vehicle', 'group']);
export const coversPeople = whole(1, 20);
export const partySize = whole(1, 20);

// A draft's version: 1 when it is opened, one more after every save. The
// column is a Postgres integer.
export const editVersion = whole(1, 2_147_483_647);

// Fields, not a schema: a request wraps them in z.strictObject and an answer
// in z.object.
export const pointFields = {
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
};

// What every command carries: the key its receipt is kept under, and when the
// app first sent it. Fields, not a schema: each command spreads them into its
// own strict request.
export const commandFields = { idempotencyKey: uuid, issuedAt: utcMoment };

// Postgres btrim: drops the listed characters from both ends and no others.
// A loop, because an end-anchored pattern backtracks on a long run of spaces.
const strip = (value: string, ends: string) => {
  let start = 0;
  let end = value.length;
  while (start < end && ends.includes(value.charAt(start))) start += 1;
  while (start < end && ends.includes(value.charAt(end - 1))) end -= 1;
  return value.slice(start, end);
};

// Half of a surrogate pair: a code point from U+D800 to U+DFFF. A string
// spreads into code points, a whole pair as one above U+FFFF, so only a half
// that stands alone comes out in that range.
const isHalfPair = (character: string) => {
  const point = character.codePointAt(0) ?? 0;
  return point >= 0xd800 && point <= 0xdfff;
};

// Clean the text, then refuse a control character, then half of a surrogate
// pair, then text over the limit, then empty text. Half a pair is not text
// the server could store: UTF-8 has no form for it. Its fault carries the
// code `format`, the server's word for a control character, because without
// a code it reads exactly as the fault of text over the limit. Postgres
// char_length counts code points, not UTF-16 units. Refusing empty text is
// narrower than the server: where a field is not required, private.as_text
// and private.as_prose read blank text as null.
const cleaned =
  (clean: (value: string) => string, allowed: RegExp) => (max: number) =>
    z
      .string()
      .overwrite(clean)
      .regex(allowed)
      .refine((value) => ![...value].some(isHalfPair), {
        params: { code: 'format' },
      })
      .refine((value) => [...value].length <= max)
      .min(1);

// private.as_text: one line of text.
export const text = cleaned(
  (value) => strip(value, ' \t\n\r'),
  /^[^\x00-\x1F\x7F]*$/,
);

// private.as_prose: several lines. Every line end becomes a line feed; tab
// and line feed may stay inside the text.
export const prose = cleaned(
  (value) => strip(value.replace(/\r\n?/g, '\n'), ' \t\n'),
  /^[^\x00-\x08\x0B\x0C\x0E-\x1F\x7F]*$/,
);

// Text in an answer is held to the CHECK on its column and to nothing more:
// never trimmed, line breaks kept. Zod counts the length of a string in code
// points, as Postgres char_length does. text() and prose() are for what a
// person typed.
export const chars = (min: number, max: number) => z.string().min(min).max(max);

// Where a list resumes and how many items a page holds, 20 when the limit is
// left out. An optional key is left out and never sent as null, which the
// server reads as a key left out. text() refuses a blank cursor, which the
// server reads as none.
export const pageFields = {
  cursor: text(1024).optional(),
  limit: whole(1, 50).optional(),
};

// One page of a list, as the server answers it.
export const page = <T extends z.ZodType>(item: T) =>
  z
    .object({
      items: z.array(item).max(50),
      nextCursor: chars(1, 1024).nullable(),
      hasMore: z.boolean(),
    })
    // The cursor is how the next page is asked for.
    .refine((list) => list.hasMore === (list.nextCursor !== null));
