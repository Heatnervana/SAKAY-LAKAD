import type { PublishedRouteSnapshot } from '@contracts/public-reads';
import type { CostGroup, RouteSummary } from '@contracts/route-summary-v1';

// The trip summary of a published route at calculation version 1, computed on
// the device. It repeats three functions of
// supabase/migrations/005_public_reads.sql rule for rule:
// private.route_charges, private.unit_choice_error and private.route_summary.
// A traveler who is offline changes the party size or a vehicle count on a
// saved route, and the totals shown must be the ones the server would send.
// Where the SQL does something unexpected, this does the same, with two
// exceptions.
//
// One is the order of two labels: see byText. The other is an amount with
// only its lower end known. The tables allow no such amount
// (supabase/migrations/002_identity_content.sql lines 113-118 and 137-142),
// and neither does the contract. Where the unit count of such a charge is
// unknown, the SQL's test of what is known answers null, not false (005 line
// 400): the charge is left out of the total and out of `missing`. Here it is
// listed as missing. The test behind the starting fare (line 496) answers
// null in the same way: the SQL may still state a starting fare, and here
// there is none.
//
// The route is one the caller has already parsed with its contract, so it is
// not parsed again here. No clock is read either: the caller passes the time
// as nowMs, a whole number of milliseconds, and beyond that it is trusted.
// docs/backend/summaries.md says a device clock earlier than the last trusted
// time must give "uncertain" freshness. Version 1 of the contract has no such
// state, and deciding it is left to the saved-route screen, so `current` from
// here is not the last word offline.
//
// No sum is checked for overflow. A route has at most 20 legs and 40 prices,
// an amount is at most 2,000,000,000 centavos and a count at most 20, so a
// sum is at most 60 x 2,000,000,000 x 20 = 2,400,000,000,000: far inside the
// whole numbers a client holds exactly.

type Snapshot = PublishedRouteSnapshot;
type SnapshotLeg = Snapshot['legs'][number];
type SnapshotPrice = Snapshot['prices'][number];

// The part of a published route the summary reads, so a snapshot is one as it
// stands. One key is wider than the contract's: a leg may have no effort
// rating. The server's rule handles such a leg (005 line 522), though a
// published route always has a rating.
export type SummaryRoute = Pick<
  Snapshot,
  'routeId' | 'variant' | 'fareUpdatedAt' | 'verifiedAt'
> & {
  legs: readonly (Pick<
    SnapshotLeg,
    'sequence' | 'mode' | 'travelMinutes' | 'waitMinutes'
  > & {
    effort: SnapshotLeg['effort'] | null;
    fare: Pick<
      SnapshotLeg['fare'],
      'minCentavos' | 'maxCentavos' | 'basis' | 'coversPeople'
    >;
  })[];
  prices: readonly Pick<
    SnapshotPrice,
    | 'priceId'
    | 'routeId'
    | 'kind'
    | 'label'
    | 'amountMinCentavos'
    | 'amountMaxCentavos'
    | 'basis'
    | 'coversPeople'
    | 'optional'
  >[];
};

export type Party = {
  partySize: number;
  unitsByCharge?: Readonly<Record<string, number>>;
};

export type UnitChoiceProblem = {
  chargeKey: string;
  reason: 'foreign' | 'person_basis' | 'capacity';
};

type Leg = SummaryRoute['legs'][number];
type Price = SummaryRoute['prices'][number];
type Mode = Leg['mode'];
type Kind = Price['kind'];
type Group = keyof RouteSummary['cost'];
type Assumption = CostGroup['assumptions'][number]['assumption'];

// One charge a traveler on the route may meet. Null is unknown, never free.
// A list of charges is ordered by rank, then ord, then label, then key.
type Charge = {
  key: string;
  group: Group;
  min: number | null;
  max: number | null;
  basis: Price['basis'];
  covers: number | null;
  rank: number;
  ord: number;
  label: string;
};

