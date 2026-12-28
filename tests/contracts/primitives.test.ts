import { z } from 'zod';

import {
  calendarDate,
  centavos,
  chars,
  commandFields,
  coversPeople,
  editVersion,
  fareBasis,
  hasBasis,
  isCentavoRange,
  moneyBasis,
  page,
  pageFields,
  partySize,
  pointFields,
  prose,
  text,
  utcMoment,
  uuid,
} from '@contracts/primitives';

const accepts = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).success;

const id = '11111111-1111-4111-8111-111111111111';
// One character to the server, two UTF-16 units to JavaScript.
const emoji = '\u{1F600}';
// Those two units are a surrogate pair, and half of one is no character. Each
// half in the middle, at the very end and at the very start, then the two
// halves in the wrong order, then the first and the last code point of the
// range.
const halfPairs = [
  'Example \uD83D gate',
  'Example \uDE00 gate',
  'Example gate\uD83D',
  'Example gate\uDE00',
  '\uD83DExample gate',
  '\uDE00Example gate',
  '\uDE00\uD83D',
  'Example \uD800 gate',
  'Example \uDFFF gate',
];
const wholePair = 'Example \uD83D\uDE00 gate';
// The code points on either side of that range are characters.
const besideHalves = 'Example \uD7FF\uE000 gate';

test('D08 uuid accepts any hex digit in either case, as the server does', () => {
  for (const value of [
    id,
    'abcdef01-2345-6789-abcd-ef0123456789',
    'ABCDEF01-2345-6789-ABCD-EF0123456789',
    '00000000-0000-0000-0000-000000000001',
  ])
    expect(accepts(uuid, value)).toBe(true);
});

test('D08 uuid rejects every other shape', () => {
  for (const value of [
    '11111111-1111-4111-8111-11111111111',
    '11111111-1111-4111-8111-1111111111111',
    'g1111111-1111-4111-8111-111111111111',
    '{11111111-1111-4111-8111-111111111111}',
    '11111111111141118111111111111111',
    `${id}\n`,
    ` ${id}`,
    '',
    11111111,
    null,
    undefined,
  ])
    expect(accepts(uuid, value)).toBe(false);
});

test('D08 utcMoment accepts a UTC moment with up to six decimals', () => {
  for (const value of [
    '2026-11-27T05:00:00Z',
    '2026-11-27T05:00:00.1Z',
    '2026-11-27T05:00:00.123Z',
    '2026-11-27T05:00:00.123456Z',
    '2026-12-31T23:59:59.999999Z',
    '2024-02-29T00:00:00Z',
    '2000-02-29T00:00:00Z',
  ])
    expect(accepts(utcMoment, value)).toBe(true);
});

test('D08 utcMoment rejects other shapes and zones', () => {
  for (const value of [
    '2026-11-27T05:00:00.1234567Z',
    '2026-11-27T13:00:00+08:00',
    '2026-11-27T05:00:00+00:00',
    '2026-11-27T05:00:00',
    '2026-11-27 05:00:00Z',
    '2026-11-27',
    '2026-11-27T05:00Z',
    '2026-11-27T05:00:00.Z',
    '2026-11-27t05:00:00z',
    '2026-11-27T05:00:00Z\n',
    20261127,
    null,
  ])
    expect(accepts(utcMoment, value)).toBe(false);
});

test('D08 utcMoment rejects a date that is not on the calendar', () => {
  for (const value of [
    '2026-13-27T05:00:00Z',
    '2026-00-27T05:00:00Z',
    '2026-11-31T05:00:00Z',
    '2026-11-00T05:00:00Z',
    '2026-02-29T05:00:00Z',
    '1900-02-29T05:00:00Z',
    '0000-01-01T05:00:00Z',
  ])
    expect(accepts(utcMoment, value)).toBe(false);
});

