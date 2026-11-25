import { z } from 'zod';

const key = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const label = z.string().trim().min(1).max(160);
const estimate = z.number().int().min(0).max(1440).nullable();
const centavos = z.number().int().min(0).max(10_000_000).nullable();
const leg = {
  boardAt: label,
  dropAt: label,
  minutes: estimate,
  waitMinutes: estimate,
  effort: z.number().int().min(1).max(5).nullable(),
};

const routeLeg = z.discriminatedUnion('mode', [
  z.strictObject({
    ...leg,
    mode: z.literal('ride'),
    vehicle: label,
    signboard: label,
    fare: z.strictObject({ centavos, basis: z.enum(['person', 'vehicle']) }),
  }),
  z.strictObject({
    ...leg,
    mode: z.literal('drive'),
    instruction: label,
    parkingCentavos: centavos,
  }),
  z.strictObject({
    ...leg,
    mode: z.literal('walk'),
    distanceMeters: z.number().int().positive().max(50_000),
  }),
]);

// This version accepts fictional itineraries only. A demo has no checked date.
export const routeSnapshotSchema = z.strictObject({
  version: z.literal(1),
  id: key,
  placeId: key,
  destination: label,
  origin: label,
  variant: z.enum(['commute', 'own-vehicle']),
  source: z.literal('demo'),
  lastChecked: z.null(),
  entranceCentavos: centavos,
  legs: z.array(routeLeg).min(1).max(12),
});

export type RouteSnapshot = z.infer<typeof routeSnapshotSchema>;
export type RouteLeg = RouteSnapshot['legs'][number];