// The server's order of price kinds and of modes, counted from 1 (005 lines
// 365 and 474-475).
const kindOrder: Record<Kind, number> = {
  entrance: 1,
  guide: 2,
  rental: 3,
  fuel: 4,
  toll: 5,
  parking: 6,
  other: 7,
};
const modeOrder: Record<Mode, number> = {
  walk: 1,
  jeepney: 2,
  tricycle: 3,
  habal_habal: 4,
  bus: 5,
  van: 6,
  boat: 7,
  train: 8,
  car: 9,
  other: 10,
};

// Postgres writes a uuid in lower case, and the contract accepts a charge key
// only so. An ID is the same ID in upper case and in lower.
const fold = (id: string) => id.toLowerCase();

const legKey = (routeId: string, sequence: number) =>
  `leg:${routeId}:${sequence}`;

// Code point by code point, and a text that is the start of another comes
// first. The SQL orders two labels by the database's own collation, because
// it names none where it orders charges (005 lines 456 and 459). So this is
// the server's order only where the database orders text by code point. Where
// it does not, two prices of one kind can come the other way round in a list
// of missing charges or of assumptions. No number changes.
const byText = (a: string, b: string) => {
  let at = 0;
  while (at < a.length && at < b.length) {
    const left = a.codePointAt(at) ?? 0;
    const right = b.codePointAt(at) ?? 0;
    if (left !== right) return left - right;
    // A code point beyond U+FFFF takes two places in a string.
    at += left > 0xffff ? 2 : 1;
  }
  return a.length - b.length;
};

const groupOf = (price: Price): Group => {
  if (price.optional) return 'optionalCharges';
  return price.routeId === null ? 'otherFees' : 'transport';
};

// Every charge of the route, in the server's order (005 lines 343-379).
function chargesOf(route: SummaryRoute): Charge[] {
  const routeId = fold(route.routeId);
  // A price of another route counts nowhere, not even as stating its kind.
  const prices = route.prices.filter(
    (price) => price.routeId === null || fold(price.routeId) === routeId,
  );
  // What a listing should state: the entrance of any place, and what a drive
  // costs. A kind that no price states is an unknown charge, never a free
  // one. An optional price states its kind too.
  const needed: Kind[] =
    route.variant === 'own_vehicle'
      ? ['entrance', 'fuel', 'toll', 'parking']
      : ['entrance'];
  const charges: Charge[] = [
    ...route.legs.map((leg): Charge => ({
      key: legKey(routeId, leg.sequence),
      group: 'transport',
      min: leg.fare.minCentavos,
      max: leg.fare.maxCentavos,
      basis: leg.fare.basis,
      covers: leg.fare.coversPeople,
      rank: 0,
      ord: leg.sequence,
      label: '',
    })),
    ...prices.map((price): Charge => ({
      key: `price:${fold(price.priceId)}`,
      group: groupOf(price),
      min: price.amountMinCentavos,
      max: price.amountMaxCentavos,
      basis: price.basis,
      covers: price.coversPeople,
      rank: 1,
      ord: kindOrder[price.kind],
      label: price.label,
    })),
    ...needed
      .filter((kind) => !prices.some((price) => price.kind === kind))
      .map((kind): Charge => ({
        key: `required:${kind}`,
        group: kind === 'entrance' ? 'otherFees' : 'transport',
        min: null,
        max: null,
        basis: null,
        covers: null,
        rank: 2,
        ord: kindOrder[kind],
        label: '',
      })),
  ];
  return charges.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.ord - b.ord ||
      byText(a.label, b.label) ||
      byText(a.key, b.key),
  );
}

const isCount = (value: number) =>
  Number.isInteger(value) && value >= 1 && value <= 20;

// A party as the server accepts it in a request: whole numbers from 1 to 20
// (005 lines 248 and 880-881). Anything else is refused as the server refuses
// it, because a total computed from a party of 0 or 2.5 would be shown to a
// traveler as a price. The form of a key is the caller's contract's to check,
// and so is the number of counts, 60 at most (005 lines 239-241).
function readParty(party: Party) {
  const chosen = new Map(Object.entries(party.unitsByCharge ?? {}));
  if (!isCount(party.partySize))
    throw new RangeError('partySize must be a whole number from 1 to 20');
  if (![...chosen.values()].every(isCount))
    throw new RangeError('a unit count must be a whole number from 1 to 20');
  return { partySize: party.partySize, chosen };
}

