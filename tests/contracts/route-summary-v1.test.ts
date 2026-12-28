import type { z } from 'zod';

import {
  chargeKey,
  costGroupSchema,
  routeSummarySchema,
  travelMode,
  unitChargeKey,
  type CostGroup,
  type RouteSummary,
  type TravelMode,
} from '@contracts/route-summary-v1';

const accepts = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).success;

// Where the schema finds fault with a summary. Each rule that ties keys
// together is one check on the object holding them, so a summary that breaks
// only that rule has one fault, at that object and not at a key.
const faults = (value: unknown) =>
  routeSummarySchema
    .safeParse(value)
    .error?.issues.map((issue) => issue.path.join('.')) ?? [];

const without = (value: object, missing: string) =>
  Object.fromEntries(Object.entries(value).filter(([key]) => key !== missing));

const routeId = '11111111-1111-4111-8111-111111111111';
const priceId = '22222222-2222-4222-8222-222222222222';
// Hex digits past 9, which tell lower case from upper.
const lettered = 'abcdef01-2345-6789-abcd-ef0123456789';
const ride = `leg:${routeId}:1`;
const hire = `leg:${routeId}:2`;
const fee = `price:${priceId}`;
const most = Number.MAX_SAFE_INTEGER;
const everyMode: TravelMode[] = [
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
];

// The worked examples in docs/backend/summaries.md, written out by hand. One
// traveler pays 2,000 centavos a person on leg 1 and 10,000 a vehicle on leg
// 2, where the server assumes one vehicle.
const transport: CostGroup = {
  knownSubtotalMin: 12_000,
  knownSubtotalMax: 12_000,
  totalMin: 12_000,
  totalMax: 12_000,
  complete: true,
  missing: [],
  assumptions: [{ chargeKey: hire, assumption: 'one_unit_assumed' }],
};
// The 3,000 entrance fee stays apart.
const otherFees: CostGroup = {
  knownSubtotalMin: 3000,
  knownSubtotalMax: 3000,
  totalMin: 3000,
  totalMax: 3000,
  complete: true,
  missing: [],
  assumptions: [],
};
// A group with no charge in it is complete at zero.
const nothing: CostGroup = {
  knownSubtotalMin: 0,
  knownSubtotalMax: 0,
  totalMin: 0,
  totalMax: 0,
  complete: true,
  missing: [],
  assumptions: [],
};
// Two travelers and no vehicle count: their fares are known and the vehicle
// is not.
const open: CostGroup = {
  knownSubtotalMin: 4000,
  knownSubtotalMax: 4000,
  totalMin: null,
  totalMax: null,
  complete: false,
  missing: [hire],
  assumptions: [],
};

const valid: RouteSummary = {
  calculationVersion: 1,
  partySize: 1,
  cost: { transport, otherFees, optionalCharges: nothing },
  startingFareCentavos: 12_000,
  // Travel of 10, 15 and 5 minutes, and waits of 5, 0 and 0.
  time: { totalMinutes: 35, knownMinutes: 35, missing: [] },
  // The shares of that travel, in the server's order of modes and not in the
  // order of the legs.
  modes: [
    { mode: 'walk', percent: 17 },
    { mode: 'jeepney', percent: 33 },
    { mode: 'tricycle', percent: 50 },
  ],
  // Efforts of 1, 3 and 2.
  effort: { score: 3, label: 'moderate' },
  freshness: {
    fareUpdatedAt: '2026-11-27T05:00:00.000000Z',
    verifiedAt: '2026-11-20T05:00:00.000000Z',
    fare: 'current',
    verification: 'current',
  },
};

const withTransport = (group: unknown) => ({
  ...valid,
  cost: { ...valid.cost, transport: group },
});

test('D08 travel modes are the ten the server knows, in its order', () => {
  expect(everyMode).toHaveLength(10);
  expect(travelMode.options).toStrictEqual(everyMode);
  for (const mode of everyMode) expect(accepts(travelMode, mode)).toBe(true);
  for (const mode of [
    'ride',
    'drive',
    'ferry',
    'Walk',
    'habal-habal',
    '',
    null,
  ])
    expect(accepts(travelMode, mode)).toBe(false);
});

