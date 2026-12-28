import {
  priceKind,
  publishedRouteSnapshotSchema,
  type PublishedRouteSnapshot,
} from '@contracts/public-reads';
import {
  routeSummarySchema,
  travelMode,
  type CostGroup,
  type RouteSummary,
} from '@contracts/route-summary-v1';

import {
  summarizeV1,
  unitChoiceProblems,
  type Party,
  type SummaryRoute,
} from './summary-v1';

// Calculation version 1, held to the server's own expectations. The first
// tests port supabase/tests/database/05_summaries.test.sql and the unit
// choices of 04_public_reads.test.sql on the rows of fixtures.psql, and each
// names the lines it ports. The rest cover what those do not reach. Every
// expected value is written by hand, never taken from the code under test:
// from the SQL in supabase/migrations/005_public_reads.sql, with three
// exceptions that the tests of each explain. The order of two labels or two
// keys is by code point, because the SQL names no collation there. A date
// that is not on the calendar is refused because the contract refuses it.
// And a clock that is no whole number is refused by a rule of this module's
// own. All of the data is fictional.

type Leg = SummaryRoute['legs'][number];
type Fare = Leg['fare'];
type Price = SummaryRoute['prices'][number];

// tests.id in fixtures.psql: id(7) is 00000000-0000-4000-8000-000000000007.
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const legKey = (route: number, sequence: number) =>
  `leg:${id(route)}:${sequence}`;
const priceKey = (price: number) => `price:${id(price)}`;

// The SQL test dates a row so many days before now(). Here the clock stands
// at 2026-12-01T00:00:00Z and each date is written at the same distance, with
// the six digits the server writes.
const now = Date.UTC(2026, 11, 1);
const ago = {
  days10: '2026-11-21T00:00:00.000000Z',
  days120: '2026-08-03T00:00:00.000000Z',
  days200: '2026-05-15T00:00:00.000000Z',
};
// The last moments that are still current: 90 and 180 days before the clock.
const fareLimit = '2026-09-02T00:00:00Z';
const verificationLimit = '2026-06-04T00:00:00Z';

const fare = (
  minCentavos: number | null,
  maxCentavos: number | null,
  basis: Fare['basis'],
  coversPeople: number | null = null,
): Fare => ({ minCentavos, maxCentavos, basis, coversPeople });

// tests.make_leg: one amount for both ends of the fare.
const leg = (
  sequence: number,
  mode: Leg['mode'],
  travelMinutes: number | null,
  waitMinutes: number | null,
  effort: number | null,
  amount: number | null,
  basis: Fare['basis'],
  coversPeople: number | null = null,
): Leg => ({
  sequence,
  mode,
  travelMinutes,
  waitMinutes,
  effort,
  fare: fare(amount, amount, basis, coversPeople),
});

// A row of app.prices, with one amount for both ends.
const price = (
  n: number,
  routeId: string | null,
  kind: Price['kind'],
  label: string,
  amount: number | null,
  basis: Price['basis'],
  optional = false,
  coversPeople: number | null = null,
): Price => ({
  priceId: id(n),
  routeId,
  kind,
  label,
  amountMinCentavos: amount,
  amountMaxCentavos: amount,
  basis,
  coversPeople,
  optional,
});

// fixtures.psql lines 111-128: every price of revision 201. Both of its
// routes are given all five rows, as the SQL finds them in one table.
const revision201: Price[] = [
  price(401, null, 'entrance', 'Entrance', 3000, 'person'),
  price(402, null, 'guide', 'Trail guide', 20000, 'group', true),
  price(403, id(302), 'fuel', 'Fuel', null, null),
  price(404, id(302), 'toll', 'Toll', 0, 'vehicle'),
  price(405, id(302), 'parking', 'Parking', 2000, 'vehicle'),
];

const route301: SummaryRoute = {
  routeId: id(301),
  variant: 'commute',
  fareUpdatedAt: ago.days10,
  verifiedAt: ago.days10,
  legs: [
    leg(1, 'jeepney', 10, 5, 1, 2000, 'person'),
    leg(2, 'tricycle', 15, 0, 3, 10000, 'vehicle'),
    leg(3, 'walk', 5, 0, 2, 0, 'person'),
  ],
  prices: revision201,
};

const route302: SummaryRoute = {
  routeId: id(302),
  variant: 'own_vehicle',
  fareUpdatedAt: null,
  verifiedAt: null,
  legs: [
    leg(1, 'car', 18, 0, 1, 0, 'vehicle'),
    leg(2, 'walk', 5, 0, 2, 0, 'person'),
  ],
  prices: revision201,
};

// fixtures.psql lines 150-151: route 305 as revision 206 publishes it. The
// rows of lines 148-149 belong to the revision it replaced, which no summary
// reads.
const route305: SummaryRoute = {
  routeId: id(305),
  variant: 'commute',
  fareUpdatedAt: ago.days200,
  verifiedAt: ago.days200,
  legs: [leg(1, 'walk', 9, null, null, null, null)],
  prices: [],
};

// One SQL update of a leg: the route with that leg changed.
const withLeg = (
  route: SummaryRoute,
  sequence: number,
  change: Partial<Leg>,
): SummaryRoute => ({
  ...route,
  legs: route.legs.map((item) =>
    item.sequence === sequence ? { ...item, ...change } : item,
  ),
});

// The SQL test changes the published commute step by step, and each step
// keeps the changes before it. 05 lines 116-117:
const unknownFare = withLeg(route301, 2, { fare: fare(null, null, null) });
// 05 lines 126-127.
const unratedLeg = withLeg(unknownFare, 2, { waitMinutes: null, effort: null });
// 05 lines 136-137 put the wait and the rating back, then lines 141-145.
const ratedAgain = withLeg(unratedLeg, 2, { waitMinutes: 0, effort: 3 });
const knownCapacity = withLeg(
  withLeg(ratedAgain, 2, { fare: fare(9000, 10000, 'vehicle', 3) }),
  3,
  { travelMinutes: null },
);
// 05 lines 168-172.
const steepAndOlder: SummaryRoute = {
  ...withLeg(knownCapacity, 1, { effort: 4 }),
  verifiedAt: ago.days120,
  fareUpdatedAt: ago.days120,
};
// 05 lines 183-185: the guide is charged per item, the entrance is free and
// the toll entry is gone.
const laterPrices: Price[] = [
  price(401, null, 'entrance', 'Entrance', 0, 'person'),
  price(402, null, 'guide', 'Trail guide', 20000, 'item', true),
  price(403, id(302), 'fuel', 'Fuel', null, null),
  price(405, id(302), 'parking', 'Parking', 2000, 'vehicle'),
];
const later301: SummaryRoute = { ...steepAndOlder, prices: laterPrices };
const later302: SummaryRoute = { ...route302, prices: laterPrices };
// 05 lines 201-202: another drive in the same revision, with no leg yet.
const route307: SummaryRoute = {
  routeId: id(307),
  variant: 'own_vehicle',
  fareUpdatedAt: null,
  verifiedAt: null,
  legs: [],
  prices: laterPrices,
};
// 04 lines 465-466: the tricycle of the published commute seats two.
const seatsTwo = withLeg(route301, 2, {
  fare: fare(10000, 10000, 'vehicle', 2),
});

// A route for the cases the server's tests do not reach: nothing dated, and
// only the legs and prices a case names.
const routeOf = (
  variant: SummaryRoute['variant'],
  legs: Leg[],
  prices: Price[] = [],
): SummaryRoute => ({
  routeId: id(900),
  variant,
  fareUpdatedAt: null,
  verifiedAt: null,
  legs,
  prices,
});
// Route 900 with one leg that has the fare a case names.
const charged = (
  amount: number | null,
  basis: Fare['basis'],
  coversPeople: number | null = null,
) => routeOf('commute', [leg(1, 'van', 20, 0, 1, amount, basis, coversPeople)]);
// A free leg that only takes time.
const ride = (
  sequence: number,
  mode: Leg['mode'],
  travelMinutes: number | null,
  waitMinutes: number | null = 0,
) => leg(sequence, mode, travelMinutes, waitMinutes, 1, 0, 'person');

