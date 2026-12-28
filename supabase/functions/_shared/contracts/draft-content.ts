import { z } from 'zod';

import {
  calendarDate,
  centavos,
  chars,
  coversPeople,
  fareBasis,
  hasBasis,
  isCentavoRange,
  moneyBasis,
  pointFields,
  prose,
  text,
  utcMoment,
  uuid,
  whole,
} from './primitives';
import {
  hoursSchema,
  offerSchema,
  placeCategory,
  placeKind,
  priceKind,
  priceSchema,
  routeDirection,
  routeFees,
  routeVariant,
} from './public-reads';
import { routeAvailability } from './route-statuses';
import { travelMode } from './route-summary-v1';

// The body of a listing draft in supabase/migrations/007_drafts.sql: the
// content save_draft_v1 takes, and the content get_draft_v1 answers with.
//
// A save is strict and complete. private.replace_draft names the exact keys
// of every level, so a misspelled key fails here and not at the server, and a
// short body never clears something by leaving it out: a value nobody knows
// is sent as null. Blank text is refused. Where a value may be unknown, the
// server reads a blank as null; here the caller sends null, and nothing turns
// a blank into one.
//
// Left to the server, which alone can know them: whether an ID is already
// used by another place or revision, a route travelers were told is gone, a
// route's direction or variant changing, whether a photo is an upload of this
// place, and a check date more than five minutes ahead of the server's clock.
// The size of the whole request is checked by the save command's contract in
// draft-commands.ts, not here.
//
// A read is not strict: the server writes every key every time, with null for
// a value it does not know, and a key it adds later is dropped. It differs
// from a save in three ways, all on purpose:
// 1. What is read back is not a valid save until contact: null is added. The
//    server sends contact, and a read drops it.
// 2. A stored description or note may be the empty string, which its column
//    allows and a save refuses. Only data written outside a save holds one.
// 3. Text in a read is chars(): never trimmed, and held only to the length
//    of its column. A name read back may hold a line break, or spaces at its
//    ends, where a save takes one trimmed line.

// What a leg measures and what it costs are the same numbers in a save and in
// a read. Fields, not schemas: a save wraps them in z.strictObject and a read
// in z.object.
const legMeasures = {
  meters: whole(0, 1_000_000).nullable(),
  travelMinutes: whole(0, 1440).nullable(),
  waitMinutes: whole(0, 1440).nullable(),
  effort: whole(1, 5).nullable(),
};

// Null is an unknown fare and zero a free one. A leg is never charged per
// item.
const fareFields = {
  minCentavos: centavos.nullable(),
  maxCentavos: centavos.nullable(),
  basis: fareBasis.nullable(),
  coversPeople: coversPeople.nullable(),
};

// Money as private.as_money and the checks in 002 hold it, one rule to a
// check. Both ends of an amount are unknown, or both are known and in order.
// And a known amount, zero included, names what it is charged per. A basis
// may stand with no amount, and coversPeople with anything.
type Fare = {
  minCentavos: number | null;
  maxCentavos: number | null;
  basis: string | null;
};
const fareInOrder = (fare: Fare) =>
  isCentavoRange(fare.minCentavos, fare.maxCentavos);
const fareHasBasis = (fare: Fare) =>
  hasBasis(fare.minCentavos, fare.maxCentavos, fare.basis);

// Two IDs are one ID when they differ only in letter case: the server casts
// each to a uuid before it compares them.
const same = (id: string) => id.toLowerCase();
const distinct = (ids: string[]) => new Set(ids.map(same)).size === ids.length;

// A price of a route names a route of the same listing.
const feesNameRoutes = (listing: {
  routes: { routeId: string }[];
  prices: { routeId: string | null }[];
}) => {
  const routes = new Set(listing.routes.map((route) => same(route.routeId)));
  return listing.prices.every(
    (price) => price.routeId === null || routes.has(same(price.routeId)),
  );
};

// save_draft_v1 --------------------------------------------------------------

// Text a person typed: trimmed, and never blank.
const name = text(160).nullable();
const code = text(32).nullable();
const notes = prose(2000).nullable();

const point = z.strictObject(pointFields).nullable();

// The keys of opening hours, strict as every level of a save is. Their rules
// are those of a published place and are written once, in hoursSchema.
const hours = z
  .strictObject({
    timezone: hoursSchema.shape.timezone,
    days: z.array(
      z.strictObject({
        closed: z.boolean(),
        intervals: z.array(
          z.strictObject({ opens: z.number(), closes: z.number() }),
        ),
      }),
    ),
  })
  .refine((value) => hoursSchema.safeParse(value).success);

const place = z.strictObject({
  name,
  category: placeCategory.nullable(),
  kind: placeKind.nullable(),
  description: prose(5000).nullable(),
  area: z.strictObject({
    provinceCode: code,
    provinceName: name,
    municipalityCode: code,
    municipalityName: name,
    barangayCode: code,
    barangayName: name,
  }),
  location: point,
  hours: hours.nullable(),
  // Public contact details are personal data, and the server refuses them
  // until they have their privacy notice. The key is sent all the same.
  contact: z.null(),
  sourceLabel: name,
});

// Where a route starts or ends.
const end = z.strictObject({ name, point });

// A leg has no number: its place in the list is its sequence.
const leg = z.strictObject({
  mode: travelMode,
  fromName: name,
  toName: name,
  fromPoint: point,
  toPoint: point,
  signboard: name,
  ...legMeasures,
  fare: z.strictObject(fareFields).refine(fareInOrder).refine(fareHasBasis),
  operatingNotes: notes,
  transferNotes: notes,
});