test('D08 a charge key names a leg fare, a listed price or a required charge', () => {
  for (const key of [
    ride,
    `leg:${routeId}:20`,
    `leg:${routeId}:999`,
    `leg:${lettered}:7`,
    fee,
    `price:${lettered}`,
  ]) {
    expect(accepts(unitChargeKey, key)).toBe(true);
    expect(accepts(chargeKey, key)).toBe(true);
  }
  for (const kind of ['entrance', 'fuel', 'toll', 'parking'])
    expect(accepts(chargeKey, `required:${kind}`)).toBe(true);
});

test('D08 a unit count is never set for a required charge', () => {
  for (const kind of ['entrance', 'fuel', 'toll', 'parking'])
    expect(accepts(unitChargeKey, `required:${kind}`)).toBe(false);
});

test('D08 a charge key in any other shape is refused', () => {
  const upper = lettered.toUpperCase();
  for (const key of [
    `leg:${upper}:1`,
    `price:${upper}`,
    fee.toUpperCase(),
    `leg:${routeId}:0`,
    `leg:${routeId}:1000`,
    `leg:${routeId}:01`,
    `leg:${routeId}:`,
    `leg:${routeId}`,
    `${ride}:wait`,
    'price:',
    `${fee}:1`,
    `price:${priceId.slice(1)}`,
    'required:guide',
    'required:',
    `required:${priceId}`,
    `offer:${priceId}`,
    priceId,
    ` ${fee}`,
    `${fee}\n`,
    '',
    1,
    null,
  ]) {
    expect(accepts(unitChargeKey, key)).toBe(false);
    expect(accepts(chargeKey, key)).toBe(false);
  }
});

test('D08 the worked example parses to the summary as written', () => {
  expect(routeSummarySchema.parse(valid)).toStrictEqual(valid);
  for (const group of [transport, otherFees, nothing, open])
    expect(costGroupSchema.parse(group)).toStrictEqual(group);
});

test('D08 a key the server adds later is dropped at every level', () => {
  const more = { added: true };
  const [assumed] = transport.assumptions;
  expect(
    routeSummarySchema.parse({
      ...valid,
      ...more,
      cost: {
        ...more,
        transport: {
          ...transport,
          ...more,
          assumptions: [{ ...assumed, ...more }],
        },
        otherFees: { ...otherFees, ...more },
        optionalCharges: { ...nothing, ...more },
      },
      time: { ...valid.time, ...more },
      modes: valid.modes.map((share) => ({ ...share, ...more })),
      effort: { ...valid.effort, ...more },
      freshness: { ...valid.freshness, ...more },
    }),
  ).toStrictEqual(valid);
  expect(costGroupSchema.parse({ ...open, ...more })).toStrictEqual(open);
});

test('D08 a summary with every unknown explicit parses', () => {
  const unknown: RouteSummary = {
    calculationVersion: 1,
    partySize: 2,
    cost: {
      transport: {
        knownSubtotalMin: 4000,
        knownSubtotalMax: 4000,
        totalMin: null,
        totalMax: null,
        complete: false,
        missing: [hire, fee, 'required:toll'],
        assumptions: [],
      },
      otherFees: {
        knownSubtotalMin: 0,
        knownSubtotalMax: 0,
        totalMin: null,
        totalMax: null,
        complete: false,
        missing: ['required:entrance'],
        assumptions: [],
      },
      optionalCharges: nothing,
    },
    startingFareCentavos: null,
    time: {
      totalMinutes: null,
      knownMinutes: 30,
      missing: [`${hire}:wait`, `leg:${routeId}:3:travel`],
    },
    modes: [
      { mode: 'walk', percent: null },
      { mode: 'jeepney', percent: null },
      { mode: 'tricycle', percent: null },
    ],
    effort: { score: null, label: null },
    freshness: {
      fareUpdatedAt: null,
      verifiedAt: null,
      fare: 'unverified',
      verification: 'unverified',
    },
  };
  expect(routeSummarySchema.parse(unknown)).toStrictEqual(unknown);
});

