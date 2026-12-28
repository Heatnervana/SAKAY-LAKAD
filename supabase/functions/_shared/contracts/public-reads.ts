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
  page,
  pageFields,
  partySize,
  pointFields,
  text,
  utcMoment,
  uuid,
  whole,
} from './primitives';
import { routeAvailability } from './route-statuses';
import {
  routeSummarySchema,
  travelMode,
  unitChargeKey,
} from './route-summary-v1';

// The request and the answer of the three public reads in
// supabase/migrations/005_public_reads.sql. A request is strict at every
// level, so a misspelled key fails here and not at the server. An answer is
// not: the server writes every key every time, with null for a value it does
// not know, and a key it adds later is dropped.
//
// A published listing passed private.submission_problems, so what a
// submission must have is never null here, though its column may be.

export const placeCategory = z.enum([
  'restaurant',
  'cafe',
  'beach',
  'resort',
  'waterfall',
  'viewpoint',
  'attraction',
]);
export const placeKind = z.enum(['business', 'public_attraction']);
export const routeDirection = z.enum(['to_place', 'from_place']);
// With an underscore. Only the demo snapshot in route-snapshot.ts writes a
// hyphen.
export const routeVariant = z.enum(['commute', 'own_vehicle']);
export const priceKind = z.enum([
  'entrance',
  'guide',
  'rental',
  'fuel',
  'toll',
  'parking',
  'other',
]);

// Text in an answer is chars(): held to the CHECK on its column, never
// trimmed. text() is for what a person typed.
const name = chars(1, 160);
const notes = chars(0, 2000).nullable();

const point = z.object(pointFields);

// A whole day at most: a time of day counted from midnight, or how long a
// leg takes.
const minutes = whole(0, 1440);

export const areaSchema = z.object({
  municipalityCode: chars(1, 32),
  municipalityName: name,
  barangayName: name.nullable(),
});

export const photoSchema = z.object({
  assetId: uuid,
  displayOrder: z.number().int().min(1),
  altText: chars(1, 500).nullable(),
});

// Money as the checks in 002 hold it. Both ends of an amount are unknown, or
// both are known and in order: that is isCentavoRange. And a known amount,
// zero included, names what it is charged per: that is hasBasis.
const amount = {
  amountMinCentavos: centavos.nullable(),
  amountMaxCentavos: centavos.nullable(),
  basis: moneyBasis.nullable(),
  coversPeople: coversPeople.nullable(),
};

export const routeFees = ['fuel', 'toll', 'parking'];

export const priceSchema = z
  .object({
    priceId: uuid,
    routeId: uuid.nullable(),
    kind: priceKind,
    label: name,
    ...amount,
    optional: z.boolean(),
    unitLabel: name.nullable(),
    notes,
  })
  .refine((price) =>
    isCentavoRange(price.amountMinCentavos, price.amountMaxCentavos),
  )
  .refine((price) =>
    hasBasis(price.amountMinCentavos, price.amountMaxCentavos, price.basis),
  )
  // Fuel, toll and parking belong to one route. Any other fee is the place's.
  .refine(
    (price) => routeFees.includes(price.kind) === (price.routeId !== null),
  );

// Informational only: an offer never enters a total.
export const offerSchema = z
  .object({
    offerId: uuid,
    title: name,
    description: chars(0, 5000).nullable(),
    inclusions: notes,
    exclusions: notes,
    ...amount,
    validFrom: calendarDate.nullable(),
    validUntil: calendarDate.nullable(),
    terms: notes,
  })
  .refine((offer) =>
    isCentavoRange(offer.amountMinCentavos, offer.amountMaxCentavos),
  )
  .refine((offer) =>
    hasBasis(offer.amountMinCentavos, offer.amountMaxCentavos, offer.basis),
  )
  // It does not end before it starts. Two days written alike compare as text.
  .refine(
    (offer) =>
      offer.validFrom === null ||
      offer.validUntil === null ||
      offer.validFrom <= offer.validUntil,
  );