// Every summary in this file comes through here, so each is also held to the
// contract: the schema accepts it and hands back exactly what it was given.
const held = (summary: RouteSummary): RouteSummary => {
  expect(routeSummarySchema.parse(summary)).toStrictEqual(summary);
  return summary;
};
// tests.summary in the SQL test: the route, the party size, the unit counts.
const summarize = (
  route: SummaryRoute,
  partySize = 1,
  unitsByCharge?: Record<string, number>,
  nowMs = now,
) => held(summarizeV1(route, { partySize, unitsByCharge }, nowMs));
const problems = (
  route: SummaryRoute,
  partySize: number,
  unitsByCharge?: Record<string, number>,
) => unitChoiceProblems(route, { partySize, unitsByCharge });
const modesOf = (...legs: Leg[]) => summarize(routeOf('commute', legs)).modes;

// A cost group as the SQL test spells it out. One whose charges are all known
// totals them. Any other shows no total and says what is missing.
const complete = (
  min: number,
  max: number,
  assumptions: CostGroup['assumptions'] = [],
): CostGroup => ({
  knownSubtotalMin: min,
  knownSubtotalMax: max,
  totalMin: min,
  totalMax: max,
  complete: true,
  missing: [],
  assumptions,
});
const incomplete = (
  min: number,
  max: number,
  missing: string[],
  assumptions: CostGroup['assumptions'] = [],
): CostGroup => ({
  knownSubtotalMin: min,
  knownSubtotalMax: max,
  totalMin: null,
  totalMax: null,
  complete: false,
  missing,
  assumptions,
});

// The whole answer for one traveler on the published commute.
const summary301: RouteSummary = {
  calculationVersion: 1,
  partySize: 1,
  cost: {
    transport: complete(12000, 12000, [
      { chargeKey: legKey(301, 2), assumption: 'one_unit_assumed' },
    ]),
    otherFees: complete(3000, 3000),
    optionalCharges: complete(20000, 20000, [
      { chargeKey: priceKey(402), assumption: 'one_unit_assumed' },
    ]),
  },
  startingFareCentavos: 12000,
  time: { totalMinutes: 35, knownMinutes: 35, missing: [] },
  modes: [
    { mode: 'walk', percent: 17 },
    { mode: 'jeepney', percent: 33 },
    { mode: 'tricycle', percent: 50 },
  ],
  effort: { score: 3, label: 'moderate' },
  freshness: {
    fareUpdatedAt: ago.days10,
    verifiedAt: ago.days10,
    fare: 'current',
    verification: 'current',
  },
};

// The server's expectations ---------------------------------------------------

test('AC03 one traveler pays the person fare plus one assumed vehicle (05 lines 24-40)', () => {
  const summary = summarize(route301);
  expect(summary.cost.transport).toStrictEqual(
    complete(12000, 12000, [
      { chargeKey: legKey(301, 2), assumption: 'one_unit_assumed' },
    ]),
  );
  expect(summary.cost.otherFees).toStrictEqual(complete(3000, 3000));
  expect(summary.cost.optionalCharges.totalMin).toBe(20000);
  expect(summary.startingFareCentavos).toBe(12000);
  expect(summary.calculationVersion).toBe(1);
  expect(summarize(route301, 2).partySize).toBe(2);
});

test('AC03 two travelers need a vehicle count before the total is known (05 lines 42-59)', () => {
  expect(
    summarize(route301, 2, { [legKey(301, 2)]: 1 }).cost.transport,
  ).toStrictEqual(
    complete(14000, 14000, [
      { chargeKey: legKey(301, 2), assumption: 'capacity_unchecked' },
    ]),
  );
  const uncounted = summarize(route301, 2);
  expect(uncounted.cost.transport).toStrictEqual(
    incomplete(4000, 4000, [legKey(301, 2)]),
  );
  expect(uncounted.startingFareCentavos).toBe(12000);
  expect(uncounted.cost.otherFees.totalMin).toBe(6000);
});

test('AC03 time, mode shares, effort and freshness of the commute (05 lines 61-74)', () => {
  const summary = summarize(route301);
  expect(summary.time).toStrictEqual({
    totalMinutes: 35,
    knownMinutes: 35,
    missing: [],
  });
  expect(summary.modes).toStrictEqual([
    { mode: 'walk', percent: 17 },
    { mode: 'jeepney', percent: 33 },
    { mode: 'tricycle', percent: 50 },
  ]);
  expect(summary.effort).toStrictEqual({ score: 3, label: 'moderate' });
  expect(summary.freshness.fare).toBe('current');
  expect(summary.freshness.verification).toBe('current');
  // The SQL test asks only that the date is there. It is the route's own.
  expect(summary.freshness.verifiedAt).toBe(ago.days10);
});

test('AC03 an unknown fuel price keeps the drive total unknown (05 lines 76-92)', () => {
  const summary = summarize(route302);
  expect(summary.cost.transport).toStrictEqual(
    incomplete(
      2000,
      2000,
      [priceKey(403)],
      [{ chargeKey: priceKey(405), assumption: 'one_unit_assumed' }],
    ),
  );
  expect(summary.startingFareCentavos).toBeNull();
  expect(summarize(route302, 2).cost.transport.missing).toStrictEqual([
    priceKey(403),
    priceKey(405),
  ]);
  expect(summary.effort).toStrictEqual({ score: 2, label: 'easy' });
  expect(summary.freshness).toStrictEqual({
    fareUpdatedAt: null,
    verifiedAt: null,
    fare: 'unverified',
    verification: 'unverified',
  });
});

test('AC03 an incomplete, long-unchecked route (05 lines 94-112)', () => {
  const summary = summarize(route305);
  expect(summary.time).toStrictEqual({
    totalMinutes: null,
    knownMinutes: 9,
    missing: [`${legKey(305, 1)}:wait`],
  });
  expect(summary.effort).toStrictEqual({ score: null, label: null });
  expect(summary.cost.transport.missing).toStrictEqual([legKey(305, 1)]);
  expect(summary.cost.otherFees).toStrictEqual(
    incomplete(0, 0, ['required:entrance']),
  );
  expect(summary.freshness.fare).toBe('outdated');
  expect(summary.freshness.verification).toBe('outdated');
  expect(summary.modes).toStrictEqual([{ mode: 'walk', percent: 100 }]);
});

test('AC03 an unknown second fare, wait and effort (05 lines 114-134)', () => {
  expect(summarize(unknownFare).cost.transport).toStrictEqual(
    incomplete(2000, 2000, [legKey(301, 2)]),
  );
  const summary = summarize(unratedLeg);
  expect(summary.time).toStrictEqual({
    totalMinutes: null,
    knownMinutes: 35,
    missing: [`${legKey(301, 2)}:wait`],
  });
  expect(summary.effort).toStrictEqual({ score: null, label: null });
});

test('AC03 seven travelers, vehicles of three and an unknown travel time (05 lines 140-165)', () => {
  expect(summarize(knownCapacity, 7).cost.transport).toStrictEqual(
    complete(41000, 44000, [
      { chargeKey: legKey(301, 2), assumption: 'capacity_needs_confirmation' },
    ]),
  );
  expect(
    summarize(knownCapacity, 7, { [legKey(301, 2)]: 4 }).cost.transport
      .totalMax,
  ).toBe(54000);
  expect(
    summarize(knownCapacity, 7, { [legKey(301, 2)]: 1 }).cost.transport
      .totalMax,
  ).toBe(44000);
  const summary = summarize(knownCapacity);
  expect(summary.time).toStrictEqual({
    totalMinutes: null,
    knownMinutes: 30,
    missing: [`${legKey(301, 3)}:travel`],
  });
  expect(summary.modes).toStrictEqual([
    { mode: 'walk', percent: null },
    { mode: 'jeepney', percent: null },
    { mode: 'tricycle', percent: null },
  ]);
});

