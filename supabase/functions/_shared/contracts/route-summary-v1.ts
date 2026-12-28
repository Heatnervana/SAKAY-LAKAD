import { z } from 'zod';

import { partySize, utcMoment } from './primitives';

// The trip summary private.route_summary builds for one route, at
// calculationVersion 1. The server sends every key every time and writes null
// for a value it does not know. A rule that ties keys together mirrors how
// the server derives one from the other, so an answer that disagrees with
// itself is refused, not read one way or the other.

// In the order the server lists modes.
export const travelMode = z.enum([
  'walk',
  'jeepney',
  'tricycle',
  'habal_habal',
  'bus',
  'van',
  'boat',
  'train',
  'car',
  'other',
]);

// Postgres writes a uuid in lower case. A leg is its route and its number in
// that route, 1 to 999: the pattern private.as_units holds a request key to.
const id = '[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}';
const leg = `leg:${id}:[1-9][0-9]{0,2}`;
const unit = `${leg}|price:${id}`;
const matching = (pattern: string) =>
  z.string().regex(new RegExp(`^(${pattern})$`));

// A charge a traveler may set a unit count for: a leg fare or a listed price.
export const unitChargeKey = matching(unit);

// Any charge in an answer. A required: key marks a charge the listing should
// state and does not.
export const chargeKey = matching(
  `${unit}|required:(entrance|fuel|toll|parking)`,
);

const timeKey = matching(`${leg}:(travel|wait)`);

const assumption = z.enum([
  'capacity_needs_confirmation',
  'capacity_unchecked',
  'one_unit_assumed',
]);

// A sum over a party or over legs, so not held to the 2,000,000,000 of one
// amount: any whole number from zero that a client holds exactly.
const sum = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const costGroupSchema = z
  .object({
    knownSubtotalMin: sum,
    knownSubtotalMax: sum,
    totalMin: sum.nullable(),
    totalMax: sum.nullable(),
    complete: z.boolean(),
    missing: z.array(chargeKey),
    assumptions: z.array(z.object({ chargeKey, assumption })),
  })
  // One unit count multiplies both ends of a charge.
  .refine((group) => group.knownSubtotalMin <= group.knownSubtotalMax)
  // Complete means that no charge is missing, and nothing else.
  .refine((group) => group.complete === (group.missing.length === 0))
  // A complete group totals what is known. A group with an unknown charge
  // must never show a total.
  .refine((group) =>
    group.complete
      ? group.totalMin === group.knownSubtotalMin &&
        group.totalMax === group.knownSubtotalMax
      : group.totalMin === null && group.totalMax === null,
  );

// A total means every estimate is known. No total says less: a route with no
// legs has none, and nothing missing either.
const time = z
  .object({
    totalMinutes: sum.nullable(),
    knownMinutes: sum,
    missing: z.array(timeKey),
  })
  .refine(
    (value) =>
      value.totalMinutes === null ||
      (value.totalMinutes === value.knownMinutes && value.missing.length === 0),
  );

const modes = z
  .array(
    z.object({
      mode: travelMode,
      percent: z.number().int().min(0).max(100).nullable(),
    }),
  )
  .max(10)
  // The server adds the legs of one mode together.
  .refine((list) => new Set(list.map((item) => item.mode)).size === list.length)
  // Shares come for every mode or for none, rounded so that they add up to
  // exactly 100.
  .refine((list) => {
    const unknown = list.filter((item) => item.percent === null).length;
    const total = list.reduce((all, item) => all + (item.percent ?? 0), 0);
    return unknown === list.length || (unknown === 0 && total === 100);
  });

// The hardest leg sets the score, and the label only reads it out.
const effortLabel = (score: number | null) => {
  if (score === null) return null;
  if (score <= 2) return 'easy';
  return score === 3 ? 'moderate' : 'tough';
};

const effort = z
  .object({
    score: z.number().int().min(1).max(5).nullable(),
    label: z.enum(['easy', 'moderate', 'tough']).nullable(),
  })
  .refine((value) => value.label === effortLabel(value.score));

const freshnessState = z.enum(['unverified', 'outdated', 'current']);

// Unverified means no date, and only that. Whether a date is outdated was the
// server's call at its own time and a saved copy is read much later, so it is
// not judged again here.
const freshness = z
  .object({
    fareUpdatedAt: utcMoment.nullable(),
    verifiedAt: utcMoment.nullable(),
    fare: freshnessState,
    verification: freshnessState,
  })
  .refine(
    (value) => (value.fare === 'unverified') === (value.fareUpdatedAt === null),
  )
  .refine(
    (value) =>
      (value.verification === 'unverified') === (value.verifiedAt === null),
  );

export const routeSummarySchema = z.object({
  calculationVersion: z.literal(1),
  partySize,
  cost: z.object({
    transport: costGroupSchema,
    otherFees: costGroupSchema,
    optionalCharges: costGroupSchema,
  }),
  startingFareCentavos: sum.nullable(),
  time,
  modes,
  effort,
  freshness,
});

export type TravelMode = z.infer<typeof travelMode>;
export type CostGroup = z.infer<typeof costGroupSchema>;
export type RouteSummary = z.infer<typeof routeSummarySchema>;
