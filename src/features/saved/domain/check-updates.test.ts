import {
  routeStatusesRequestSchema,
  type RouteAvailability,
  type RouteStatus,
  type RouteStatusesRequest,
} from '@contracts/route-statuses';

import {
  maxItemsPerRequest,
  planUpdateCheck,
  readUpdateCheck,
  type SavedCopy,
} from './check-updates';

// Fictional IDs. Route A was saved at revision A, and so on.
const routeA = '11111111-1111-4111-8111-111111111111';
const routeB = '22222222-2222-4222-8222-222222222222';
const routeC = '33333333-3333-4333-8333-333333333333';
const routeD = '44444444-4444-4444-8444-444444444444';
const revisionA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const revisionB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const revisionC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const revisionD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const newerRevision = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

// The same IDs as a saved copy might hold them and as the server writes them.
const upperRoute = 'ABCDEF12-3456-4ABC-8DEF-ABCDEF123456';
const lowerRoute = 'abcdef12-3456-4abc-8def-abcdef123456';
const upperOtherRoute = 'ABCDEF12-3456-4ABC-8DEF-ABCDEF654321';
const lowerOtherRoute = 'abcdef12-3456-4abc-8def-abcdef654321';
const upperRevision = 'FEDCBA98-7654-4FED-8CBA-FEDCBA987654';
const lowerRevision = 'fedcba98-7654-4fed-8cba-fedcba987654';

const publishedAt = '2026-12-01T04:05:06.123456Z';
const removedAt = '2026-12-15T09:30:00.000000Z';

// Numbered checkable copies for the limit tests: copy 7 ends in 000000000007.
const copy = (n: number) => {
  const tail = String(n).padStart(12, '0');
  return {
    routeId: `00000000-0000-4000-8000-${tail}`,
    revisionId: `99999999-9999-4999-8999-${tail}`,
  };
};
const copies = (count: number) =>
  Array.from({ length: count }, (_, index) => copy(index + 1));

// What the server sends: all six keys, null where one does not apply.
const current = (
  routeId: string,
  currentRevisionId: string,
  availability: RouteAvailability = 'open',
): RouteStatus => ({
  routeId,
  status: 'current',
  currentRevisionId,
  availability,
  reason: null,
  at: publishedAt,
});
const changed = (
  routeId: string,
  currentRevisionId: string,
  availability: RouteAvailability = 'open',
): RouteStatus => ({
  routeId,
  status: 'changed',
  currentRevisionId,
  availability,
  reason: null,
  at: publishedAt,
});
const removed = (
  routeId: string,
  reason: 'removed' | 'withdrawn',
): RouteStatus => ({
  routeId,
  status: 'removed',
  currentRevisionId: null,
  availability: null,
  reason,
  at: removedAt,
});
const unavailable = (routeId: string): RouteStatus => ({
  routeId,
  status: 'unavailable',
  currentRevisionId: null,
  availability: null,
  reason: null,
  at: null,
});

const askA: RouteStatusesRequest = {
  items: [{ routeId: routeA, revisionId: revisionA }],
};
const askAB: RouteStatusesRequest = {
  items: [
    { routeId: routeA, revisionId: revisionA },
    { routeId: routeB, revisionId: revisionB },
  ],
};
const notClosed: RouteAvailability[] = ['unknown', 'open', 'seasonal'];

test('three checkable copies become one request in the order chosen', () => {
  // A caller's record may hold more than the two IDs. Only the IDs are sent.
  const first = {
    routeId: routeC,
    revisionId: revisionC,
    savedAt: publishedAt,
  };
  expect(
    planUpdateCheck([
      first,
      { routeId: upperRoute, revisionId: upperRevision },
      { routeId: routeA, revisionId: revisionA },
    ]),
  ).toEqual({
    requests: [
      {
        items: [
          { routeId: routeC, revisionId: revisionC },
          { routeId: upperRoute, revisionId: upperRevision },
          { routeId: routeA, revisionId: revisionA },
        ],
      },
    ],
    uncheckable: [],
  });
});