test('AC03 one steep leg and dates 120 days old (05 lines 167-179)', () => {
  const summary = summarize(steepAndOlder);
  expect(summary.effort).toStrictEqual({ score: 4, label: 'tough' });
  expect(summary.freshness.fare).toBe('outdated');
  expect(summary.freshness.verification).toBe('current');
});

test('AC03 items, free entries and required vehicle expenses (05 lines 181-206)', () => {
  expect(summarize(later301).cost.optionalCharges.missing).toStrictEqual([
    priceKey(402),
  ]);
  expect(
    summarize(later301, 1, { [priceKey(402)]: 2 }).cost.optionalCharges
      .totalMin,
  ).toBe(40000);
  expect(summarize(later301, 4).cost.otherFees).toStrictEqual(complete(0, 0));
  expect(summarize(later302).cost.transport.missing).toStrictEqual([
    priceKey(403),
    'required:toll',
  ]);
  expect(summarize(route307).cost.transport.missing).toStrictEqual([
    'required:fuel',
    'required:toll',
    'required:parking',
  ]);
});

test('AC03 a unit count that cannot apply is named with its reason (04 lines 433-442 and 464-478)', () => {
  // A price of route 302 named on route 301.
  expect(problems(route301, 1, { [priceKey(405)]: 1 })).toStrictEqual([
    { chargeKey: priceKey(405), reason: 'foreign' },
  ]);
  expect(problems(route301, 1, { [legKey(301, 1)]: 2 })).toStrictEqual([
    { chargeKey: legKey(301, 1), reason: 'person_basis' },
  ]);
  expect(problems(seatsTwo, 5, { [legKey(301, 2)]: 2 })).toStrictEqual([
    { chargeKey: legKey(301, 2), reason: 'capacity' },
  ]);
  expect(problems(seatsTwo, 5, { [legKey(301, 2)]: 3 })).toStrictEqual([]);
});

test('AC03 a party of two with one chosen vehicle totals 14000 (04 lines 410-415)', () => {
  const units = { [legKey(301, 2)]: 1 };
  expect(problems(route301, 2, units)).toStrictEqual([]);
  expect(summarize(route301, 2, units).cost.transport.totalMin).toBe(14000);
});

// What the server's tests do not reach ----------------------------------------

test('AC03 a commute with no legs and no prices has nothing to add up and no starting fare', () => {
  expect(summarize(routeOf('commute', []))).toStrictEqual({
    calculationVersion: 1,
    partySize: 1,
    cost: {
      transport: complete(0, 0),
      otherFees: incomplete(0, 0, ['required:entrance']),
      optionalCharges: complete(0, 0),
    },
    startingFareCentavos: null,
    time: { totalMinutes: null, knownMinutes: 0, missing: [] },
    modes: [],
    effort: { score: null, label: null },
    freshness: {
      fareUpdatedAt: null,
      verifiedAt: null,
      fare: 'unverified',
      verification: 'unverified',
    },
  });
});

// Time

test('AC03 legs that take no time at all total 0 minutes, and 0 is not unknown', () => {
  const route = routeOf('commute', [ride(1, 'walk', 0), ride(2, 'boat', 0)]);
  expect(summarize(route).time).toStrictEqual({
    totalMinutes: 0,
    knownMinutes: 0,
    missing: [],
  });
});

// Modes

test('AC03 legs of one mode are added together, and waits never count', () => {
  expect(
    modesOf(
      ride(1, 'jeepney', 10, 30),
      ride(2, 'walk', 10),
      ride(3, 'jeepney', 20),
    ),
  ).toStrictEqual([
    { mode: 'walk', percent: 25 },
    { mode: 'jeepney', percent: 75 },
  ]);
});

test('AC03 modes come in the order of the contract, whatever the order of the legs', () => {
  expect(modesOf(ride(1, 'tricycle', 30), ride(2, 'walk', 10))).toStrictEqual([
    { mode: 'walk', percent: 25 },
    { mode: 'tricycle', percent: 75 },
  ]);
  // One leg of every mode, the last of the contract first.
  const everyMode = [...travelMode.options]
    .reverse()
    .map((mode, index) => ride(index + 1, mode, 10));
  expect(modesOf(...everyMode).map((share) => share.mode)).toStrictEqual([
    ...travelMode.options,
  ]);
});

test('AC03 shares are rounded by largest remainder, the earlier mode first between equals', () => {
  // 700 / 21 is 33 with 7 left over, three times. The one point still to give
  // goes to the earliest of the three in the contract's order.
  expect(
    modesOf(ride(1, 'van', 7), ride(2, 'bus', 7), ride(3, 'habal_habal', 7)),
  ).toStrictEqual([
    { mode: 'habal_habal', percent: 34 },
    { mode: 'bus', percent: 33 },
    { mode: 'van', percent: 33 },
  ]);
  // Six equal modes: 16 each and four points to give.
  expect(
    modesOf(
      ride(1, 'walk', 1),
      ride(2, 'jeepney', 1),
      ride(3, 'tricycle', 1),
      ride(4, 'habal_habal', 1),
      ride(5, 'bus', 1),
      ride(6, 'van', 1),
    ).map((share) => share.percent),
  ).toStrictEqual([17, 17, 17, 17, 16, 16]);
});

test('AC03 a mode with no minutes stays listed with 0, and the rest add up to 100', () => {
  // 1000 / 30 is 33 with 10 left over and 2000 / 30 is 66 with 20: the larger
  // remainder takes the point, though its mode comes later.
  expect(
    modesOf(ride(1, 'walk', 0), ride(2, 'jeepney', 10), ride(3, 'bus', 20)),
  ).toStrictEqual([
    { mode: 'walk', percent: 0 },
    { mode: 'jeepney', percent: 33 },
    { mode: 'bus', percent: 67 },
  ]);
});

test('AC03 no share is given when every travel time is 0', () => {
  expect(modesOf(ride(1, 'walk', 0), ride(2, 'boat', 0))).toStrictEqual([
    { mode: 'walk', percent: null },
    { mode: 'boat', percent: null },
  ]);
});

// Effort

test.each([
  [1, 'easy'],
  [2, 'easy'],
  [3, 'moderate'],
  [4, 'tough'],
  [5, 'tough'],
] as const)('AC03 a hardest leg rated %i makes the trip %s', (score, label) => {
  // The hardest leg is given first, so the last leg cannot stand in for it.
  const route = routeOf('commute', [
    leg(1, 'walk', 5, 0, score, 0, 'person'),
    leg(2, 'walk', 5, 0, 1, 0, 'person'),
  ]);
  expect(summarize(route).effort).toStrictEqual({ score, label });
});

// Units

test.each(['vehicle', 'group'] as const)(
  'AC03 a charge per %s of unknown capacity takes one unit for one traveler and a chosen count otherwise',
  (basis) => {
    const route = charged(30000, basis);
    const key = legKey(900, 1);
    expect(summarize(route).cost.transport).toStrictEqual(
      complete(30000, 30000, [
        { chargeKey: key, assumption: 'one_unit_assumed' },
      ]),
    );
    expect(summarize(route, 3).cost.transport).toStrictEqual(
      incomplete(0, 0, [key]),
    );
    expect(summarize(route, 3, { [key]: 2 }).cost.transport).toStrictEqual(
      complete(60000, 60000, [
        { chargeKey: key, assumption: 'capacity_unchecked' },
      ]),
    );
    // A chosen count also replaces the one unit assumed for one traveler.
    expect(summarize(route, 1, { [key]: 3 }).cost.transport).toStrictEqual(
      complete(90000, 90000, [
        { chargeKey: key, assumption: 'capacity_unchecked' },
      ]),
    );
  },
);