// No leg means no fare, no time, no mode and no effort to report.
test('D08 a route with no legs parses', () => {
  const bare: RouteSummary = {
    ...valid,
    cost: { ...valid.cost, transport: nothing },
    startingFareCentavos: null,
    time: { totalMinutes: null, knownMinutes: 0, missing: [] },
    modes: [],
    effort: { score: null, label: null },
  };
  expect(routeSummarySchema.parse(bare)).toStrictEqual(bare);
});

test('D08 a summary missing a key or a whole part is refused', () => {
  const [assumed] = transport.assumptions;
  const [share] = valid.modes;
  const lacking = [
    ...Object.keys(valid).map((key) => without(valid, key)),
    ...Object.keys(valid.cost).map((key) => ({
      ...valid,
      cost: without(valid.cost, key),
    })),
    ...Object.keys(transport).map((key) =>
      withTransport(without(transport, key)),
    ),
    ...Object.keys(assumed).map((key) =>
      withTransport({ ...transport, assumptions: [without(assumed, key)] }),
    ),
    ...Object.keys(valid.time).map((key) => ({
      ...valid,
      time: without(valid.time, key),
    })),
    ...Object.keys(share).map((key) => ({
      ...valid,
      modes: [without(share, key)],
    })),
    ...Object.keys(valid.effort).map((key) => ({
      ...valid,
      effort: without(valid.effort, key),
    })),
    ...Object.keys(valid.freshness).map((key) => ({
      ...valid,
      freshness: without(valid.freshness, key),
    })),
  ];
  expect(lacking).toHaveLength(8 + 3 + 7 + 2 + 3 + 2 + 2 + 4);
  for (const summary of lacking)
    expect(accepts(routeSummarySchema, summary)).toBe(false);

  for (const summary of [
    null,
    [],
    JSON.stringify(valid),
    { ...valid, cost: null },
    withTransport(null),
    { ...valid, time: null },
    { ...valid, modes: null },
    { ...valid, modes: {} },
    { ...valid, modes: [null] },
    { ...valid, effort: null },
    { ...valid, freshness: null },
  ])
    expect(accepts(routeSummarySchema, summary)).toBe(false);
});

test('D08 another calculation version or an impossible party size is refused', () => {
  for (const calculationVersion of [2, 0, 1.5, '1', null])
    expect(accepts(routeSummarySchema, { ...valid, calculationVersion })).toBe(
      false,
    );
  expect(accepts(routeSummarySchema, { ...valid, partySize: 20 })).toBe(true);
  for (const partySize of [0, 21, 1.5, '1', null])
    expect(accepts(routeSummarySchema, { ...valid, partySize })).toBe(false);
});

test('D08 an amount may be the largest whole number a client holds exactly', () => {
  expect(accepts(costGroupSchema, { ...open, knownSubtotalMax: most })).toBe(
    true,
  );
  expect(
    accepts(costGroupSchema, {
      ...nothing,
      knownSubtotalMin: most,
      knownSubtotalMax: most,
      totalMin: most,
      totalMax: most,
    }),
  ).toBe(true);
  for (const startingFareCentavos of [0, most])
    expect(
      accepts(routeSummarySchema, { ...valid, startingFareCentavos }),
    ).toBe(true);
});

test('D08 an amount below zero, fractional, past that number or not a number is refused', () => {
  for (const amount of [-1, 30.5, '3000', Number.NaN, null])
    expect(
      accepts(costGroupSchema, { ...open, knownSubtotalMin: amount }),
    ).toBe(false);
  for (const amount of [
    most + 1,
    4000.5,
    '4000',
    Number.POSITIVE_INFINITY,
    null,
  ])
    expect(
      accepts(costGroupSchema, { ...open, knownSubtotalMax: amount }),
    ).toBe(false);
  for (const total of ['12000', true, undefined]) {
    expect(accepts(costGroupSchema, { ...transport, totalMin: total })).toBe(
      false,
    );
    expect(accepts(costGroupSchema, { ...transport, totalMax: total })).toBe(
      false,
    );
  }
  for (const startingFareCentavos of [-1, 0.5, '12000', most + 1, undefined])
    expect(
      accepts(routeSummarySchema, { ...valid, startingFareCentavos }),
    ).toBe(false);
});