const route = z.strictObject({
  routeId: uuid,
  direction: routeDirection,
  variant: routeVariant,
  origin: end,
  destination: end,
  sourceLabel: name,
  // When the route and its fares were last checked. No clock here: the
  // server refuses a moment more than five minutes ahead of its own.
  verifiedAt: utcMoment.nullable(),
  fareUpdatedAt: utcMoment.nullable(),
  availability: routeAvailability,
  accessNotes: notes,
  seasonalityNotes: notes,
  parkingNotes: notes,
  legs: z.array(leg).max(20),
});

const amount = {
  amountMinCentavos: centavos.nullable(),
  amountMaxCentavos: centavos.nullable(),
  basis: moneyBasis.nullable(),
  coversPeople: coversPeople.nullable(),
};
type Amount = {
  amountMinCentavos: number | null;
  amountMaxCentavos: number | null;
  basis: string | null;
};
const amountInOrder = (item: Amount) =>
  isCentavoRange(item.amountMinCentavos, item.amountMaxCentavos);
const amountHasBasis = (item: Amount) =>
  hasBasis(item.amountMinCentavos, item.amountMaxCentavos, item.basis);

const price = z
  .strictObject({
    priceId: uuid,
    routeId: uuid.nullable(),
    kind: priceKind,
    label: text(160),
    ...amount,
    optional: z.boolean(),
    unitLabel: name,
    notes,
  })
  .refine(amountInOrder)
  .refine(amountHasBasis)
  // Fuel, toll and parking belong to one route. Any other fee is the place's.
  .refine((fee) => routeFees.includes(fee.kind) === (fee.routeId !== null));

// Informational only: an offer never enters a total.
const offer = z
  .strictObject({
    offerId: uuid,
    title: text(160),
    description: prose(5000).nullable(),
    inclusions: notes,
    exclusions: notes,
    ...amount,
    validFrom: calendarDate.nullable(),
    validUntil: calendarDate.nullable(),
    terms: notes,
  })
  .refine(amountInOrder)
  .refine(amountHasBasis)
  // It does not end before it starts. Two days written alike compare as text.
  .refine(
    (deal) =>
      deal.validFrom === null ||
      deal.validUntil === null ||
      deal.validFrom <= deal.validUntil,
  );

// A photo's place in the list is its position.
const photo = z.strictObject({ assetId: uuid, altText: text(500).nullable() });

export const draftContentSchema = z
  .strictObject({
    place,
    // No ID twice in one save.
    routes: z
      .array(route)
      .max(8)
      .refine((list) => distinct(list.map((item) => item.routeId))),
    prices: z
      .array(price)
      .max(40)
      .refine((list) => distinct(list.map((item) => item.priceId))),
    offers: z
      .array(offer)
      .max(12)
      .refine((list) => distinct(list.map((item) => item.offerId))),
    photos: z
      .array(photo)
      .max(12)
      .refine((list) => distinct(list.map((item) => item.assetId))),
  })
  .refine(feesNameRoutes);

// get_draft_v1 ---------------------------------------------------------------

// Text in an answer is chars(): held to the CHECK on its column, never
// trimmed. A name has a character; a description or a note may have none.
const storedName = chars(1, 160).nullable();
const storedCode = chars(1, 32).nullable();
const storedNotes = chars(0, 2000).nullable();

const storedPoint = z.object(pointFields).nullable();

const storedEnd = z.object({ name: storedName, point: storedPoint });

const storedLeg = z.object({
  mode: travelMode,
  fromName: storedName,
  toName: storedName,
  fromPoint: storedPoint,
  toPoint: storedPoint,
  signboard: storedName,
  ...legMeasures,
  // The check on the fare columns holds both rules.
  fare: z.object(fareFields).refine(fareInOrder).refine(fareHasBasis),
  operatingNotes: storedNotes,
  transferNotes: storedNotes,
});

const storedRoute = z.object({
  routeId: uuid,
  direction: routeDirection,
  variant: routeVariant,
  origin: storedEnd,
  destination: storedEnd,
  sourceLabel: storedName,
  verifiedAt: utcMoment.nullable(),
  fareUpdatedAt: utcMoment.nullable(),
  availability: routeAvailability,
  accessNotes: storedNotes,
  seasonalityNotes: storedNotes,
  parkingNotes: storedNotes,
  legs: z.array(storedLeg).max(20),
});

export const storedDraftContentSchema = z
  .object({
    // The server also sends contact, null until public contact details have
    // their privacy notice. It is left undeclared on purpose, so that it is
    // dropped and no build stores a contact detail it was not designed to
    // hold.
    place: z.object({
      name: storedName,
      category: placeCategory.nullable(),
      kind: placeKind.nullable(),
      description: chars(0, 5000).nullable(),
      area: z.object({
        provinceCode: storedCode,
        provinceName: storedName,
        municipalityCode: storedCode,
        municipalityName: storedName,
        barangayCode: storedCode,
        barangayName: storedName,
      }),
      location: storedPoint,
      hours: hoursSchema.nullable(),
      sourceLabel: storedName,
    }),
    // The routes of one revision: their ID is their primary key.
    routes: z
      .array(storedRoute)
      .max(8)
      .refine((list) => distinct(list.map((item) => item.routeId))),
    // A draft and a published place are read through the same two functions,
    // so their own rules are those of priceSchema and offerSchema.
    prices: z.array(priceSchema).max(40),
    offers: z.array(offerSchema).max(12),
    photos: z
      .array(z.object({ assetId: uuid, altText: chars(1, 500).nullable() }))
      .max(12),
  })
  // A price's route is a row of the same revision: its foreign key.
  .refine(feesNameRoutes);

export type DraftContent = z.infer<typeof draftContentSchema>;
export type StoredDraftContent = z.infer<typeof storedDraftContentSchema>;