// Every answer carries a server time, so a month of the wrong length would
// refuse every answer on its last day.
test('D08 utcMoment ends each month on its own last day', () => {
  const lastDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  lastDays.forEach((last, index) => {
    const month = String(index + 1).padStart(2, '0');
    expect(accepts(utcMoment, `2026-${month}-${last}T05:00:00Z`)).toBe(true);
    expect(accepts(utcMoment, `2026-${month}-${last + 1}T05:00:00Z`)).toBe(
      false,
    );
  });
  expect(accepts(utcMoment, '2024-02-30T05:00:00Z')).toBe(false);
});

// The server writes hours 00 to 23 and minutes and seconds 00 to 59.
test('D08 utcMoment rejects a time that is not on that clock', () => {
  for (const value of [
    '2026-11-27T24:00:00Z',
    '2026-11-27T25:00:00Z',
    '2026-11-27T05:60:00Z',
    '2026-11-27T05:00:60Z',
  ])
    expect(accepts(utcMoment, value)).toBe(false);
});

test('D08 calendarDate is a day on the calendar, written as the server writes it', () => {
  for (const value of ['2026-11-27', '2024-02-29', '0001-01-01', '9999-12-31'])
    expect(accepts(calendarDate, value)).toBe(true);
  for (const value of [
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '2026-11-00',
    '1900-02-29',
    '0000-01-01',
    '2026-2-03',
    '26-11-27',
    '2026/11/27',
    '20261127',
    '2026-11-27T00:00:00Z',
    ' 2026-11-27',
    '2026-11-27\n',
    '',
    20261127,
    null,
    undefined,
  ])
    expect(accepts(calendarDate, value)).toBe(false);
});

test('D08 centavos is a whole amount from zero to two billion', () => {
  expect(accepts(centavos, 0)).toBe(true);
  expect(accepts(centavos, 2_000_000_000)).toBe(true);
  for (const value of [-1, 2_000_000_001, 30.5, '3000', Number.NaN, null])
    expect(accepts(centavos, value)).toBe(false);
  expect(accepts(centavos.nullable(), null)).toBe(true);
});

test('D08 isCentavoRange needs both bounds unknown or both in order', () => {
  expect(isCentavoRange(null, null)).toBe(true);
  expect(isCentavoRange(0, 0)).toBe(true);
  expect(isCentavoRange(100, 200)).toBe(true);
  expect(isCentavoRange(200, 100)).toBe(false);
  expect(isCentavoRange(null, 100)).toBe(false);
  expect(isCentavoRange(100, null)).toBe(false);
});

test('D08 hasBasis wants a basis for a known amount, a free one included', () => {
  expect(hasBasis(null, null, null)).toBe(true);
  expect(hasBasis(null, null, 'person')).toBe(true);
  expect(hasBasis(1500, 2000, 'vehicle')).toBe(true);
  expect(hasBasis(0, 0, 'person')).toBe(true);
  expect(hasBasis(1500, 2000, null)).toBe(false);
  expect(hasBasis(0, 0, null)).toBe(false);
  expect(hasBasis(1500, null, null)).toBe(false);
  expect(hasBasis(null, 2000, null)).toBe(false);
});

test('D08 a leg fare has no item basis', () => {
  for (const basis of ['person', 'vehicle', 'group']) {
    expect(accepts(moneyBasis, basis)).toBe(true);
    expect(accepts(fareBasis, basis)).toBe(true);
  }
  expect(accepts(moneyBasis, 'item')).toBe(true);
  expect(accepts(fareBasis, 'item')).toBe(false);
  for (const basis of ['seat', 'Person', '', null]) {
    expect(accepts(moneyBasis, basis)).toBe(false);
    expect(accepts(fareBasis, basis)).toBe(false);
  }
});

test('D08 coversPeople and partySize count 1 to 20 people', () => {
  for (const people of [coversPeople, partySize]) {
    expect(accepts(people, 1)).toBe(true);
    expect(accepts(people, 20)).toBe(true);
    for (const value of [0, 21, 1.5, '2', null])
      expect(accepts(people, value)).toBe(false);
  }
});