test('D08 minutes are whole and from zero', () => {
  const timed = (time: unknown) => ({ ...valid, time });
  for (const minutes of [0, most])
    expect(
      accepts(
        routeSummarySchema,
        timed({ totalMinutes: minutes, knownMinutes: minutes, missing: [] }),
      ),
    ).toBe(true);
  for (const knownMinutes of [-1, 30.5, '30', most + 1, null])
    expect(
      accepts(
        routeSummarySchema,
        timed({ totalMinutes: null, knownMinutes, missing: [`${hire}:wait`] }),
      ),
    ).toBe(false);
  for (const totalMinutes of ['35', true, undefined])
    expect(
      accepts(
        routeSummarySchema,
        timed({ totalMinutes, knownMinutes: 35, missing: [] }),
      ),
    ).toBe(false);
});

test('D08 a missing time names the travel or the wait of one leg', () => {
  const lacking = (missing: unknown) => ({
    ...valid,
    time: { totalMinutes: null, knownMinutes: 30, missing },
  });
  expect(
    accepts(
      routeSummarySchema,
      lacking([`${ride}:travel`, `${ride}:wait`, `leg:${lettered}:999:wait`]),
    ),
  ).toBe(true);
  for (const key of [
    ride,
    fee,
    `${fee}:wait`,
    `${ride}:ride`,
    `${ride}:wait:travel`,
    `leg:${routeId}:0:wait`,
    `leg:${routeId}:1000:travel`,
    `leg:${lettered.toUpperCase()}:1:wait`,
    'required:entrance',
    '',
    null,
  ])
    expect(accepts(routeSummarySchema, lacking([key]))).toBe(false);
  expect(accepts(routeSummarySchema, lacking(`${ride}:wait`))).toBe(false);
});

test('D08 a cost group is complete or not and names each missing charge by its key', () => {
  for (const key of [ride, fee, 'required:fuel'])
    expect(accepts(costGroupSchema, { ...open, missing: [key] })).toBe(true);
  for (const key of [`${hire}:wait`, priceId, 'required:guide', '', 5, null])
    expect(accepts(costGroupSchema, { ...open, missing: [key] })).toBe(false);
  expect(accepts(costGroupSchema, { ...open, missing: hire })).toBe(false);
  for (const complete of ['false', 0, null])
    expect(accepts(costGroupSchema, { ...open, complete })).toBe(false);
});

test('D08 an assumption is one of the three the server makes, about one charge', () => {
  const assuming = (assumption: unknown) => ({
    ...transport,
    assumptions: [assumption],
  });
  for (const assumption of [
    'capacity_needs_confirmation',
    'capacity_unchecked',
    'one_unit_assumed',
  ])
    expect(
      accepts(costGroupSchema, assuming({ chargeKey: fee, assumption })),
    ).toBe(true);
  for (const assumption of ['two_units_assumed', 'One_unit_assumed', '', null])
    expect(
      accepts(costGroupSchema, assuming({ chargeKey: fee, assumption })),
    ).toBe(false);
  for (const key of [`${hire}:wait`, priceId, '', null])
    expect(
      accepts(
        costGroupSchema,
        assuming({ chargeKey: key, assumption: 'one_unit_assumed' }),
      ),
    ).toBe(false);
  expect(accepts(costGroupSchema, assuming(hire))).toBe(false);
  expect(accepts(costGroupSchema, { ...transport, assumptions: null })).toBe(
    false,
  );
});