// private.as_hours: seven days from Monday in Manila time, each closed or with
// one or two spans that close after they open and do not overlap. A span past
// midnight is split across two days.
const interval = z
  .object({ opens: minutes, closes: minutes })
  .refine((span) => span.opens < span.closes);

const weekday = z
  .object({
    closed: z.boolean(),
    intervals: z
      .array(interval)
      .max(2)
      // A span may open the minute the one before it closes, and no earlier.
      .refine((spans) =>
        spans.every(
          (span, index) => index === 0 || spans[index - 1].closes <= span.opens,
        ),
      ),
  })
  .refine((day) => day.closed === (day.intervals.length === 0));

export const hoursSchema = z.object({
  timezone: z.literal('Asia/Manila'),
  days: z.array(weekday).length(7),
});

export const publishedLegSchema = z.object({
  sequence: z.number().int().min(1),
  mode: travelMode,
  fromName: name,
  toName: name,
  fromPoint: point.nullable(),
  toPoint: point.nullable(),
  signboard: name.nullable(),
  meters: whole(0, 1_000_000).nullable(),
  travelMinutes: minutes.nullable(),
  waitMinutes: minutes.nullable(),
  effort: whole(1, 5),
  // Null is an unknown fare and zero a free one. A leg is never charged per
  // item.
  fare: z
    .object({
      minCentavos: centavos.nullable(),
      maxCentavos: centavos.nullable(),
      basis: fareBasis.nullable(),
      coversPeople: coversPeople.nullable(),
    })
    .refine((fare) => isCentavoRange(fare.minCentavos, fare.maxCentavos))
    .refine((fare) => hasBasis(fare.minCentavos, fare.maxCentavos, fare.basis)),
  operatingNotes: notes,
  transferNotes: notes,
});

// search_places_v1 -----------------------------------------------------------

const { latitude, longitude } = pointFields;

// West of east and south of north, so a box never wraps. The server also
// refuses a box over 100 km from corner to corner. That takes a distance on
// the spheroid, so it is left to the server and not approximated here.
const box = z
  .strictObject({
    west: longitude,
    south: latitude,
    east: longitude,
    north: latitude,
  })
  .refine((value) => value.west < value.east && value.south < value.north);

// text() refuses blank text, which the server reads as an absent key. The
// caller leaves the key out; nothing here turns a blank into an absence.
export const searchPlacesRequestSchema = z
  .strictObject({
    query: text(80).optional(),
    categories: z
      .array(placeCategory)
      .min(1)
      .max(placeCategory.options.length)
      .refine((list) => new Set(list).size === list.length)
      .optional(),
    areaCode: text(32).optional(),
    center: z.strictObject(pointFields).optional(),
    radiusMeters: whole(1, 50_000).optional(),
    bbox: box.optional(),
    ...pageFields,
  })
  // A center and its radius come together or not at all.
  .refine(
    (request) =>
      (request.center === undefined) === (request.radiusMeters === undefined),
  )
  // One kind of area at most. With none, the server searches its pilot area.
  .refine(
    (request) =>
      [request.areaCode, request.center, request.bbox].filter(
        (area) => area !== undefined,
      ).length <= 1,
  );

// What a card and a place page say of one route.
const routeChoice = {
  routeId: uuid,
  direction: routeDirection,
  variant: routeVariant,
  originName: name,
  availability: routeAvailability,
  summary: routeSummarySchema,
};

export const placeCardSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  name,
  category: placeCategory,
  area: areaSchema,
  location: point,
  // Only a search around a center measures it, rounded to ten meters.
  distanceMeters: z.number().int().min(0).nullable(),
  heroAssetId: uuid.nullable(),
  // Null for a place nobody has documented a route to.
  route: z.object(routeChoice).nullable(),
});

export const searchPlacesDataSchema = page(placeCardSchema);