test('D08 pointFields bound a point and leave unknown keys to the wrapper', () => {
  const request = z.strictObject(pointFields);
  const answer = z.object(pointFields);
  const point = { latitude: 1.5, longitude: 2.5 };

  expect(request.parse(point)).toEqual(point);
  expect(accepts(request, { latitude: 90, longitude: 180 })).toBe(true);
  expect(accepts(request, { latitude: -90, longitude: -180 })).toBe(true);
  for (const latitude of [90.0001, -90.0001])
    expect(accepts(request, { ...point, latitude })).toBe(false);
  for (const longitude of [180.0001, -180.0001])
    expect(accepts(request, { ...point, longitude })).toBe(false);
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, '1.5', null]) {
    expect(accepts(request, { ...point, latitude: value })).toBe(false);
    expect(accepts(request, { ...point, longitude: value })).toBe(false);
  }
  expect(accepts(request, { latitude: 1.5 })).toBe(false);

  expect(accepts(request, { ...point, altitude: 12 })).toBe(false);
  expect(answer.parse({ ...point, altitude: 12 })).toEqual(point);
});

test('D08 text trims space, tab, line feed and carriage return at the ends only', () => {
  const name = text(160);
  expect(name.parse(' \t\n\rExample gate\r\n\t ')).toBe('Example gate');
  expect(name.parse('Example  gate')).toBe('Example  gate');
  expect(name.parse('\u00A0Example gate\u00A0')).toBe(
    '\u00A0Example gate\u00A0',
  );
});

test('D08 text rejects a control character left after trimming', () => {
  for (const value of [
    'Example\tgate',
    'Example\ngate',
    'Example\rgate',
    'Example\u0000gate',
    'Example\u001Fgate',
    'Example\u007Fgate',
    'Example gate\u000B',
  ])
    expect(accepts(text(160), value)).toBe(false);
});

test('D08 text counts characters as the server does, after trimming', () => {
  const name = text(160);
  expect(emoji.length).toBe(2);
  expect(accepts(name, 'x'.repeat(160))).toBe(true);
  expect(accepts(name, 'x'.repeat(161))).toBe(false);
  expect(accepts(name, emoji.repeat(160))).toBe(true);
  expect(accepts(name, emoji.repeat(161))).toBe(false);
  expect(accepts(name, ` ${'x'.repeat(160)}\n`)).toBe(true);
});

test('D08 text rejects empty text and other types', () => {
  for (const value of ['', '   ', ' \t\n\r', 160, null, undefined])
    expect(accepts(text(160), value)).toBe(false);
});

test('D08 text rejects half of a surrogate pair and keeps a whole pair', () => {
  const name = text(160);
  expect(halfPairs.filter((value) => accepts(name, value))).toEqual([]);
  expect(wholePair).toBe(`Example ${emoji} gate`);
  expect(name.parse(wholePair)).toBe(wholePair);
  expect(name.parse(besideHalves)).toBe(besideHalves);
});

test('D08 prose turns every line end into a line feed', () => {
  const note = prose(2000);
  expect(note.parse('First line\r\nSecond line\rThird line\nLast line')).toBe(
    'First line\nSecond line\nThird line\nLast line',
  );
  expect(note.parse('First line\n\tSecond line')).toBe(
    'First line\n\tSecond line',
  );
});

test('D08 prose trims space, tab and line feed at the ends only', () => {
  const note = prose(2000);
  expect(note.parse(' \t\nEvidence line\n\t ')).toBe('Evidence line');
  expect(note.parse('\r\nEvidence line\r\n')).toBe('Evidence line');
  expect(note.parse('\u00A0Evidence line')).toBe('\u00A0Evidence line');
});

test('D08 prose rejects every other control character', () => {
  for (const value of [
    'First\u000BSecond',
    'First\u0000Second',
    'First\u007FSecond',
    'First\u0008Second',
    'First\u000CSecond',
    'First\u000ESecond',
    'First\u001FSecond',
  ])
    expect(accepts(prose(2000), value)).toBe(false);
});