test.each(['vehicle', 'group'] as const)(
  'AC03 a charge per %s that covers 4 takes 3 units for a party of 9 and 2 for a party of 8',
  (basis) => {
    const route = charged(10000, basis, 4);
    const transport = (partySize: number, total: number) =>
      expect(summarize(route, partySize).cost.transport).toStrictEqual(
        complete(total, total, [
          {
            chargeKey: legKey(900, 1),
            assumption: 'capacity_needs_confirmation',
          },
        ]),
      );
    transport(9, 30000);
    transport(8, 20000);
    transport(5, 20000);
    transport(4, 10000);
    transport(1, 10000);
    transport(20, 50000);
  },
);

test.each(['vehicle', 'group'] as const)(
  'AC03 a charge per %s states the assumption of its case, with a chosen count and without',
  (basis) => {
    const key = legKey(900, 1);
    // A capacity of three, and seven travelers. A chosen count does not
    // confirm the capacity.
    const known = charged(10000, basis, 3);
    expect(summarize(known, 7).cost.transport).toStrictEqual(
      complete(30000, 30000, [
        { chargeKey: key, assumption: 'capacity_needs_confirmation' },
      ]),
    );
    expect(summarize(known, 7, { [key]: 4 }).cost.transport).toStrictEqual(
      complete(40000, 40000, [
        { chargeKey: key, assumption: 'capacity_needs_confirmation' },
      ]),
    );
    // No capacity stated.
    const unstated = charged(10000, basis);
    expect(summarize(unstated, 7, { [key]: 4 }).cost.transport).toStrictEqual(
      complete(40000, 40000, [
        { chargeKey: key, assumption: 'capacity_unchecked' },
      ]),
    );
    expect(summarize(unstated).cost.transport).toStrictEqual(
      complete(10000, 10000, [
        { chargeKey: key, assumption: 'one_unit_assumed' },
      ]),
    );
  },
);

test('AC03 a charge per item is known once a count is chosen, with no assumption', () => {
  const route = routeOf(
    'commute',
    [],
    [price(801, null, 'rental', 'Life vest', 5000, 'item', true)],
  );
  expect(summarize(route, 4).cost.optionalCharges).toStrictEqual(
    incomplete(0, 0, [priceKey(801)]),
  );
  // The count is the traveler's own: the party of four takes three.
  expect(
    summarize(route, 4, { [priceKey(801)]: 3 }).cost.optionalCharges,
  ).toStrictEqual(complete(15000, 15000));
});

test('AC03 a charge with an unknown amount has no assumption, even with a chosen count', () => {
  const key = legKey(900, 1);
  expect(
    summarize(charged(null, 'vehicle'), 2, { [key]: 2 }).cost.transport,
  ).toStrictEqual(incomplete(0, 0, [key]));
  expect(
    summarize(charged(null, 'vehicle', 3), 2).cost.transport,
  ).toStrictEqual(incomplete(0, 0, [key]));
  expect(summarize(charged(null, 'vehicle')).cost.transport).toStrictEqual(
    incomplete(0, 0, [key]),
  );
});

test('AC03 a per-person charge ignores a chosen count and a capacity', () => {
  const key = legKey(900, 1);
  expect(
    summarize(charged(2000, 'person'), 3, { [key]: 5 }).cost.transport,
  ).toStrictEqual(complete(6000, 6000));
  expect(summarize(charged(2000, 'person', 2), 3).cost.transport).toStrictEqual(
    complete(6000, 6000),
  );
});

test('AC03 a free charge is known without a count and carries no assumption', () => {
  expect(summarize(charged(0, 'vehicle'), 6).cost.transport).toStrictEqual(
    complete(0, 0),
  );
  const freeItem = routeOf(
    'commute',
    [],
    [price(801, null, 'other', 'Map', 0, 'item', true)],
  );
  expect(summarize(freeItem).cost.optionalCharges).toStrictEqual(
    complete(0, 0),
  );
});

test('AC03 a range keeps both of its ends, in a fare and in a price', () => {
  // Three travelers pay 2000 to 3500 each for the van, and 5000 to 8000 each
  // at the gate.
  const van: Leg = {
    ...leg(1, 'van', 20, 0, 1, null, null),
    fare: fare(2000, 3500, 'person'),
  };
  const gate: Price = {
    ...price(801, null, 'entrance', 'Entrance', 5000, 'person'),
    amountMaxCentavos: 8000,
  };
  const { cost } = summarize(routeOf('commute', [van], [gate]), 3);
  expect(cost.transport).toStrictEqual(complete(6000, 10500));
  expect(cost.otherFees).toStrictEqual(complete(15000, 24000));
});

// Groups

test('AC03 an optional price is itemized apart and still states its kind', () => {
  const route = routeOf(
    'own_vehicle',
    [leg(1, 'car', 20, 0, 1, 0, 'vehicle')],
    [
      price(801, id(900), 'fuel', 'Fuel top-up', 50000, 'vehicle', true),
      price(802, null, 'entrance', 'Day pass', 3000, 'person', true),
    ],
  );
  const { cost } = summarize(route);
  expect(cost.optionalCharges).toStrictEqual(
    complete(53000, 53000, [
      { chargeKey: priceKey(801), assumption: 'one_unit_assumed' },
    ]),
  );
  // No required:fuel and no required:entrance: both kinds are stated.
  expect(cost.transport).toStrictEqual(
    incomplete(0, 0, ['required:toll', 'required:parking']),
  );
  expect(cost.otherFees).toStrictEqual(complete(0, 0));
});

test('AC03 a price of another route is ignored and states nothing for this one', () => {
  const route = routeOf(
    'own_vehicle',
    [leg(1, 'car', 20, 0, 1, 0, 'vehicle')],
    [
      price(801, id(900), 'fuel', 'Fuel', 30000, 'vehicle'),
      price(802, id(901), 'toll', 'Toll', 4000, 'vehicle'),
      price(803, id(900), 'parking', 'Parking', 2000, 'vehicle'),
      price(804, id(901), 'parking', 'Valet', 9000, 'vehicle', true),
    ],
  );
  const { cost } = summarize(route);
  expect(cost.transport).toStrictEqual(
    incomplete(
      32000,
      32000,
      ['required:toll'],
      [
        { chargeKey: priceKey(801), assumption: 'one_unit_assumed' },
        { chargeKey: priceKey(803), assumption: 'one_unit_assumed' },
      ],
    ),
  );
  expect(cost.optionalCharges).toStrictEqual(complete(0, 0));
  expect(problems(route, 1, { [priceKey(802)]: 1 })).toStrictEqual([
    { chargeKey: priceKey(802), reason: 'foreign' },
  ]);
});

test('AC03 a commute does not ask for fuel, toll or parking', () => {
  const { cost } = summarize(
    routeOf('commute', [leg(1, 'bus', 40, 10, 1, 3500, 'person')]),
  );
  expect(cost.transport).toStrictEqual(complete(3500, 3500));
  expect(cost.otherFees).toStrictEqual(incomplete(0, 0, ['required:entrance']));
});

test('AC03 a drive is asked for the entrance price too', () => {
  // Fuel, toll and parking are stated. The entrance is not.
  const route = routeOf(
    'own_vehicle',
    [leg(1, 'car', 20, 0, 1, 0, 'vehicle')],
    [
      price(801, id(900), 'fuel', 'Fuel', 30000, 'vehicle'),
      price(802, id(900), 'toll', 'Toll', 4000, 'vehicle'),
      price(803, id(900), 'parking', 'Parking', 2000, 'vehicle'),
    ],
  );
  const { cost } = summarize(route);
  expect(cost.otherFees).toStrictEqual(incomplete(0, 0, ['required:entrance']));
  expect(cost.transport).toStrictEqual(
    complete(36000, 36000, [
      { chargeKey: priceKey(801), assumption: 'one_unit_assumed' },
      { chargeKey: priceKey(802), assumption: 'one_unit_assumed' },
      { chargeKey: priceKey(803), assumption: 'one_unit_assumed' },
    ]),
  );
});