// How many units that each cover so many people a party needs: the ceiling
// of partySize / covers, in whole numbers.
const unitsNeeded = (partySize: number, covers: number) => {
  const rest = partySize % covers;
  return (partySize - rest) / covers + (rest === 0 ? 0 : 1);
};

// Null when the count can apply. A count below a known capacity cannot,
// whatever the charge is per.
const problemWith = (
  charge: Charge | undefined,
  count: number,
  partySize: number,
): UnitChoiceProblem['reason'] | null => {
  if (charge === undefined) return 'foreign';
  if (charge.basis === 'person') return 'person_basis';
  if (charge.covers === null) return null;
  return count < unitsNeeded(partySize, charge.covers) ? 'capacity' : null;
};

// Why a chosen unit count cannot apply to this route, for each one that
// cannot, in the order of the keys (005 lines 412-428). The server names one
// problem: the first by its database's sort order of the keys, which cannot
// be checked from here. A list needs no such order, and the server's one is
// always in it.
//
// summarizeV1 does not call this. As get_route_snapshot_v1 does, the caller
// asks here first and summarizes only when the list is empty.
export function unitChoiceProblems(
  route: SummaryRoute,
  party: Party,
): UnitChoiceProblem[] {
  const { partySize, chosen } = readParty(party);
  const charges = new Map(
    chargesOf(route).map((charge): [string, Charge] => [charge.key, charge]),
  );
  const problems: UnitChoiceProblem[] = [];
  for (const [chargeKey, count] of chosen) {
    const reason = problemWith(charges.get(chargeKey), count, partySize);
    if (reason !== null) problems.push({ chargeKey, reason });
  }
  return problems.sort((a, b) => byText(a.chargeKey, b.chargeKey));
}

// A charge with the units that apply to a party (005 lines 386-406). `chosen`
// is the traveler's count under exactly this charge's key.
function applied(charge: Charge, partySize: number, chosen: number | null) {
  const perVehicle = charge.basis === 'vehicle' || charge.basis === 'group';
  let units: number | null = null;
  if (charge.basis === 'person') units = partySize;
  // A count below the known capacity is never used.
  else if (perVehicle && charge.covers !== null)
    units = Math.max(unitsNeeded(partySize, charge.covers), chosen ?? 0);
  else if (perVehicle) units = chosen ?? (partySize === 1 ? 1 : null);
  else if (charge.basis === 'item') units = chosen;

  let assumption: Assumption | null = null;
  if (perVehicle && charge.min !== null && charge.max !== 0 && units !== null) {
    if (charge.covers !== null) assumption = 'capacity_needs_confirmation';
    else
      assumption = chosen === null ? 'one_unit_assumed' : 'capacity_unchecked';
  }
  return {
    ...charge,
    units,
    // What one traveler alone takes. A count per item is never assumed.
    soloUnits: charge.basis === 'person' || perVehicle ? 1 : null,
    // A free charge needs no count.
    known: charge.min !== null && (units !== null || charge.max === 0),
    assumption,
  };
}

type AppliedCharge = ReturnType<typeof applied>;

// An unknown count is counted as 0, as in the SQL: only a free charge is
// added up without one. An unknown amount adds nothing either, as the SQL's
// sum skips it, though no charge that is added up has one: its minimum is
// known, and the contract allows no amount with one end only.
const times = (amount: number | null, units: number | null) =>
  (amount ?? 0) * (units ?? 0);

// One group of charges (005 lines 445-465). A group with no charge is
// complete and totals 0.
function costGroup(charges: AppliedCharge[]): CostGroup {
  const known = charges.filter((charge) => charge.known);
  const knownSubtotalMin = known.reduce(
    (sum, charge) => sum + times(charge.min, charge.units),
    0,
  );
  const knownSubtotalMax = known.reduce(
    (sum, charge) => sum + times(charge.max, charge.units),
    0,
  );
  const complete = known.length === charges.length;
  return {
    knownSubtotalMin,
    knownSubtotalMax,
    totalMin: complete ? knownSubtotalMin : null,
    totalMax: complete ? knownSubtotalMax : null,
    complete,
    missing: charges
      .filter((charge) => !charge.known)
      .map((charge) => charge.key),
    assumptions: charges.flatMap(({ key, assumption }) =>
      assumption === null ? [] : [{ chargeKey: key, assumption }],
    ),
  };
}