test('D08 prose counts characters as the server does, after normalizing', () => {
  const note = prose(2000);
  expect(accepts(note, emoji.repeat(2000))).toBe(true);
  expect(accepts(note, emoji.repeat(2001))).toBe(false);
  expect(accepts(note, `${'x'.repeat(1000)}\r\n${'x'.repeat(999)}`)).toBe(true);
  expect(accepts(note, `${'x'.repeat(1000)}\r\n${'x'.repeat(1000)}`)).toBe(
    false,
  );
});

test('D08 prose rejects empty text and other types', () => {
  for (const value of ['', ' \t\n ', '\r\n', '\r', 2000, null, undefined])
    expect(accepts(prose(2000), value)).toBe(false);
});

test('D08 prose rejects half of a surrogate pair and keeps a whole pair', () => {
  const note = prose(2000);
  expect(halfPairs.filter((value) => accepts(note, value))).toEqual([]);
  expect(note.parse(wholePair)).toBe(wholePair);
  expect(note.parse(besideHalves)).toBe(besideHalves);
});

test('D08 half of a surrogate pair is told apart from text over the limit', () => {
  // The faults of a text as Zod states them: the kind of each, and the code
  // the contract gave it, if any.
  const faultsOf = (schema: z.ZodType, value: unknown) =>
    (schema.safeParse(value).error?.issues ?? []).map((issue) => ({
      code: issue.code,
      params: issue.code === 'custom' ? issue.params : undefined,
    }));
  // The server calls a control character `format` and text that is too long
  // `length` (005 lines 197 to 203). Half a pair and text over the limit are
  // both rules of the contract's own, which Zod states alike: so half a pair
  // carries the server's word, and text over the limit carries none. A
  // control character is refused by Zod's own check of a pattern.
  for (const schema of [text(160), prose(160)]) {
    expect(faultsOf(schema, halfPairs[0])).toStrictEqual([
      { code: 'custom', params: { code: 'format' } },
    ]);
    expect(faultsOf(schema, 'x'.repeat(161))).toStrictEqual([
      { code: 'custom', params: undefined },
    ]);
    expect(faultsOf(schema, 'Example\u0007gate')).toStrictEqual([
      { code: 'invalid_format', params: undefined },
    ]);
  }
});

test('D08 chars keeps text in an answer exactly as the server sent it', () => {
  const name = chars(1, 160);
  for (const value of [' Example gate\n', 'Example\tgate', '\u00A0', ' '])
    expect(name.parse(value)).toBe(value);
});

test('D08 chars counts characters as the server does', () => {
  const name = chars(1, 160);
  expect(accepts(name, 'x')).toBe(true);
  expect(accepts(name, 'x'.repeat(160))).toBe(true);
  expect(accepts(name, 'x'.repeat(161))).toBe(false);
  expect(accepts(name, emoji.repeat(160))).toBe(true);
  expect(accepts(name, emoji.repeat(161))).toBe(false);
  expect(accepts(chars(2, 4), emoji)).toBe(false);
  expect(accepts(chars(2, 4), emoji.repeat(2))).toBe(true);
});

test('D08 chars takes empty text only where the column does', () => {
  expect(accepts(chars(1, 160), '')).toBe(false);
  expect(accepts(chars(0, 2000), '')).toBe(true);
  for (const value of [160, null, undefined, ['x']])
    expect(accepts(chars(0, 2000), value)).toBe(false);
});

const sent = { idempotencyKey: id, issuedAt: '2026-11-27T05:00:00.123456Z' };

test('D08 commandFields carry the key of a receipt and the moment of sending', () => {
  const command = z.strictObject({ ...commandFields, placeId: uuid });
  expect(command.parse({ ...sent, placeId: id })).toEqual({
    ...sent,
    placeId: id,
  });
  expect(Object.keys(commandFields).sort()).toEqual([
    'idempotencyKey',
    'issuedAt',
  ]);
});

