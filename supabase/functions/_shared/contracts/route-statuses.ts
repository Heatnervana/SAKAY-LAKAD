import { z } from 'zod';

import { utcMoment, uuid } from './primitives';

export const routeAvailability = z.enum([
  'unknown',
  'open',
  'seasonal',
  'closed',
]);

const pair = z.strictObject({ routeId: uuid, revisionId: uuid });

// The server does not refuse a repeated pair.
export const routeStatusesRequestSchema = z.strictObject({
  items: z.array(pair).min(1).max(50),
});

// The server sends all six keys for every item and null where one does not
// apply, so a combination it cannot send is refused here.
const published = {
  routeId: uuid,
  currentRevisionId: uuid,
  availability: routeAvailability,
  reason: z.null(),
  at: utcMoment,
};
const gone = {
  routeId: uuid,
  currentRevisionId: z.null(),
  availability: z.null(),
};

export const routeStatusSchema = z.discriminatedUnion('status', [
  z.object({ ...published, status: z.literal('current') }),
  z.object({ ...published, status: z.literal('changed') }),
  z.object({
    ...gone,
    status: z.literal('removed'),
    reason: z.enum(['removed', 'withdrawn']),
    at: utcMoment,
  }),
  // A route nobody published and a route that never existed look the same.
  z.object({
    ...gone,
    status: z.literal('unavailable'),
    reason: z.null(),
    at: z.null(),
  }),
]);

export const routeStatusesDataSchema = z.object({
  items: z.array(routeStatusSchema).max(50),
});

export type RouteAvailability = z.infer<typeof routeAvailability>;
export type RouteStatusesRequest = z.infer<typeof routeStatusesRequestSchema>;
export type RouteStatus = z.infer<typeof routeStatusSchema>;
export type RouteStatusesData = z.infer<typeof routeStatusesDataSchema>;