// The complete lower bound of transport for one traveler (005 lines 495-498).
// It never depends on the party. A route with no transport charge at all has
// none: the SQL's bool_and over no rows is null.
function startingFare(transport: AppliedCharge[]): number | null {
  const complete =
    transport.length > 0 &&
    transport.every(
      (charge) =>
        charge.min !== null && (charge.soloUnits !== null || charge.max === 0),
    );
  if (!complete) return null;
  return transport.reduce(
    (sum, charge) => sum + times(charge.min, charge.soloUnits),
    0,
  );
}

// Travel and waits (005 lines 499-513). A total means every estimate is
// known; a route with no legs has none, and nothing missing either.
function timeOf(route: SummaryRoute): RouteSummary['time'] {
  const routeId = fold(route.routeId);
  let knownMinutes = 0;
  const missing: string[] = [];
  for (const leg of [...route.legs].sort((a, b) => a.sequence - b.sequence)) {
    knownMinutes += (leg.travelMinutes ?? 0) + (leg.waitMinutes ?? 0);
    const key = legKey(routeId, leg.sequence);
    if (leg.travelMinutes === null) missing.push(`${key}:travel`);
    if (leg.waitMinutes === null) missing.push(`${key}:wait`);
  }
  const complete = route.legs.length > 0 && missing.length === 0;
  return {
    totalMinutes: complete ? knownMinutes : null,
    knownMinutes,
    missing,
  };
}

// The share of travel time by each mode a leg uses, in the server's order of
// modes (005 lines 466-490 and 514-516). Waits never count. A mode with no
// minutes stays in the list.
function modesOf(legs: SummaryRoute['legs']): RouteSummary['modes'] {
  const minutes = new Map<Mode, number>();
  for (const leg of legs)
    minutes.set(
      leg.mode,
      (minutes.get(leg.mode) ?? 0) + (leg.travelMinutes ?? 0),
    );
  const used = [...minutes]
    .map(([mode, travel]) => ({ mode, travel }))
    .sort((a, b) => modeOrder[a.mode] - modeOrder[b.mode]);
  const total = used.reduce((sum, { travel }) => sum + travel, 0);
  // No share without every travel time, or when they add up to nothing.
  if (total <= 0 || legs.some((leg) => leg.travelMinutes === null))
    return used.map(({ mode }) => ({ mode, percent: null }));

  // Largest remainder, so that the rounded shares add up to exactly 100. Each
  // share is rounded down, and the points still to give go to the largest
  // remainders, the earlier mode first between equal ones. Whole numbers
  // throughout: the remainder is taken off before dividing.
  const shares = used.map(({ mode, travel }) => {
    const rest = (travel * 100) % total;
    return { mode, floor: (travel * 100 - rest) / total, rest };
  });
  const left = 100 - shares.reduce((sum, { floor }) => sum + floor, 0);
  const raised = new Set(
    [...shares]
      .sort((a, b) => b.rest - a.rest || modeOrder[a.mode] - modeOrder[b.mode])
      .slice(0, left)
      .map(({ mode }) => mode),
  );
  return shares.map(({ mode, floor }) => ({
    mode,
    percent: floor + (raised.has(mode) ? 1 : 0),
  }));
}

// The hardest leg sets the score, and one unrated leg leaves none (005 lines
// 517-524).
function effortOf(legs: SummaryRoute['legs']): RouteSummary['effort'] {
  let score: number | null = null;
  for (const { effort } of legs) {
    if (effort === null) return { score: null, label: null };
    if (score === null || effort > score) score = effort;
  }
  if (score === null) return { score: null, label: null };
  if (score <= 2) return { score, label: 'easy' };
  return { score, label: score === 3 ? 'moderate' : 'tough' };
}

// A moment as the contract writes it: 2026-12-01T04:05:06Z, with a fraction
// of one to six digits or none.
const momentPattern =
  /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})((?:\.[0-9]{1,6})?)Z$/;