test('D08 a mode share names a known mode and a whole percent from 0 to 100', () => {
  const shared = (modes: unknown) => ({ ...valid, modes });
  expect(
    accepts(
      routeSummarySchema,
      shared(everyMode.map((mode) => ({ mode, percent: 10 }))),
    ),
  ).toBe(true);
  expect(
    accepts(
      routeSummarySchema,
      shared([
        { mode: 'walk', percent: 100 },
        { mode: 'boat', percent: 0 },
      ]),
    ),
  ).toBe(true);
  for (const mode of ['ferry', 'ride', 'WALK', '', 3, null])
    expect(accepts(routeSummarySchema, shared([{ mode, percent: 100 }]))).toBe(
      false,
    );
  // Each pair still adds up to 100.
  for (const [low, high] of [
    [-1, 101],
    [49.5, 50.5],
  ])
    expect(
      accepts(
        routeSummarySchema,
        shared([
          { mode: 'walk', percent: high },
          { mode: 'boat', percent: low },
        ]),
      ),
    ).toBe(false);
  // A share below zero, in a list that still adds up to 100.
  expect(
    accepts(
      routeSummarySchema,
      shared([
        { mode: 'walk', percent: 60 },
        { mode: 'jeepney', percent: 60 },
        { mode: 'tricycle', percent: -20 },
      ]),
    ),
  ).toBe(false);
  expect(
    accepts(routeSummarySchema, shared([{ mode: 'walk', percent: '100' }])),
  ).toBe(false);
  // Ten modes exist, so an eleventh share repeats one.
  expect(
    accepts(
      routeSummarySchema,
      shared([...everyMode, 'walk'].map((mode) => ({ mode, percent: null }))),
    ),
  ).toBe(false);
});

test('D08 an effort score is 1 to 5 and its label one of three', () => {
  for (const effort of [
    { score: 0, label: 'easy' },
    { score: 6, label: 'tough' },
    { score: 2.5, label: 'easy' },
    // Not whole, with the label such a score would read as.
    { score: 1.5, label: 'easy' },
    { score: 3.5, label: 'tough' },
    { score: '3', label: 'moderate' },
    { score: 3, label: 'hard' },
    { score: 3, label: 'Moderate' },
    { score: 3, label: 3 },
  ])
    expect(accepts(routeSummarySchema, { ...valid, effort })).toBe(false);
});

test('D08 a freshness date is a UTC moment and its state one of three', () => {
  const fresh = (changes: object) => ({
    ...valid,
    freshness: { ...valid.freshness, ...changes },
  });
  for (const moment of [
    '2026-11-27T13:00:00+08:00',
    '2026-11-27T05:00:00',
    '2026-11-27',
    '2026-02-30T05:00:00Z',
    '',
    1795755600000,
  ]) {
    expect(accepts(routeSummarySchema, fresh({ fareUpdatedAt: moment }))).toBe(
      false,
    );
    expect(accepts(routeSummarySchema, fresh({ verifiedAt: moment }))).toBe(
      false,
    );
  }
  for (const state of ['fresh', 'stale', 'Current', '', null]) {
    expect(accepts(routeSummarySchema, fresh({ fare: state }))).toBe(false);
    expect(accepts(routeSummarySchema, fresh({ verification: state }))).toBe(
      false,
    );
  }
});

test('D08 a known subtotal with its minimum above its maximum is refused', () => {
  expect(faults(withTransport({ ...open, knownSubtotalMin: 3000 }))).toEqual(
    [],
  );
  expect(faults(withTransport({ ...open, knownSubtotalMin: 4001 }))).toEqual([
    'cost.transport',
  ]);
  expect(
    faults(
      withTransport({
        ...transport,
        knownSubtotalMin: 12_001,
        totalMin: 12_001,
      }),
    ),
  ).toEqual(['cost.transport']);
  expect(accepts(costGroupSchema, { ...open, knownSubtotalMin: 4001 })).toBe(
    false,
  );
});

test('D08 a cost group is complete exactly when no charge is missing', () => {
  expect(
    faults(withTransport({ ...transport, missing: ['required:toll'] })),
  ).toEqual(['cost.transport']);
  for (const name of ['transport', 'otherFees', 'optionalCharges'])
    expect(
      faults({
        ...valid,
        cost: { ...valid.cost, [name]: { ...open, missing: [] } },
      }),
    ).toEqual([`cost.${name}`]);
  expect(accepts(costGroupSchema, { ...open, missing: [] })).toBe(false);
});