// get_place_v1 ---------------------------------------------------------------

export const getPlaceRequestSchema = z.strictObject({
  placeId: uuid,
  partySize: partySize.optional(),
});

// The server also sends contact, null until public contact details have their
// privacy notice. It is left undeclared on purpose, so that it is dropped and
// no build stores a contact detail it was not designed to hold.
export const placeDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  name,
  category: placeCategory,
  kind: placeKind,
  description: chars(0, 5000).nullable(),
  area: areaSchema,
  location: point,
  hours: hoursSchema.nullable(),
  sourceLabel: name,
  firstPublishedAt: utcMoment,
  publishedAt: utcMoment,
  photos: z.array(photoSchema).max(12),
  prices: z.array(priceSchema).max(40),
  offers: z.array(offerSchema).max(12),
  routes: z.array(z.object({ ...routeChoice, destinationName: name })).max(8),
});

// get_route_snapshot_v1 ------------------------------------------------------

export const getRouteSnapshotRequestSchema = z.strictObject({
  routeId: uuid,
  expectedRevisionId: uuid.optional(),
  partySize: partySize.optional(),
  // A unit count for each charge the traveler chose one for. A route has at
  // most 20 legs and a revision at most 40 prices.
  unitsByCharge: z
    .record(unitChargeKey, whole(1, 20))
    .refine((units) => Object.keys(units).length <= 60)
    .optional(),
});

const end = z.object({ name, point });

// The published route a traveler saves for offline use. routeSnapshotSchema is
// another thing: the demo snapshot.
export const publishedRouteSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    calculationVersion: z.literal(1),
    placeId: uuid,
    placeName: name,
    routeId: uuid,
    revisionId: uuid,
    direction: routeDirection,
    variant: routeVariant,
    origin: end,
    destination: end,
    availability: routeAvailability,
    accessNotes: notes,
    seasonalityNotes: notes,
    parkingNotes: notes,
    // A snapshot is complete or rejected. A route without legs is not
    // directions, so it is never read as one that can be saved; and the legs
    // are numbered 1, 2, 3 in order, so none is missing from the middle.
    legs: z
      .array(publishedLegSchema)
      .min(1)
      .max(20)
      .refine((legs) => legs.every((leg, index) => leg.sequence === index + 1)),
    prices: z.array(priceSchema).max(40),
    offers: z.array(offerSchema).max(12),
    photos: z.array(photoSchema).max(12),
    summary: routeSummarySchema,
    sourceLabel: name,
    verifiedAt: utcMoment.nullable(),
    fareUpdatedAt: utcMoment.nullable(),
    syncedAt: utcMoment,
  })
  // The prices of the place and of this route, never those of another route.
  // An ID is the same ID in upper case and in lower.
  .refine((snapshot) =>
    snapshot.prices.every(
      (price) =>
        price.routeId === null ||
        price.routeId.toLowerCase() === snapshot.routeId.toLowerCase(),
    ),
  );

export type PlaceCategory = z.infer<typeof placeCategory>;
export type PlaceKind = z.infer<typeof placeKind>;
export type RouteDirection = z.infer<typeof routeDirection>;
export type RouteVariant = z.infer<typeof routeVariant>;
export type PriceKind = z.infer<typeof priceKind>;
export type SearchPlacesRequest = z.infer<typeof searchPlacesRequestSchema>;
export type PlaceCard = z.infer<typeof placeCardSchema>;
export type SearchPlacesData = z.infer<typeof searchPlacesDataSchema>;
export type GetPlaceRequest = z.infer<typeof getPlaceRequestSchema>;
export type PlaceData = z.infer<typeof placeDataSchema>;
export type GetRouteSnapshotRequest = z.infer<
  typeof getRouteSnapshotRequestSchema
>;
export type PublishedLeg = z.infer<typeof publishedLegSchema>;
export type PublishedRouteSnapshot = z.infer<
  typeof publishedRouteSnapshotSchema
>;