// Letter case

const lowerRoute = 'abcdef12-3456-4abc-8def-abcdef123456';
const upperRoute = 'ABCDEF12-3456-4ABC-8DEF-ABCDEF123456';
const lowerPrice = 'fedcba98-7654-4fed-8cba-fedcba987654';
const upperPrice = 'FEDCBA98-7654-4FED-8CBA-FEDCBA987654';

test.each([
  [upperRoute, lowerRoute],
  [lowerRoute, upperRoute],
])(
  'AC03 a route %s counts a price of route %s as its own, and writes its keys in lower case',
  (routeId, priceRouteId) => {
    const route: SummaryRoute = {
      routeId,
      variant: 'own_vehicle',
      fareUpdatedAt: null,
      verifiedAt: null,
      legs: [leg(1, 'car', null, null, 1, null, null)],
      prices: [
        {
          ...price(801, priceRouteId, 'toll', 'Toll', null, null),
          priceId: upperPrice,
        },
      ],
    };
    const summary = summarize(route);
    // The toll is stated, so only fuel and parking are asked for.
    expect(summary.cost.transport.missing).toStrictEqual([
      `leg:${lowerRoute}:1`,
      `price:${lowerPrice}`,
      'required:fuel',
      'required:parking',
    ]);
    expect(summary.time.missing).toStrictEqual([
      `leg:${lowerRoute}:1:travel`,
      `leg:${lowerRoute}:1:wait`,
    ]);
  },
);

test('AC03 a unit count applies under the lower-case key and under no other', () => {
  const route: SummaryRoute = {
    ...charged(10000, 'vehicle'),
    routeId: upperRoute,
  };
  const lowerKey = `leg:${lowerRoute}:1`;
  const upperKey = `leg:${upperRoute}:1`;
  expect(problems(route, 2, { [lowerKey]: 2 })).toStrictEqual([]);
  expect(summarize(route, 2, { [lowerKey]: 2 }).cost.transport).toStrictEqual(
    complete(20000, 20000, [
      { chargeKey: lowerKey, assumption: 'capacity_unchecked' },
    ]),
  );
  expect(problems(route, 2, { [upperKey]: 2 })).toStrictEqual([
    { chargeKey: upperKey, reason: 'foreign' },
  ]);
  expect(summarize(route, 2, { [upperKey]: 2 }).cost.transport).toStrictEqual(
    incomplete(0, 0, [lowerKey]),
  );
});

// Order

test('AC03 missing charges come as legs, then prices, then what the listing does not state', () => {
  const route = routeOf(
    'own_vehicle',
    [
      leg(2, 'walk', null, null, 1, null, null),
      leg(1, 'car', null, null, 1, null, null),
    ],
    [price(801, id(900), 'fuel', 'Fuel', null, null)],
  );
  const summary = summarize(route);
  expect(summary.cost.transport.missing).toStrictEqual([
    legKey(900, 1),
    legKey(900, 2),
    priceKey(801),
    'required:toll',
    'required:parking',
  ]);
  expect(summary.time.missing).toStrictEqual([
    `${legKey(900, 1)}:travel`,
    `${legKey(900, 1)}:wait`,
    `${legKey(900, 2)}:travel`,
    `${legKey(900, 2)}:wait`,
  ]);
});

test('AC03 twelve legs are listed by number, so leg 2 comes before leg 10', () => {
  // No time and no fare is known, and the legs are given in no order. As
  // text, leg 10 would come before leg 2.
  const given = [7, 12, 1, 10, 3, 9, 2, 11, 5, 8, 4, 6];
  const route = routeOf(
    'commute',
    given.map((sequence) => leg(sequence, 'walk', null, null, 1, null, null)),
  );
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const keys = numbers.map((sequence) => legKey(900, sequence));
  const summary = summarize(route);
  expect(summary.cost.transport.missing).toStrictEqual(keys);
  expect(summary.time.missing).toStrictEqual(
    keys.flatMap((key) => [`${key}:travel`, `${key}:wait`]),
  );
});

test('AC03 prices are listed by kind, then by label, then by key', () => {
  const route = routeOf(
    'commute',
    [],
    [
      price(804, null, 'other', 'Locker', null, null),
      price(805, null, 'rental', 'Life vest', null, null),
      price(801, null, 'other', 'Locker', null, null),
      price(802, null, 'other', 'Boat fee', null, null),
      price(806, null, 'entrance', 'Entrance', null, null),
      price(803, null, 'other', 'Anchor fee', null, null),
      price(807, null, 'guide', 'Guide', null, null),
    ],
  );
  expect(summarize(route).cost.otherFees.missing).toStrictEqual([
    priceKey(806),
    priceKey(807),
    priceKey(805),
    priceKey(803),
    priceKey(802),
    priceKey(801),
    priceKey(804),
  ]);
});

test('AC03 kinds are ordered as the contract lists them', () => {
  // Every kind under one label, the first kind with the highest ID and given
  // last, so that neither the key nor the given order can stand in.
  const kinds = [...priceKind.options];
  const prices = kinds
    .map((kind, index) =>
      price(820 - index, null, kind, 'Same label', null, null, true),
    )
    .reverse();
  expect(
    summarize(routeOf('commute', [], prices)).cost.optionalCharges.missing,
  ).toStrictEqual(kinds.map((_, index) => priceKey(820 - index)));
});

// The SQL names no collation where it orders charges (005 lines 456 and 459),
// so its order of two labels is the database's own and cannot be read from
// the file. The order expected here is therefore not written from the SQL:
// it is the order by code point, which is the server's order only where the
// database orders text so.
test('AC03 labels are compared by code point, upper case before lower', () => {
  const route = routeOf(
    'commute',
    [],
    [
      price(801, null, 'other', 'airboat', null, null),
      price(802, null, 'other', 'Zip line', null, null),
    ],
  );
  expect(summarize(route).cost.otherFees.missing).toStrictEqual([
    priceKey(802),
    priceKey(801),
    'required:entrance',
  ]);
});

test('AC03 a label that starts beyond U+FFFF comes after one that starts below it', () => {
  // A grinning face is U+1F600 and a full-width A is U+FF21, so the A comes
  // first. In UTF-16 the face starts with D83D, which is below FF21.
  const route = routeOf(
    'commute',
    [],
    [
      price(801, null, 'other', '\u{1F600} Lagoon swim', null, null),
      price(802, null, 'other', '\uFF21nchor fee', null, null),
    ],
  );
  expect(summarize(route).cost.otherFees.missing).toStrictEqual([
    priceKey(802),
    priceKey(801),
    'required:entrance',
  ]);
});

test('AC03 a label that is the start of another comes first', () => {
  const route = routeOf(
    'commute',
    [],
    [
      price(801, null, 'other', 'Boat fee', null, null),
      price(802, null, 'other', 'Boat', null, null),
    ],
  );
  expect(summarize(route).cost.otherFees.missing).toStrictEqual([
    priceKey(802),
    priceKey(801),
    'required:entrance',
  ]);
});

test('AC03 a label is compared as it is stored, neither trimmed nor folded', () => {
  // A space is U+0020, below every letter, so a label that starts with one
  // comes first. Trimmed, "Boat" would come after "Anchor".
  const spaced = routeOf(
    'commute',
    [],
    [
      price(801, null, 'other', ' Boat', null, null),
      price(802, null, 'other', 'Anchor', null, null),
    ],
  );
  expect(summarize(spaced).cost.otherFees.missing).toStrictEqual([
    priceKey(801),
    priceKey(802),
    'required:entrance',
  ]);
  // The ligature of f and i is U+FB01, above every letter of the alphabet,
  // so the spa comes after the zip line. Folded to the two letters, it would
  // come first.
  const ligature = routeOf(
    'commute',
    [],
    [
      price(801, null, 'other', '\uFB01sh spa', null, null),
      price(802, null, 'other', 'zip line', null, null),
    ],
  );
  expect(summarize(ligature).cost.otherFees.missing).toStrictEqual([
    priceKey(802),
    priceKey(801),
    'required:entrance',
  ]);
});