test('D08 a complete cost group totals its known subtotal and an incomplete one has no total', () => {
  for (const group of [
    { ...open, totalMin: 4000 },
    { ...open, totalMax: 4000 },
    { ...open, totalMin: 4000, totalMax: 4000 },
    { ...transport, totalMin: 11_999 },
    { ...transport, totalMax: 12_001 },
    { ...transport, totalMin: null },
    { ...transport, totalMin: null, totalMax: null },
  ])
    expect(faults(withTransport(group))).toEqual(['cost.transport']);
  expect(accepts(costGroupSchema, { ...open, totalMin: 4000 })).toBe(false);
});

test('D08 a total time equals the known minutes and leaves none missing', () => {
  for (const time of [
    { totalMinutes: 35, knownMinutes: 30, missing: [] },
    { totalMinutes: 30, knownMinutes: 35, missing: [] },
    { totalMinutes: 35, knownMinutes: 35, missing: [`${hire}:wait`] },
  ])
    expect(faults({ ...valid, time })).toEqual(['time']);
  // No total says less: an estimate is missing, or the route has no legs.
  for (const time of [
    { totalMinutes: null, knownMinutes: 30, missing: [`${hire}:wait`] },
    { totalMinutes: null, knownMinutes: 0, missing: [] },
  ])
    expect(faults({ ...valid, time })).toEqual([]);
});

test('D08 a mode is listed once', () => {
  for (const modes of [
    [
      { mode: 'walk', percent: 17 },
      { mode: 'walk', percent: 33 },
      { mode: 'tricycle', percent: 50 },
    ],
    [
      { mode: 'jeepney', percent: null },
      { mode: 'walk', percent: null },
      { mode: 'jeepney', percent: null },
    ],
  ])
    expect(faults({ ...valid, modes })).toEqual(['modes']);
});

test('D08 mode shares come for every mode and add up to 100, or for none', () => {
  const shares = (...percents: (number | null)[]) => ({
    ...valid,
    modes: percents.map((percent, index) => ({
      mode: everyMode[index],
      percent,
    })),
  });
  for (const summary of [
    shares(100),
    shares(100, 0),
    shares(null),
    shares(null, null),
    shares(),
  ])
    expect(faults(summary)).toEqual([]);
  for (const summary of [
    shares(17, 33, 49),
    shares(17, 33, 51),
    shares(99),
    shares(0),
    shares(17, null, 50),
    shares(null, 100),
    shares(50, 50, null),
  ])
    expect(faults(summary)).toEqual(['modes']);
});

test('D08 an effort label follows from its score', () => {
  const fitting = [
    [null, null],
    [1, 'easy'],
    [2, 'easy'],
    [3, 'moderate'],
    [4, 'tough'],
    [5, 'tough'],
  ];
  for (const score of [null, 1, 2, 3, 4, 5])
    for (const label of [null, 'easy', 'moderate', 'tough']) {
      const fits = fitting.some(
        ([points, name]) => points === score && name === label,
      );
      expect(faults({ ...valid, effort: { score, label } })).toEqual(
        fits ? [] : ['effort'],
      );
    }
});

test('D08 freshness is unverified exactly when its date is unknown', () => {
  const at = '2026-11-27T05:00:00.000000Z';
  for (const [moment, state, fits] of [
    [null, 'unverified', true],
    [null, 'outdated', false],
    [null, 'current', false],
    [at, 'unverified', false],
    [at, 'outdated', true],
    [at, 'current', true],
  ] as const) {
    const fault = fits ? [] : ['freshness'];
    expect(
      faults({
        ...valid,
        freshness: { ...valid.freshness, fareUpdatedAt: moment, fare: state },
      }),
    ).toEqual(fault);
    expect(
      faults({
        ...valid,
        freshness: {
          ...valid.freshness,
          verifiedAt: moment,
          verification: state,
        },
      }),
    ).toEqual(fault);
  }
});

// The server judged each date at its own time, and a saved copy is read much
// later.
test('D08 freshness is not judged again on the day it is read', () => {
  for (const [moment, state] of [
    ['2020-01-01T00:00:00.000000Z', 'current'],
    ['2099-12-31T23:59:59.999999Z', 'outdated'],
  ])
    expect(
      accepts(routeSummarySchema, {
        ...valid,
        freshness: {
          fareUpdatedAt: moment,
          verifiedAt: moment,
          fare: state,
          verification: state,
        },
      }),
    ).toBe(true);
});