const dayMs = 86_400_000;
// The calendar repeats every 400 years, which are 146,097 days.
const cycleYears = 400;
const cycleMs = 146_097 * dayMs;

const dateError = () =>
  new RangeError('a date must be written as the contract writes it');

// Milliseconds since 1970, the fraction cut to whole milliseconds. The string
// is not handed to Date.parse: only three digits of fraction are standard,
// and the app's engine is not the one the tests run on. A date the contract
// refuses is refused here too: one that is not on the calendar from year 1,
// or whose time is not on the clock from 00:00:00 to 23:59:59.
function readMoment(value: string): number {
  const fields = momentPattern.exec(value);
  if (fields === null) throw dateError();
  const written = fields.slice(1, 7).map(Number);
  const [year, month, day, hour, minute, second] = written;
  const millis = Number(fields[7].slice(1, 4).padEnd(3, '0'));
  // Date.UTC reads a year below 100 as a year of the 1900s, so the date is
  // read one cycle of the calendar later and moved back.
  const later = new Date(
    Date.UTC(year + cycleYears, month - 1, day, hour, minute, second, millis),
  );
  // Date.UTC carries a field that is out of range into the next one, so 30
  // February 2026 comes out as 2 March. Only a date on the calendar and a
  // time on the clock read back as they were written.
  const readBack = [
    later.getUTCFullYear() - cycleYears,
    later.getUTCMonth() + 1,
    later.getUTCDate(),
    later.getUTCHours(),
    later.getUTCMinutes(),
    later.getUTCSeconds(),
  ];
  if (year < 1 || readBack.join() !== written.join()) throw dateError();
  return later.getTime() - cycleMs;
}

// How a date stands against the clock (005 lines 525-534). Outdated means
// strictly earlier than so many days before now: a fare dated exactly 90 days
// ago is still current. Cutting the date to whole milliseconds is exact for
// this comparison, because nowMs is a whole number of milliseconds and so the
// limit is one too.
//
// Belief, not verified: the database's time zone is UTC, so the SQL's
// "90 days" is exactly 90 times 24 hours.
function freshnessOf(
  at: string | null,
  days: number,
  nowMs: number,
): RouteSummary['freshness']['fare'] {
  if (at === null) return 'unverified';
  return readMoment(at) < nowMs - days * dayMs ? 'outdated' : 'current';
}

// The summary private.route_summary builds (005 lines 431-535), with every
// key written every time. It is defined for any unit counts, as the SQL is: a
// count on a per-person charge is ignored, one below the known capacity of a
// charge per vehicle or per group is raised to it, and a count per item
// stands. For counts that cannot apply the server answers with a refusal and
// no summary (005 lines 927-930), so a caller asks unitChoiceProblems first.
export function summarizeV1(
  route: SummaryRoute,
  party: Party,
  nowMs: number,
): RouteSummary {
  const { partySize, chosen } = readParty(party);
  // Against NaN no date is outdated, so a clock that is not a whole number
  // of milliseconds is refused, as a party of 2.5 is.
  if (!Number.isInteger(nowMs))
    throw new RangeError('nowMs must be a whole number of milliseconds');
  const charges = chargesOf(route).map((charge) =>
    applied(charge, partySize, chosen.get(charge.key) ?? null),
  );
  const group = (name: Group) =>
    charges.filter((charge) => charge.group === name);
  return {
    calculationVersion: 1,
    partySize,
    cost: {
      transport: costGroup(group('transport')),
      otherFees: costGroup(group('otherFees')),
      optionalCharges: costGroup(group('optionalCharges')),
    },
    startingFareCentavos: startingFare(group('transport')),
    time: timeOf(route),
    modes: modesOf(route.legs),
    effort: effortOf(route.legs),
    freshness: {
      fareUpdatedAt: route.fareUpdatedAt,
      verifiedAt: route.verifiedAt,
      fare: freshnessOf(route.fareUpdatedAt, 90, nowMs),
      verification: freshnessOf(route.verifiedAt, 180, nowMs),
    },
  };
}