test('AC03 assumptions come in the same order as missing charges', () => {
  const route = routeOf(
    'own_vehicle',
    [leg(1, 'car', 20, 0, 1, 1000, 'vehicle')],
    [
      price(801, id(900), 'parking', 'Parking', 2000, 'vehicle'),
      price(802, id(900), 'toll', 'Toll', 4000, 'group', false, 4),
      price(803, id(900), 'fuel', 'Fuel', 30000, 'vehicle'),
    ],
  );
  expect(summarize(route).cost.transport).toStrictEqual(
    complete(37000, 37000, [
      { chargeKey: legKey(900, 1), assumption: 'one_unit_assumed' },
      { chargeKey: priceKey(803), assumption: 'one_unit_assumed' },
      { chargeKey: priceKey(802), assumption: 'capacity_needs_confirmation' },
      { chargeKey: priceKey(801), assumption: 'one_unit_assumed' },
    ]),
  );
});

// Starting fare

// A drive whose every charge but the fuel is fixed: a free leg, a toll of
// 5000 and parking of 2000, with covered parking as an option and an entrance
// fee at the place.
const drive = (fuel: Price) =>
  routeOf(
    'own_vehicle',
    [leg(1, 'car', 25, 0, 1, 0, 'vehicle')],
    [
      fuel,
      price(802, id(900), 'toll', 'Toll', 5000, 'vehicle'),
      price(803, id(900), 'parking', 'Parking', 2000, 'vehicle'),
      price(804, id(900), 'parking', 'Covered parking', 4000, 'vehicle', true),
      price(805, null, 'entrance', 'Entrance', 3000, 'person'),
    ],
  );

test('AC03 the starting fare adds required route prices and leaves out options and other fees', () => {
  const route = drive(price(801, id(900), 'fuel', 'Fuel', 30000, 'vehicle'));
  expect(summarize(route).startingFareCentavos).toBe(37000);
  // It is a one-traveler figure. A party of five has no vehicle count yet, so
  // its own total is unknown, and the starting fare is the same.
  const five = summarize(route, 5);
  expect(five.cost.transport.complete).toBe(false);
  expect(five.startingFareCentavos).toBe(37000);
});

test('AC03 a charge per item in transport leaves no starting fare, unless it is free', () => {
  const perItem = drive(price(801, id(900), 'fuel', 'Fuel', 6000, 'item'));
  expect(summarize(perItem).startingFareCentavos).toBeNull();
  // Not even with a count: the count is this party's, not one traveler's.
  const counted = summarize(perItem, 1, { [priceKey(801)]: 2 });
  expect(counted.cost.transport.totalMin).toBe(19000);
  expect(counted.startingFareCentavos).toBeNull();
  const free = drive(price(801, id(900), 'fuel', 'Fuel', 0, 'item'));
  expect(summarize(free).startingFareCentavos).toBe(7000);
});

test('AC03 the starting fare takes the lower end of a range', () => {
  // 2000 per person, then 9000 to 10000 per vehicle of three, then a free
  // walk.
  expect(summarize(knownCapacity, 7).startingFareCentavos).toBe(11000);
});

test('AC03 there is no starting fare beside an unknown fare, even one known to be per person', () => {
  // 2000 per person, then a leg whose amount nobody has stated.
  const first = leg(1, 'jeepney', 10, 5, 1, 2000, 'person');
  const unstated = routeOf('commute', [
    first,
    leg(2, 'boat', 30, 10, 2, null, null),
  ]);
  const perPerson = routeOf('commute', [
    first,
    leg(2, 'boat', 30, 10, 2, null, 'person'),
  ]);
  expect(summarize(unstated).startingFareCentavos).toBeNull();
  expect(summarize(perPerson).startingFareCentavos).toBeNull();
  expect(summarize(perPerson).cost.transport).toStrictEqual(
    incomplete(2000, 2000, [legKey(900, 2)]),
  );
});

// Freshness

const dated = (
  fareUpdatedAt: string | null,
  verifiedAt: string | null,
): SummaryRoute => ({ ...routeOf('commute', []), fareUpdatedAt, verifiedAt });
const freshness = (
  fareUpdatedAt: string | null,
  verifiedAt: string | null,
  nowMs = now,
) => summarize(dated(fareUpdatedAt, verifiedAt), 1, undefined, nowMs).freshness;

test('AC03 a fare dated exactly 90 days ago is current, and outdated one millisecond later', () => {
  expect(freshness(fareLimit, fareLimit)).toStrictEqual({
    fareUpdatedAt: fareLimit,
    verifiedAt: fareLimit,
    fare: 'current',
    verification: 'current',
  });
  expect(freshness(fareLimit, fareLimit, now + 1)).toStrictEqual({
    fareUpdatedAt: fareLimit,
    verifiedAt: fareLimit,
    fare: 'outdated',
    verification: 'current',
  });
});

test('AC03 a verification dated exactly 180 days ago is current, and outdated one millisecond later', () => {
  expect(freshness(verificationLimit, verificationLimit)).toStrictEqual({
    fareUpdatedAt: verificationLimit,
    verifiedAt: verificationLimit,
    fare: 'outdated',
    verification: 'current',
  });
  expect(
    freshness(verificationLimit, verificationLimit, now + 1),
  ).toStrictEqual({
    fareUpdatedAt: verificationLimit,
    verifiedAt: verificationLimit,
    fare: 'outdated',
    verification: 'outdated',
  });
});

test('AC03 microseconds inside one millisecond do not change the answer', () => {
  for (const at of [
    '2026-09-02T00:00:00.000Z',
    '2026-09-02T00:00:00.000001Z',
    '2026-09-02T00:00:00.000999Z',
  ]) {
    expect(freshness(at, null).fare).toBe('current');
    expect(freshness(at, null, now + 1).fare).toBe('outdated');
  }
  // One microsecond before the limit is earlier than it, and no earlier than
  // a limit one millisecond back.
  const before = '2026-09-01T23:59:59.999999Z';
  expect(freshness(before, null).fare).toBe('outdated');
  expect(freshness(before, null, now - 1).fare).toBe('current');
});

test('AC03 a fraction is read as a part of a second, whatever its length', () => {
  // Half a second, not five milliseconds.
  expect(freshness('2026-09-02T00:00:00.5Z', null, now + 500).fare).toBe(
    'current',
  );
  expect(freshness('2026-09-02T00:00:00.5Z', null, now + 501).fare).toBe(
    'outdated',
  );
  expect(freshness('2026-09-02T00:00:00.12Z', null, now + 120).fare).toBe(
    'current',
  );
  expect(freshness('2026-09-02T00:00:00.12Z', null, now + 121).fare).toBe(
    'outdated',
  );
  // 123.9 milliseconds.
  expect(freshness('2026-09-02T00:00:00.1239Z', null, now + 123).fare).toBe(
    'current',
  );
  expect(freshness('2026-09-02T00:00:00.1239Z', null, now + 124).fare).toBe(
    'outdated',
  );
});

