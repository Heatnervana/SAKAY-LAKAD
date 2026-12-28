import {
  routeAvailability,
  routeStatusSchema,
  routeStatusesDataSchema,
  routeStatusesRequestSchema,
  type RouteAvailability,
  type RouteStatus,
  type RouteStatusesData,
  type RouteStatusesRequest,
} from '@contracts/route-statuses';

const routeId = '11111111-1111-4111-8111-111111111111';
const revisionId = '22222222-2222-4222-8222-222222222222';
const at = '2026-12-01T04:05:06.123456Z';
const pair = { routeId, revisionId };
const seasonal: RouteAvailability = 'seasonal';

const current: RouteStatus = {
  routeId,
  status: 'current',
  currentRevisionId: revisionId,
  availability: 'open',
  reason: null,
  at,
};
const changed: RouteStatus = {
  routeId,
  status: 'changed',
  currentRevisionId: '33333333-3333-4333-8333-333333333333',
  availability: seasonal,
  reason: null,
  at,
};
const removed: RouteStatus = {
  routeId,
  status: 'removed',
  currentRevisionId: null,
  availability: null,
  reason: 'withdrawn',
  at,
};
const unavailable: RouteStatus = {
  routeId,
  status: 'unavailable',
  currentRevisionId: null,
  availability: null,
  reason: null,
  at: null,
};
const kinds = [current, changed, removed, unavailable];

const asks = (value: unknown) =>
  routeStatusesRequestSchema.safeParse(value).success;
const accepts = (value: unknown) => routeStatusSchema.safeParse(value).success;
const holds = (value: unknown) =>
  routeStatusesDataSchema.safeParse(value).success;

test('D08 a status request takes 1 to 50 pairs, repeats included', () => {
  const request: RouteStatusesRequest = { items: [pair] };
  expect(routeStatusesRequestSchema.parse(request)).toStrictEqual(request);
  expect(asks({ items: Array(50).fill(pair) })).toBe(true);
  expect(asks({ items: [] })).toBe(false);
  expect(asks({ items: Array(51).fill(pair) })).toBe(false);
});

test('D08 a status request refuses unknown keys and malformed pairs', () => {
  expect(asks({ items: [pair], partySize: 2 })).toBe(false);
  expect(asks({ items: [{ ...pair, placeId: routeId }] })).toBe(false);
  expect(asks({ items: [{ routeId }] })).toBe(false);
  expect(asks({ items: [{ revisionId }] })).toBe(false);
  expect(asks({ items: [{ ...pair, routeId: 'example-route' }] })).toBe(false);
  expect(asks({ items: [{ ...pair, revisionId: 'example-revision' }] })).toBe(
    false,
  );
  expect(asks({ items: [{ ...pair, revisionId: null }] })).toBe(false);
  expect(asks({ items: pair })).toBe(false);
  expect(asks({ items: null })).toBe(false);
  expect(asks({})).toBe(false);
  expect(asks([pair])).toBe(false);
});

test('D08 each kind of status parses to the answer as written', () => {
  for (const item of kinds)
    expect(routeStatusSchema.parse(item)).toStrictEqual(item);
  expect(routeStatusSchema.parse({ ...removed, reason: 'removed' })).toEqual({
    ...removed,
    reason: 'removed',
  });
  for (const availability of ['unknown', 'open', 'seasonal', 'closed']) {
    expect(routeAvailability.safeParse(availability).success).toBe(true);
    expect(accepts({ ...current, availability })).toBe(true);
  }

  const data: RouteStatusesData = { items: kinds };
  expect(routeStatusesDataSchema.parse(data)).toStrictEqual(data);
});

test('D08 additive status fields are dropped, not refused', () => {
  expect(routeStatusSchema.parse({ ...current, placeId: routeId })).toEqual(
    current,
  );
  expect(
    routeStatusesDataSchema.parse({
      items: [{ ...removed, placeId: routeId }],
      hasMore: false,
    }),
  ).toStrictEqual({ items: [removed] });
});

test('D08 a status that contradicts its kind is refused', () => {
  for (const item of [
    { ...current, currentRevisionId: null },
    { ...current, availability: null },
    { ...current, reason: 'removed' },
    { ...current, at: null },
    { ...changed, currentRevisionId: null },
    { ...changed, availability: null },
    { ...changed, reason: 'withdrawn' },
    { ...changed, at: null },
    { ...removed, currentRevisionId: revisionId },
    { ...removed, availability: 'closed' },
    { ...removed, reason: null },
    { ...removed, at: null },
    { ...unavailable, currentRevisionId: revisionId },
    { ...unavailable, availability: 'unknown' },
    { ...unavailable, reason: 'removed' },
    { ...unavailable, at },
  ])
    expect(accepts(item)).toBe(false);
});

test('D08 an unknown status, availability or reason is refused', () => {
  expect(accepts({ ...current, status: 'archived' })).toBe(false);
  expect(accepts({ ...current, availability: 'busy' })).toBe(false);
  expect(routeAvailability.safeParse('busy').success).toBe(false);
  expect(accepts({ ...removed, reason: 'expired' })).toBe(false);
  expect(accepts({ ...current, routeId: 'example-route' })).toBe(false);
  expect(accepts({ ...current, at: '2026-12-01' })).toBe(false);
});

test('D08 a status with a malformed ID or time is refused, whatever its kind', () => {
  for (const item of kinds)
    expect(accepts({ ...item, routeId: 'example-route' })).toBe(false);
  for (const item of [current, changed]) {
    expect(accepts({ ...item, currentRevisionId: 'example-revision' })).toBe(
      false,
    );
    expect(accepts({ ...item, at: '2026-12-01' })).toBe(false);
  }
  expect(accepts({ ...removed, at: '2026-12-01' })).toBe(false);
});

test('D08 a status missing any of its six keys is refused', () => {
  for (const item of kinds) {
    const keys = Object.keys(item);
    expect(keys).toHaveLength(6);
    for (const missing of keys)
      expect(
        accepts(
          Object.fromEntries(
            Object.entries(item).filter(([key]) => key !== missing),
          ),
        ),
      ).toBe(false);
  }
});

test('D08 a status answer holds at most 50 items', () => {
  expect(holds({ items: Array(50).fill(current) })).toBe(true);
  expect(holds({ items: Array(51).fill(current) })).toBe(false);
  expect(holds({ items: null })).toBe(false);
  expect(holds({})).toBe(false);
});

test('D08 a parsed status narrows by its kind', () => {
  const parsed = routeStatusSchema.parse(removed);
  if (parsed.status !== 'removed') throw new Error('Expected a removed route.');
  const reason: 'removed' | 'withdrawn' = parsed.reason;
  expect(reason).toBe('withdrawn');
});