test('D08 a copy with no server revision or a malformed ID is not sent', () => {
  expect(
    planUpdateCheck([
      { routeId: routeA, revisionId: revisionA },
      { routeId: upperOtherRoute, revisionId: null },
      { routeId: 'demo-ilog-falls', revisionId: revisionD },
      { routeId: routeC, revisionId: revisionC },
      { routeId: routeD, revisionId: 'revision-4' },
      { routeId: upperRoute, revisionId: upperRevision },
    ]),
  ).toEqual({
    requests: [
      {
        items: [
          { routeId: routeA, revisionId: revisionA },
          { routeId: routeC, revisionId: revisionC },
          { routeId: upperRoute, revisionId: upperRevision },
        ],
      },
    ],
    // Listed exactly as given, upper case included.
    uncheckable: [upperOtherRoute, 'demo-ilog-falls', routeD],
  });

  // A near miss is malformed too: a leading space, one digit too many.
  expect(
    planUpdateCheck([
      {
        routeId: ' 11111111-1111-4111-8111-111111111111',
        revisionId: revisionA,
      },
      { routeId: routeB, revisionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb0' },
    ]),
  ).toEqual({
    requests: [],
    uncheckable: [' 11111111-1111-4111-8111-111111111111', routeB],
  });
});

test('D08 checkable copies are cut into requests of at most 50', () => {
  const sizes = (count: number) =>
    planUpdateCheck(copies(count)).requests.map(
      (request) => request.items.length,
    );
  expect(maxItemsPerRequest).toBe(50);
  expect(sizes(1)).toEqual([1]);
  expect(sizes(50)).toEqual([50]);
  expect(sizes(51)).toEqual([50, 1]);
  expect(sizes(100)).toEqual([50, 50]);
  expect(sizes(101)).toEqual([50, 50, 1]);

  // The cut keeps the order and drops nothing.
  const { requests, uncheckable } = planUpdateCheck(copies(51));
  expect(requests.flatMap((request) => request.items)).toEqual(copies(51));
  expect(requests[1].items).toEqual([
    {
      routeId: '00000000-0000-4000-8000-000000000051',
      revisionId: '99999999-9999-4999-8999-000000000051',
    },
  ]);
  expect(uncheckable).toEqual([]);
});

test('D08 nothing checkable means no request, never an empty one', () => {
  expect(planUpdateCheck([])).toEqual({ requests: [], uncheckable: [] });
  expect(
    planUpdateCheck([
      { routeId: 'demo-ilog-falls', revisionId: null },
      { routeId: 'demo-falls-commute', revisionId: null },
    ]),
  ).toEqual({
    requests: [],
    uncheckable: ['demo-ilog-falls', 'demo-falls-commute'],
  });
});

test('a route chosen twice is asked about once', () => {
  expect(
    planUpdateCheck([
      { routeId: routeA, revisionId: revisionA },
      { routeId: routeB, revisionId: revisionB },
      { routeId: routeA, revisionId: revisionA },
      // One route is one saved copy, so the first entry stands.
      { routeId: routeB, revisionId: newerRevision },
    ]),
  ).toEqual({
    requests: [
      {
        items: [
          { routeId: routeA, revisionId: revisionA },
          { routeId: routeB, revisionId: revisionB },
        ],
      },
    ],
    uncheckable: [],
  });
});

test('a server ID that differs only in letter case is still a repeat', () => {
  expect(
    planUpdateCheck([
      { routeId: upperRoute, revisionId: upperRevision },
      { routeId: lowerRoute, revisionId: lowerRevision },
    ]),
  ).toEqual({
    requests: [{ items: [{ routeId: upperRoute, revisionId: upperRevision }] }],
    uncheckable: [],
  });
});

// The device tells its own IDs apart by letter case, so a copy that differs
// only by it is another copy and must not drop out of the plan.
test('an ID the server never issued is a repeat only when written the same', () => {
  expect(
    planUpdateCheck([
      { routeId: 'demo-ilog-falls', revisionId: null },
      { routeId: 'Demo-Ilog-Falls', revisionId: null },
      { routeId: 'demo-ilog-falls', revisionId: null },
    ]),
  ).toEqual({
    requests: [],
    uncheckable: ['demo-ilog-falls', 'Demo-Ilog-Falls'],
  });
});

test('a repeat is skipped even when the first entry could not be checked', () => {
  expect(
    planUpdateCheck([
      { routeId: routeA, revisionId: null },
      { routeId: routeA, revisionId: revisionA },
      { routeId: 'demo-ilog-falls', revisionId: null },
      { routeId: 'demo-ilog-falls', revisionId: null },
    ]),
  ).toEqual({ requests: [], uncheckable: [routeA, 'demo-ilog-falls'] });
});

test('planning leaves the selection as it was given', () => {
  const selected: readonly SavedCopy[] = Object.freeze([
    Object.freeze({ routeId: routeA, revisionId: revisionA }),
    Object.freeze({ routeId: 'demo-ilog-falls', revisionId: null }),
    Object.freeze({ routeId: routeA, revisionId: revisionA }),
    Object.freeze({ routeId: routeB, revisionId: revisionB }),
  ]);
  const plan = planUpdateCheck(selected);
  expect(selected).toEqual([
    { routeId: routeA, revisionId: revisionA },
    { routeId: 'demo-ilog-falls', revisionId: null },
    { routeId: routeA, revisionId: revisionA },
    { routeId: routeB, revisionId: revisionB },
  ]);
  // A request holds its own items, not the caller's records.
  expect(plan.requests[0].items[0]).not.toBe(selected[0]);
});

test('D08 every planned request is one the contract accepts', () => {
  const richer = {
    routeId: routeB,
    revisionId: revisionB,
    savedAt: publishedAt,
  };
  const { requests, uncheckable } = planUpdateCheck([
    { routeId: 'demo-ilog-falls', revisionId: null },
    ...copies(51),
    copy(1),
    { routeId: routeA, revisionId: 'revision-1' },
    richer,
  ]);
  // Only the 52 checkable copies take up room: 51 numbered ones and route B.
  expect(requests.map((request) => request.items.length)).toEqual([50, 2]);
  expect(uncheckable).toEqual(['demo-ilog-falls', routeA]);
  for (const request of requests)
    expect(routeStatusesRequestSchema.safeParse(request).success).toBe(true);
});

test('a route with no public copy on the server is unavailable', () => {
  expect(readUpdateCheck(askA, { items: [unavailable(routeA)] })).toEqual([
    { routeId: routeA, kind: 'unavailable' },
  ]);
});

test('a removed route carries its reason and when it was removed', () => {
  expect(
    readUpdateCheck(askA, { items: [removed(routeA, 'withdrawn')] }),
  ).toEqual([
    { routeId: routeA, kind: 'removed', reason: 'withdrawn', removedAt },
  ]);
  expect(
    readUpdateCheck(askA, { items: [removed(routeA, 'removed')] }),
  ).toEqual([
    { routeId: routeA, kind: 'removed', reason: 'removed', removedAt },
  ]);
});

test('a closed route is closed, and says whether newer directions exist', () => {
  expect(
    readUpdateCheck(askA, { items: [current(routeA, revisionA, 'closed')] }),
  ).toEqual([
    {
      routeId: routeA,
      kind: 'closed',
      revisionId: revisionA,
      publishedAt,
      newer: false,
    },
  ]);
  expect(
    readUpdateCheck(askA, {
      items: [changed(routeA, newerRevision, 'closed')],
    }),
  ).toEqual([
    {
      routeId: routeA,
      kind: 'closed',
      revisionId: newerRevision,
      publishedAt,
      newer: true,
    },
  ]);
});

test('a replaced route that is not closed has an update', () => {
  for (const availability of notClosed)
    expect(
      readUpdateCheck(askA, {
        items: [changed(routeA, newerRevision, availability)],
      }),
    ).toEqual([
      {
        routeId: routeA,
        kind: 'update',
        revisionId: newerRevision,
        publishedAt,
      },
    ]);
});

test('an unchanged route that is not closed needs no notice', () => {
  for (const availability of notClosed)
    expect(
      readUpdateCheck(askA, {
        items: [current(routeA, revisionA, availability)],
      }),
    ).toEqual([{ routeId: routeA, kind: 'none' }]);
});

test('IDs match in either letter case and a notice keeps the ID asked', () => {
  const request: RouteStatusesRequest = {
    items: [
      { routeId: upperRoute, revisionId: upperRevision },
      { routeId: upperOtherRoute, revisionId: revisionB },
    ],
  };
  expect(
    readUpdateCheck(request, {
      items: [
        current(lowerRoute, lowerRevision),
        changed(lowerOtherRoute, newerRevision),
      ],
    }),
  ).toEqual([
    { routeId: upperRoute, kind: 'none' },
    {
      routeId: upperOtherRoute,
      kind: 'update',
      revisionId: newerRevision,
      publishedAt,
    },
  ]);
});

// The route is written the same way on both sides here, so only the letter
// case of the revision is in question.
test('an unchanged revision matches in either letter case', () => {
  expect(
    readUpdateCheck(
      { items: [{ routeId: lowerRoute, revisionId: upperRevision }] },
      { items: [current(lowerRoute, lowerRevision)] },
    ),
  ).toEqual([{ routeId: lowerRoute, kind: 'none' }]);
});

test('changed to the same revision in another letter case is refused', () => {
  expect(
    readUpdateCheck(
      { items: [{ routeId: lowerRoute, revisionId: upperRevision }] },
      { items: [changed(lowerRoute, lowerRevision)] },
    ),
  ).toBeNull();
});

test('an answer with the wrong number of items is refused whole', () => {
  // Shorter than the request.
  expect(
    readUpdateCheck(askAB, { items: [current(routeA, revisionA)] }),
  ).toBeNull();
  expect(readUpdateCheck(askAB, { items: [] })).toBeNull();
  // Longer than the request.
  expect(
    readUpdateCheck(askAB, {
      items: [
        current(routeA, revisionA),
        current(routeB, revisionB),
        current(routeC, revisionC),
      ],
    }),
  ).toBeNull();
});

test('an answer about another route at any position is refused whole', () => {
  // Two items swapped.
  expect(
    readUpdateCheck(askAB, {
      items: [current(routeB, revisionB), current(routeA, revisionA)],
    }),
  ).toBeNull();
  // Right until its last item.
  expect(
    readUpdateCheck(askAB, {
      items: [current(routeA, revisionA), unavailable(routeC)],
    }),
  ).toBeNull();
});

test('a status that contradicts the revisions is refused whole', () => {
  // Current, but at another revision than the one asked about.
  expect(
    readUpdateCheck(askA, { items: [current(routeA, newerRevision)] }),
  ).toBeNull();
  expect(
    readUpdateCheck(askA, {
      items: [current(routeA, newerRevision, 'closed')],
    }),
  ).toBeNull();
  // Changed, but to the revision the copy already has.
  expect(
    readUpdateCheck(askA, { items: [changed(routeA, revisionA)] }),
  ).toBeNull();
  expect(
    readUpdateCheck(askA, { items: [changed(routeA, revisionA, 'closed')] }),
  ).toBeNull();
  // One contradiction refuses the sound item beside it.
  expect(
    readUpdateCheck(askAB, {
      items: [current(routeA, revisionA), current(routeB, newerRevision)],
    }),
  ).toBeNull();
});

test('notices come back in the order asked', () => {
  const request: RouteStatusesRequest = {
    items: [
      { routeId: routeD, revisionId: revisionD },
      { routeId: routeB, revisionId: revisionB },
      { routeId: routeC, revisionId: revisionC },
      { routeId: routeA, revisionId: revisionA },
    ],
  };
  expect(
    readUpdateCheck(request, {
      items: [
        removed(routeD, 'removed'),
        changed(routeB, newerRevision, 'seasonal'),
        unavailable(routeC),
        current(routeA, revisionA, 'unknown'),
      ],
    }),
  ).toEqual([
    { routeId: routeD, kind: 'removed', reason: 'removed', removedAt },
    {
      routeId: routeB,
      kind: 'update',
      revisionId: newerRevision,
      publishedAt,
    },
    { routeId: routeC, kind: 'unavailable' },
    { routeId: routeA, kind: 'none' },
  ]);
});