test('AC03 the fare date and the verification date are judged apart, and come back as given', () => {
  expect(freshness(ago.days10, ago.days200)).toStrictEqual({
    fareUpdatedAt: ago.days10,
    verifiedAt: ago.days200,
    fare: 'current',
    verification: 'outdated',
  });
  expect(freshness(null, ago.days10)).toStrictEqual({
    fareUpdatedAt: null,
    verifiedAt: ago.days10,
    fare: 'unverified',
    verification: 'current',
  });
  expect(freshness(ago.days200, null)).toStrictEqual({
    fareUpdatedAt: ago.days200,
    verifiedAt: null,
    fare: 'outdated',
    verification: 'unverified',
  });
  // Not rewritten to the six digits the server writes.
  expect(
    freshness('2026-11-21T08:30:00Z', '2026-11-21T08:30:00.5Z'),
  ).toStrictEqual({
    fareUpdatedAt: '2026-11-21T08:30:00Z',
    verifiedAt: '2026-11-21T08:30:00.5Z',
    fare: 'current',
    verification: 'current',
  });
});

test('AC03 a year below 100 is read as written, not as a year of the 1900s', () => {
  const at = '0099-12-31T00:00:00Z';
  expect(freshness(at, at, Date.UTC(2000, 0, 15))).toStrictEqual({
    fareUpdatedAt: at,
    verifiedAt: at,
    fare: 'outdated',
    verification: 'outdated',
  });
});

test('AC03 a date that is not written as the contract writes it is refused', () => {
  for (const at of ['2026-11-21', '2026-11-21T00:00:00+08:00', '']) {
    expect(() => summarizeV1(dated(at, null), { partySize: 1 }, now)).toThrow(
      RangeError,
    );
    expect(() => summarizeV1(dated(null, at), { partySize: 1 }, now)).toThrow(
      RangeError,
    );
  }
});

// The pattern takes each of these: a 13th month, month 00, day 00, 30
// February, 29 February of 2023 and of 1900, 31 April, hour 24, minute 60,
// second 60 and year 0000. Then three of them with a fraction, as the server
// writes every date with six digits of one. The contract refuses them all.
test.each([
  '2026-13-01T00:00:00Z',
  '2026-00-10T00:00:00Z',
  '2026-11-00T00:00:00Z',
  '2026-02-30T00:00:00Z',
  '2023-02-29T00:00:00Z',
  '1900-02-29T00:00:00Z',
  '2026-04-31T00:00:00Z',
  '2026-11-21T24:00:00Z',
  '2026-11-21T00:60:00Z',
  '2026-11-21T00:00:60Z',
  '0000-06-15T00:00:00Z',
  '2026-02-30T00:00:00.5Z',
  '2026-04-31T00:00:00.000000Z',
  '2026-11-21T24:00:00.000000Z',
])('AC03 %s is not on the calendar or the clock, and is refused', (at) => {
  expect(() => summarizeV1(dated(at, null), { partySize: 1 }, now)).toThrow(
    RangeError,
  );
  expect(() => summarizeV1(dated(null, at), { partySize: 1 }, now)).toThrow(
    RangeError,
  );
});

test('AC03 29 February of a leap year, the first day of year 1 and the last moment of year 9999 are read', () => {
  // 90 days after 29 February is 29 May: 1 day to the end of February, 31 of
  // March, 30 of April and 28 of May. 2400 is a leap year, as 2000 was.
  for (const year of [2024, 2000, 2400]) {
    const at = `${year}-02-29T00:00:00Z`;
    const limit = Date.UTC(year, 4, 29);
    expect(freshness(at, null, limit).fare).toBe('current');
    expect(freshness(at, null, limit + 1).fare).toBe('outdated');
  }
  expect(freshness('0001-01-01T00:00:00Z', null).fare).toBe('outdated');
  // The contract takes a date to the end of year 9999. Its six digits of
  // fraction are cut to 999 milliseconds, and the fare is current until 90
  // days after that millisecond.
  const last = Date.UTC(9999, 11, 31, 23, 59, 59, 999);
  const ninetyDays = 90 * 24 * 60 * 60 * 1000;
  const written = '9999-12-31T23:59:59.999999Z';
  expect(freshness(written, null, last + ninetyDays).fare).toBe('current');
  expect(freshness(written, null, last + ninetyDays + 1).fare).toBe('outdated');
});

test('AC03 for the record, not a rule: a clock set back before the fare date still answers current', () => {
  // docs/backend/summaries.md asks for "uncertain" freshness when the clock
  // is earlier than the last trusted time. Version 1 has no such state, so a
  // fare dated a month after the clock reads as current here. The screen
  // that shows the label must check the clock.
  const clock = Date.UTC(2026, 6, 1);
  expect(freshness('2026-08-01T00:00:00Z', null, clock).fare).toBe('current');
});

test('AC03 a clock of 0 and a clock before 1970 are whole numbers, and are taken', () => {
  // A device whose clock was reset gives one of these. Every date is then
  // ahead of the clock and reads as current, as in the test above.
  const at = '2026-08-01T00:00:00Z';
  for (const clock of [0, -1]) {
    expect(freshness(at, at, clock)).toStrictEqual({
      fareUpdatedAt: at,
      verifiedAt: at,
      fare: 'current',
      verification: 'current',
    });
  }
});

// Preconditions

test.each([0, 21, 1.5, -1, NaN, Infinity])(
  'AC03 a party of %p is refused by both functions',
  (partySize) => {
    expect(() => summarizeV1(route301, { partySize }, now)).toThrow(RangeError);
    expect(() => unitChoiceProblems(route301, { partySize })).toThrow(
      RangeError,
    );
  },
);

test.each([0, 21, 2.5, -1, NaN, Infinity])(
  'AC03 a unit count of %p is refused by both functions',
  (count) => {
    // On a charge of the route and on a key the route does not have.
    for (const key of [legKey(301, 2), priceKey(405)]) {
      const party = { partySize: 2, unitsByCharge: { [key]: count } };
      expect(() => summarizeV1(route301, party, now)).toThrow(RangeError);
      expect(() => unitChoiceProblems(route301, party)).toThrow(RangeError);
    }
  },
);

test.each([NaN, Infinity, -Infinity, 1.5])(
  'AC03 a clock of %p is refused',
  (nowMs) => {
    // Against NaN no date is outdated: a fare dated in 2020 would pass for
    // current. The clock is refused whatever the route holds: a fare date, a
    // date of verification alone, or neither.
    for (const route of [
      dated('2020-01-01T00:00:00Z', null),
      dated(null, '2020-01-01T00:00:00Z'),
      dated(null, null),
    ]) {
      expect(() => summarizeV1(route, { partySize: 1 }, nowMs)).toThrow(
        RangeError,
      );
    }
  },
);

test('AC03 a party and a count of 1 and of 20 are accepted, and the largest amount stays exact', () => {
  const key = legKey(900, 1);
  const route = charged(1000, 'vehicle');
  expect(summarize(route, 1, { [key]: 1 }).cost.transport.totalMax).toBe(1000);
  expect(summarize(route, 20, { [key]: 20 }).cost.transport.totalMax).toBe(
    20000,
  );
  expect(problems(route, 20, { [key]: 20 })).toStrictEqual([]);
  expect(
    summarize(charged(2_000_000_000, 'person'), 20).cost.transport.totalMax,
  ).toBe(40_000_000_000);
});

// The contract and the input

// Jest checks no types, so the typecheck is what holds this: a published
// snapshot is a summary route as it stands, with no cast.
const asSummaryRoute = (snapshot: PublishedRouteSnapshot): SummaryRoute =>
  snapshot;

type Offer = PublishedRouteSnapshot['offers'][number];