test('D08 commandFields refuse a key that is no UUID and a moment that is not UTC', () => {
  const command = z.strictObject(commandFields);
  expect(accepts(command, sent)).toBe(true);
  for (const value of [
    { ...sent, idempotencyKey: 'key-1' },
    { ...sent, idempotencyKey: null },
    { ...sent, issuedAt: '2026-11-27 05:00:00' },
    { ...sent, issuedAt: '2026-11-27T13:00:00+08:00' },
    { ...sent, issuedAt: 1795755600000 },
    { idempotencyKey: id },
    { issuedAt: sent.issuedAt },
    {},
  ])
    expect(accepts(command, value)).toBe(false);
});

test('D08 editVersion is a whole number from 1 that fits the column', () => {
  for (const value of [1, 2, 2_147_483_647])
    expect(accepts(editVersion, value)).toBe(true);
  for (const value of [0, -1, 2_147_483_648, 1.5, '1', null, undefined])
    expect(accepts(editVersion, value)).toBe(false);
});

test('D08 pageFields bound where a list resumes and how many items it returns', () => {
  const request = z.strictObject(pageFields);
  expect(request.parse({})).toEqual({});
  expect(request.parse({ cursor: ' abc ', limit: 50 })).toEqual({
    cursor: 'abc',
    limit: 50,
  });
  expect(accepts(request, { cursor: 'c'.repeat(1024), limit: 1 })).toBe(true);
  for (const value of [
    { cursor: 'c'.repeat(1025) },
    { cursor: '' },
    { cursor: '   ' },
    // One line: a line feed or a tab inside it is not trimmed away.
    { cursor: 'ab\ncd' },
    { cursor: 'ab\tcd' },
    { cursor: null },
    { limit: 0 },
    { limit: 51 },
    { limit: 1.5 },
    { limit: '20' },
    { limit: null },
  ])
    expect(accepts(request, value)).toBe(false);
});

const item = z.object({ n: z.number() });
const items = (count: number) =>
  Array.from({ length: count }, () => ({ n: 1 }));

test('D08 page has more exactly when it carries a cursor', () => {
  const list = page(item);
  const more = { items: items(2), nextCursor: 'abc', hasMore: true };
  const last = { items: items(2), nextCursor: null, hasMore: false };
  const empty = { items: [], nextCursor: null, hasMore: false };

  for (const value of [more, last, empty])
    expect(list.parse(value)).toEqual(value);
  expect(accepts(list, { ...more, hasMore: false })).toBe(false);
  expect(accepts(list, { ...last, hasMore: true })).toBe(false);
});

test('D08 page holds 50 whole items at most and a cursor the server could write', () => {
  const list = page(item);
  const last = { items: items(1), nextCursor: null, hasMore: false };
  const more = { items: items(1), nextCursor: 'abc', hasMore: true };

  expect(accepts(list, { ...last, items: items(50) })).toBe(true);
  expect(accepts(list, { ...last, items: items(51) })).toBe(false);
  expect(accepts(list, { ...last, items: [{ n: 'one' }] })).toBe(false);
  expect(accepts(list, { ...more, nextCursor: 'c'.repeat(1024) })).toBe(true);
  expect(accepts(list, { ...more, nextCursor: 'c'.repeat(1025) })).toBe(false);
  expect(accepts(list, { ...more, nextCursor: '' })).toBe(false);
  for (const key of Object.keys(more))
    expect(
      accepts(
        list,
        Object.fromEntries(
          Object.entries(more).filter(([name]) => name !== key),
        ),
      ),
    ).toBe(false);
});

test('D08 page drops a key the server adds later, in the page and in an item', () => {
  const last = { items: [{ n: 1 }], nextCursor: null, hasMore: false };
  expect(
    page(item).parse({ ...last, total: 3, items: [{ n: 1, extra: true }] }),
  ).toEqual(last);
});