// Route 301 as get_route_snapshot_v1 sends it: the prices of the place and of
// no other route, and an offer, which never enters a sum. A case may put an
// amount on the offer.
const snapshot301 = (offer: Partial<Offer> = {}) =>
  publishedRouteSnapshotSchema.parse({
    schemaVersion: 1,
    calculationVersion: 1,
    placeId: id(101),
    placeName: 'Test Falls',
    routeId: id(301),
    revisionId: id(201),
    direction: 'to_place',
    variant: 'commute',
    origin: { name: 'Test Terminal', point: { latitude: 0, longitude: 0 } },
    destination: {
      name: 'Test destination',
      point: { latitude: 0.01, longitude: 0.01 },
    },
    availability: 'open',
    accessNotes: null,
    seasonalityNotes: null,
    parkingNotes: null,
    legs: route301.legs.map((item) => ({
      ...item,
      fromName: `Test stop ${item.sequence}`,
      toName: `Test stop ${item.sequence + 1}`,
      fromPoint: null,
      toPoint: null,
      signboard: null,
      meters: null,
      operatingNotes: null,
      transferNotes: null,
    })),
    prices: [revision201[0], revision201[1]].map((item) => ({
      ...item,
      unitLabel: null,
      notes: null,
    })),
    offers: [
      {
        offerId: id(501),
        title: 'Picnic hut bundle',
        description: 'Ask at the gate.',
        inclusions: null,
        exclusions: null,
        amountMinCentavos: null,
        amountMaxCentavos: null,
        basis: null,
        coversPeople: null,
        validFrom: null,
        validUntil: null,
        terms: null,
        ...offer,
      },
    ],
    photos: [],
    summary: summary301,
    sourceLabel: 'Synthetic test fixture',
    verifiedAt: ago.days10,
    fareUpdatedAt: ago.days10,
    syncedAt: '2026-12-01T00:00:00.000000Z',
  });

test('AC03 a saved snapshot is summarized as it stands, to the summary it carries', () => {
  const snapshot = snapshot301();
  expect(summarize(asSummaryRoute(snapshot))).toStrictEqual(snapshot.summary);
});

test('AC03 an offer with an amount enters no sum', () => {
  // 45000 to 60000 for a hut that takes four. Charged as a price, it would
  // add one hut for one traveler.
  const snapshot = snapshot301({
    amountMinCentavos: 45000,
    amountMaxCentavos: 60000,
    basis: 'group',
    coversPeople: 4,
  });
  expect(snapshot.offers[0].amountMinCentavos).toBe(45000);
  expect(summarize(asSummaryRoute(snapshot))).toStrictEqual(snapshot.summary);
});

const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

test('AC03 a deeply frozen route and party give the same answer, and nothing is changed', () => {
  // The published commute with its legs and prices out of order, built anew
  // on every call.
  const shuffled = (): SummaryRoute => ({
    routeId: id(301),
    variant: 'commute',
    fareUpdatedAt: ago.days10,
    verifiedAt: ago.days10,
    legs: [
      leg(3, 'walk', 5, 0, 2, 0, 'person'),
      leg(1, 'jeepney', 10, 5, 1, 2000, 'person'),
      leg(2, 'tricycle', 15, 0, 3, 10000, 'vehicle'),
    ],
    prices: [
      price(402, null, 'guide', 'Trail guide', 20000, 'group', true),
      price(401, null, 'entrance', 'Entrance', 3000, 'person'),
    ],
  });
  const travelers = (): Party => ({
    partySize: 2,
    unitsByCharge: { [priceKey(402)]: 1, [legKey(301, 2)]: 1 },
  });
  const expected: RouteSummary = {
    ...summary301,
    partySize: 2,
    cost: {
      transport: complete(14000, 14000, [
        { chargeKey: legKey(301, 2), assumption: 'capacity_unchecked' },
      ]),
      otherFees: complete(6000, 6000),
      optionalCharges: complete(20000, 20000, [
        { chargeKey: priceKey(402), assumption: 'capacity_unchecked' },
      ]),
    },
  };

  const frozenRoute = deepFreeze(shuffled());
  const frozenParty = deepFreeze(travelers());
  expect(held(summarizeV1(frozenRoute, frozenParty, now))).toStrictEqual(
    expected,
  );
  expect(unitChoiceProblems(frozenRoute, frozenParty)).toStrictEqual([]);

  const route = shuffled();
  const party = travelers();
  expect(held(summarizeV1(route, party, now))).toStrictEqual(expected);
  expect(unitChoiceProblems(route, party)).toStrictEqual([]);
  expect(route).toStrictEqual(shuffled());
  expect(party).toStrictEqual(travelers());
});

// Unit choices

test('AC03 every count that cannot apply is reported, in key order', () => {
  expect(
    problems(seatsTwo, 5, {
      [priceKey(405)]: 1,
      [priceKey(402)]: 1,
      [legKey(301, 2)]: 2,
      [priceKey(401)]: 1,
      [legKey(301, 3)]: 5,
      [legKey(301, 1)]: 2,
    }),
  ).toStrictEqual([
    { chargeKey: legKey(301, 1), reason: 'person_basis' },
    { chargeKey: legKey(301, 2), reason: 'capacity' },
    { chargeKey: legKey(301, 3), reason: 'person_basis' },
    { chargeKey: priceKey(401), reason: 'person_basis' },
    { chargeKey: priceKey(405), reason: 'foreign' },
  ]);
});

test('AC03 a count on a charge with no known basis or capacity can apply', () => {
  expect(problems(route305, 3, { [legKey(305, 1)]: 3 })).toStrictEqual([]);
  expect(problems(route302, 2, { [priceKey(403)]: 4 })).toStrictEqual([]);
});

test('AC03 a count below a known capacity cannot apply, whatever the charge is per', () => {
  const route = routeOf(
    'commute',
    [],
    [
      price(801, null, 'rental', 'Raft', 40000, 'item', true, 2),
      price(802, null, 'other', 'Shed', null, null, true, 2),
    ],
  );
  expect(
    problems(route, 5, { [priceKey(801)]: 2, [priceKey(802)]: 2 }),
  ).toStrictEqual([
    { chargeKey: priceKey(801), reason: 'capacity' },
    { chargeKey: priceKey(802), reason: 'capacity' },
  ]);
  expect(
    problems(route, 5, { [priceKey(801)]: 3, [priceKey(802)]: 3 }),
  ).toStrictEqual([]);
});

test('AC03 a per-person charge takes no count, even one its capacity would allow', () => {
  const key = legKey(900, 1);
  const route = charged(2000, 'person', 2);
  expect(problems(route, 4, { [key]: 2 })).toStrictEqual([
    { chargeKey: key, reason: 'person_basis' },
  ]);
  expect(problems(route, 4, { [key]: 1 })).toStrictEqual([
    { chargeKey: key, reason: 'person_basis' },
  ]);
});

test('AC03 no unit counts, no problems', () => {
  expect(problems(route301, 3, {})).toStrictEqual([]);
  expect(problems(route301, 3, undefined)).toStrictEqual([]);
  expect(unitChoiceProblems(route301, { partySize: 3 })).toStrictEqual([]);
});

test('AC03 a count on a charge the listing does not state is foreign only where the route has no such charge', () => {
  // The request contract refuses such a key by its form before this is asked.
  // The server's rule itself asks only whether the route has the charge.
  expect(problems(route305, 1, { 'required:entrance': 1 })).toStrictEqual([]);
  expect(problems(route301, 1, { 'required:entrance': 1 })).toStrictEqual([
    { chargeKey: 'required:entrance', reason: 'foreign' },
  ]);
});

test('AC03 the summary is defined for counts that cannot apply', () => {
  // A count for another route's price changes nothing. A count on a
  // per-person fare is ignored, and one below the known capacity of a charge
  // per vehicle or per group is raised to it: both are ported above.
  expect(summarize(route301, 1, { [priceKey(405)]: 3 })).toStrictEqual(
    summary301,
  );
  // A count per item stands: two rafts for a party of five, though a raft
  // takes two.
  const rafts = routeOf(
    'commute',
    [],
    [price(801, null, 'rental', 'Raft', 40000, 'item', true, 2)],
  );
  expect(
    summarize(rafts, 5, { [priceKey(801)]: 2 }).cost.optionalCharges,
  ).toStrictEqual(complete(80000, 80000));
});
