import type { z } from 'zod';

import {
  draftContentSchema,
  storedDraftContentSchema,
  type DraftContent,
  type StoredDraftContent,
} from '@contracts/draft-content';

type Place = DraftContent['place'];
type Route = DraftContent['routes'][number];
type Leg = Route['legs'][number];
type Price = DraftContent['prices'][number];
type Offer = DraftContent['offers'][number];
type Photo = DraftContent['photos'][number];
type Hours = NonNullable<Place['hours']>;

// The keys and list positions that lead to one part of a listing.
type Path = (string | number)[];

const accepts = (value: unknown) => draftContentSchema.safeParse(value).success;
const reads = (value: unknown) =>
  storedDraftContentSchema.safeParse(value).success;

const issuePaths = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues.map((issue) => issue.path) ?? [];

// Where a save finds fault, each place once and '' being the listing itself.
// A rule that ties keys together is one check on the object holding them, a
// key nobody knows is reported at its object, and a rule across two lists at
// the listing.
const faults = (value: unknown, schema: z.ZodType = draftContentSchema) => [
  ...new Set(issuePaths(schema, value).map((path) => path.join('.'))),
];
const readFaults = (value: unknown) => faults(value, storedDraftContentSchema);

const isList = (value: unknown): value is unknown[] => Array.isArray(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !isList(value);

const get = (value: unknown, path: Path): unknown =>
  path.reduce<unknown>((part, step) => {
    if (isList(part) && typeof step === 'number' && step < part.length)
      return part[step];
    if (isRecord(part) && typeof step === 'string' && step in part)
      return part[step];
    throw new Error(`Nothing at ${path.join('.')}.`);
  }, value);

const record = (value: unknown, path: Path) => {
  const part = get(value, path);
  if (!isRecord(part)) throw new Error(`No object at ${path.join('.')}.`);
  return part;
};

// jsonb_set(value, path, part, true): the value with one part replaced. The
// last step may add a key to an object. Every step before it must be there, so
// a row with a mistyped path fails loudly and does not pass unchanged.
const put = (value: unknown, path: Path, part: unknown): unknown => {
  if (path.length === 0) return part;
  const [step, ...rest] = path;
  if (isList(value) && typeof step === 'number' && step < value.length)
    return value.map((item, index) =>
      index === step ? put(item, rest, part) : item,
    );
  if (
    isRecord(value) &&
    typeof step === 'string' &&
    (rest.length === 0 || step in value)
  )
    return { ...value, [step]: put(value[step], rest, part) };
  throw new Error(`Nothing at ${path.join('.')} to change.`);
};

// value #- path: the value without one key of one of its objects.
const cut = (value: unknown, path: Path): unknown => {
  const holder = path.slice(0, -1);
  const key = path[path.length - 1];
  const whole = record(value, holder);
  if (typeof key !== 'string' || !(key in whole))
    throw new Error(`Nothing at ${path.join('.')} to leave out.`);
  return put(
    value,
    holder,
    Object.fromEntries(Object.entries(whole).filter(([name]) => name !== key)),
  );
};

// object || object: the value with some keys of one of its objects set.
const patch = (value: unknown, path: Path, part: Record<string, unknown>) =>
  put(value, path, { ...record(value, path), ...part });

// generate_series(1, count) and tests.copies.
const series = <T>(count: number, make: (n: number) => T) =>
  Array.from({ length: count }, (_, index) => make(index + 1));
const copies = <T>(item: T, count: number) => series(count, () => item);

// One character to the server, two UTF-16 units to JavaScript.
const emoji = '\u{1F600}';

// Parity with the server -----------------------------------------------------
//
// supabase/tests/database/08_drafts.test.sql lines 364 to 1050 hold 189
// assertions. Nearly each saves the listing of tests.content() with one part
// changed (tests.try) or one key left out (tests.try_without) and states the
// server's answer. The table below has one row for each, under the line its
// assertion starts on, and says what the contract must do with the same body.
// Every value here is that file's own synthetic data, apart from the three
// moments it takes from the server's clock.

// tests.id in fixtures.psql.
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// tests.at is the server's clock shifted: four minutes ahead, which the
// server takes, and six minutes or a day ahead, which it refuses. No clock is
// read here, so a row means the same whenever it runs: a moment long past
// stands for the first, and one that no clock has reached for the others.
const longPast = '2000-01-01T00:00:00Z';
const farAhead = '2999-01-01T00:00:00Z';

// tests.content(), lines 161 to 203: one commute of two legs, one fee and one
// offer.
const content: DraftContent = {
  place: {
    name: 'Demo Kapihan',
    category: 'cafe',
    kind: 'business',
    description: 'A synthetic cafe used only by the database tests.',
    area: {
      provinceCode: 'TEST-PROV',
      provinceName: 'Test Province',
      municipalityCode: 'TEST-TOWN',
      municipalityName: 'Test Town',
      barangayCode: null,
      barangayName: null,
    },
    location: { latitude: 0.02, longitude: 0.03 },
    hours: null,
    contact: null,
    sourceLabel: 'Owner',
  },
  routes: [
    {
      routeId: id(306),
      direction: 'to_place',
      variant: 'commute',
      origin: { name: 'Test Terminal', point: { latitude: 0, longitude: 0 } },
      destination: {
        name: 'Demo Kapihan',
        point: { latitude: 0.02, longitude: 0.03 },
      },
      sourceLabel: 'Owner',
      verifiedAt: null,
      fareUpdatedAt: null,
      availability: 'open',
      accessNotes: null,
      seasonalityNotes: null,
      parkingNotes: null,
      legs: [
        {
          mode: 'jeepney',
          fromName: 'Test Terminal',
          toName: 'Test Plaza',
          fromPoint: null,
          toPoint: null,
          signboard: 'PLAZA',
          meters: null,
          travelMinutes: 12,
          waitMinutes: 5,
          effort: 1,
          fare: {
            minCentavos: 1500,
            maxCentavos: 2000,
            basis: 'person',
            coversPeople: null,
          },
          operatingNotes: null,
          transferNotes: null,
        },
        {
          mode: 'walk',
          fromName: 'Test Plaza',
          toName: 'Demo Kapihan',
          fromPoint: null,
          toPoint: null,
          signboard: null,
          meters: 150,
          travelMinutes: 3,
          waitMinutes: 0,
          effort: 1,
          fare: {
            minCentavos: null,
            maxCentavos: null,
            basis: null,
            coversPeople: null,
          },
          operatingNotes: null,
          transferNotes: null,
        },
      ],
    },
  ],
  prices: [
    {
      priceId: id(451),
      routeId: null,
      kind: 'entrance',
      label: 'Entrance',
      amountMinCentavos: 0,
      amountMaxCentavos: 0,
      basis: 'person',
      coversPeople: null,
      optional: false,
      unitLabel: null,
      notes: null,
    },
  ],
  offers: [
    {
      offerId: id(551),
      title: 'Merienda set',
      description: null,
      inclusions: null,
      exclusions: null,
      amountMinCentavos: null,
      amountMaxCentavos: null,
      basis: null,
      coversPeople: null,
      validFrom: null,
      validUntil: null,
      terms: null,
    },
  ],
  photos: [],
};
const [route] = content.routes;
const [ride, stroll] = route.legs;
const [fee] = content.prices;
const [merienda] = content.offers;

// The listing of lines 371 to 395: everything unknown but what gives a row
// its identity.
const bare: DraftContent = {
  place: {
    name: null,
    category: null,
    kind: null,
    description: null,
    area: {
      provinceCode: null,
      provinceName: null,
      municipalityCode: null,
      municipalityName: null,
      barangayCode: null,
      barangayName: null,
    },
    location: null,
    hours: null,
    contact: null,
    sourceLabel: null,
  },
  routes: [
    {
      routeId: id(306),
      direction: 'to_place',
      variant: 'commute',
      origin: { name: null, point: null },
      destination: { name: null, point: null },
      sourceLabel: null,
      verifiedAt: null,
      fareUpdatedAt: null,
      availability: 'unknown',
      accessNotes: null,
      seasonalityNotes: null,
      parkingNotes: null,
      legs: [
        {
          mode: 'other',
          fromName: null,
          toName: null,
          fromPoint: null,
          toPoint: null,
          signboard: null,
          meters: null,
          travelMinutes: null,
          waitMinutes: null,
          effort: null,
          fare: {
            minCentavos: null,
            maxCentavos: null,
            basis: null,
            coversPeople: null,
          },
          operatingNotes: null,
          transferNotes: null,
        },
      ],
    },
  ],
  prices: [
    {
      priceId: id(451),
      routeId: null,
      kind: 'other',
      label: 'Fee',
      amountMinCentavos: null,
      amountMaxCentavos: null,
      basis: null,
      coversPeople: null,
      optional: true,
      unitLabel: null,
      notes: null,
    },
  ],
  offers: [
    {
      offerId: id(551),
      title: 'Offer',
      description: null,
      inclusions: null,
      exclusions: null,
      amountMinCentavos: null,
      amountMaxCentavos: null,
      basis: null,
      coversPeople: null,
      validFrom: null,
      validUntil: null,
      terms: null,
    },
  ],
  photos: [],
};
// The body of lines 396 to 399: the same with a blank name and description.
const blank = put(
  put(bare, ['place', 'name'], '   '),
  ['place', 'description'],
  ' \n\t ',
);

// tests.week: a week with one day's entry repeated, and optionally a different
// last day.
const week = (day: unknown, last: unknown = day) => ({
  timezone: 'Asia/Manila',
  days: [...copies(day, 6), last],
});
const open = { closed: false, intervals: [{ opens: 480, closes: 1020 }] };
// Lines 570 to 572: two-span days from midnight to midnight, Sunday closed.
const longWeek = week(
  {
    closed: false,
    intervals: [
      { opens: 0, closes: 720 },
      { opens: 720, closes: 1440 },
    ],
  },
  { closed: true, intervals: [] },
);

// One body the server was sent, and the parts of it the assertion changed.
type Case = { paths: Path[]; body: unknown };
// What the server did with it, and so what the contract must do.
type Verdict =
  // The server refuses, for a reason the contract can know: refused here too.
  | 'refused'
  // The server accepts: accepted here too.
  | 'accepted'
  // The server refuses for a reason only it can know: accepted here.
  | 'server only'
  // The server accepts blank text and stores null: refused here, where the
  // contract is narrower than the server. The caller sends null.
  | 'blank'
  // What the server then read back: a case for the stored listing.
  | 'read back';
type Row = { line: number; verdict: Verdict; cases: Case[] };

// tests.try and tests.try_without.
const change = (path: Path, value: unknown): Case => ({
  paths: [path],
  body: put(content, path, value),
});
const leaveOut = (path: Path): Case => ({
  paths: [path],
  body: cut(content, path),
});
// The opening hours of the listing, and a week of open days with this Sunday.
const hoursOf = (value: unknown) => change(['place', 'hours'], value);
const sunday = (last: unknown) => hoursOf(week(open, last));
const spans = (...intervals: unknown[]) => sunday({ closed: false, intervals });

const refused = (line: number, ...cases: Case[]): Row => ({
  line,
  verdict: 'refused',
  cases,
});
const accepted = (line: number, ...cases: Case[]): Row => ({
  line,
  verdict: 'accepted',
  cases,
});
const serverOnly = (line: number, ...cases: Case[]): Row => ({
  line,
  verdict: 'server only',
  cases,
});
const readBack = (line: number, body: unknown): Row => ({
  line,
  verdict: 'read back',
  cases: [{ paths: [], body }],
});

const rows: Row[] = [
  // The listing: its parts.
  refused(366, change(['extra'], 1)),
  refused(368, leaveOut(['photos'])),
  {
    line: 396,
    verdict: 'blank',
    cases: [
      {
        paths: [
          ['place', 'name'],
          ['place', 'description'],
        ],
        body: blank,
      },
    ],
  },
  readBack(400, bare),

  // The place.
  refused(403, change(['place'], null)),
  refused(405, change(['place', 'nickname'], 'x')),
  refused(407, leaveOut(['place', 'kind'])),
  refused(410, change(['place', 'name'], 'n'.repeat(161))),
  refused(413, change(['place', 'name'], 'Two\nlines')),
  refused(415, change(['place', 'name'], 7)),
  refused(417, change(['place', 'category'], 'museum')),
  refused(419, change(['place', 'kind'], 'chain')),
  refused(421, change(['place', 'description'], 'd'.repeat(5001))),
  refused(424, change(['place', 'description'], 'bell\u0007')),
  refused(427, change(['place', 'sourceLabel'], 's'.repeat(161))),
  accepted(
    429,
    change(['place'], {
      ...content.place,
      name: 'n'.repeat(160),
      description: 'd'.repeat(5000),
      sourceLabel: 's'.repeat(160),
      area: {
        provinceCode: 'c'.repeat(32),
        provinceName: 'n'.repeat(160),
        municipalityCode: 'c'.repeat(32),
        municipalityName: 'n'.repeat(160),
        barangayCode: 'c'.repeat(32),
        barangayName: 'n'.repeat(160),
      },
    }),
  ),
  refused(438, change(['place', 'contact'], { phone: 'not a phone number' })),

  refused(442, change(['place', 'area'], 'Test Town')),
  refused(444, leaveOut(['place', 'area', 'barangayName'])),
  refused(447, change(['place', 'area', 'region'], 'x')),
  refused(
    449,
    change(['place', 'area', 'provinceCode'], 'c'.repeat(33)),
    change(['place', 'area', 'municipalityCode'], 'c'.repeat(33)),
    change(['place', 'area', 'barangayCode'], 'c'.repeat(33)),
  ),
  refused(
    457,
    change(['place', 'area', 'provinceName'], 'n'.repeat(161)),
    change(['place', 'area', 'municipalityName'], 'n'.repeat(161)),
    change(['place', 'area', 'barangayName'], 'n'.repeat(161)),
  ),

  refused(466, change(['place', 'location'], '0.02,0.03')),
  refused(468, change(['place', 'location'], { latitude: 0.02 })),
  refused(471, change(['place', 'location', 'latitude'], 91)),
  refused(473, change(['place', 'location', 'longitude'], '0.03')),
  refused(475, change(['place', 'location', 'altitude'], 5)),

  // Opening hours.
  refused(494, hoursOf('9 to 5')),
  refused(496, hoursOf({ timezone: 'Asia/Manila' })),
  refused(499, hoursOf({ ...week(open), timezone: 'UTC' })),
  refused(501, hoursOf({ ...week(open), days: 'daily' })),
  refused(503, hoursOf({ ...week(open), days: copies(open, 6) })),
  refused(507, hoursOf({ ...week(open), days: copies(open, 8) })),
  refused(511, sunday({ closed: false })),
  refused(514, sunday({ closed: true, intervals: [], note: 'holiday' })),
  refused(519, sunday({ closed: 'no', intervals: [] })),
  refused(
    522,
    sunday({ closed: true, intervals: [{ opens: 480, closes: 600 }] }),
  ),
  refused(527, sunday({ closed: false, intervals: [] })),
  refused(
    530,
    spans(
      { opens: 60, closes: 120 },
      { opens: 180, closes: 240 },
      { opens: 300, closes: 360 },
    ),
  ),
  refused(535, spans({ opens: -1, closes: 600 })),
  refused(540, spans({ opens: 1441, closes: 1500 })),
  refused(545, spans({ opens: 480, closes: 1441 })),
  refused(550, spans({ closes: 600 })),
  refused(555, spans({ opens: 480, closes: 600, note: 'x' })),
  refused(560, spans({ opens: 600, closes: 600 })),
  refused(565, spans({ opens: 480, closes: 720 }, { opens: 700, closes: 900 })),
  accepted(573, hoursOf(longWeek)),
  readBack(575, put(content, ['place', 'hours'], longWeek)),
  accepted(576, hoursOf(null)),

  // Routes.
  refused(579, change(['routes'], {})),
  // The list check itself, private.as_list, called with no list at all. The
  // nearest body is the listing without its routes.
  refused(582, leaveOut(['routes'])),
  refused(586, change(['routes'], copies(route, 9))),
  accepted(
    588,
    change(
      ['routes'],
      series(8, (n) => ({ ...route, routeId: id(380 + n) })),
    ),
  ),
  refused(594, change(['routes', 0], 'commute')),
  refused(596, leaveOut(['routes', 0, 'accessNotes'])),
  refused(599, change(['routes', 0, 'rank'], 1)),
  refused(601, change(['routes', 0, 'routeId'], '306')),
  refused(603, change(['routes', 0, 'routeId'], null)),
  refused(605, change(['routes'], copies(route, 2))),
  // Taken: the route of another place.
  serverOnly(608, change(['routes', 0, 'routeId'], id(301))),
  refused(611, change(['routes', 0, 'direction'], 'sideways')),
  refused(614, change(['routes', 0, 'direction'], null)),
  refused(617, change(['routes', 0, 'variant'], 'ferry')),
  refused(620, change(['routes', 0, 'variant'], null)),
  refused(622, change(['routes', 0, 'origin'], null)),
  refused(624, leaveOut(['routes', 0, 'origin', 'point'])),
  refused(627, change(['routes', 0, 'origin', 'pin'], 1)),
  refused(629, leaveOut(['routes', 0, 'destination', 'name'])),
  refused(632, change(['routes', 0, 'destination', 'pin'], 1)),
  refused(635, change(['routes', 0, 'origin', 'name'], 'o'.repeat(161))),
  refused(638, change(['routes', 0, 'destination', 'name'], 'd'.repeat(161))),
  refused(641, change(['routes', 0, 'origin', 'point', 'longitude'], 181)),
  refused(644, change(['routes', 0, 'destination', 'point', 'latitude'], -91)),
  refused(647, change(['routes', 0, 'sourceLabel'], 's'.repeat(161))),
  refused(650, change(['routes', 0, 'verifiedAt'], 'yesterday')),
  // A moment more than five minutes ahead of the server's clock.
  serverOnly(653, change(['routes', 0, 'verifiedAt'], farAhead)),
  serverOnly(655, change(['routes', 0, 'fareUpdatedAt'], farAhead)),
  refused(658, change(['routes', 0, 'fareUpdatedAt'], 20261120)),
  accepted(660, change(['routes', 0, 'verifiedAt'], longPast)),
  refused(662, change(['routes', 0, 'availability'], null)),
  refused(665, change(['routes', 0, 'availability'], 'shut')),
  refused(
    667,
    change(['routes', 0, 'accessNotes'], 'n'.repeat(2001)),
    change(['routes', 0, 'seasonalityNotes'], 'n'.repeat(2001)),
    change(['routes', 0, 'parkingNotes'], 'n'.repeat(2001)),
  ),
  accepted(
    675,
    change(['routes', 0], {
      ...route,
      origin: {
        name: 'o'.repeat(160),
        point: { latitude: -90, longitude: -180 },
      },
      destination: {
        name: 'd'.repeat(160),
        point: { latitude: 90, longitude: 180 },
      },
      sourceLabel: 's'.repeat(160),
      accessNotes: 'a'.repeat(2000),
      seasonalityNotes: 's'.repeat(2000),
      parkingNotes: 'p'.repeat(2000),
    }),
  ),

  // Legs.
  refused(686, change(['routes', 0, 'legs'], null)),
  refused(688, change(['routes', 0, 'legs'], copies(ride, 21))),
  accepted(691, change(['routes', 0, 'legs'], copies(ride, 20))),
  accepted(
    694,
    change(
      ['routes'],
      series(8, (n) => ({
        ...route,
        routeId: id(360 + n),
        legs: copies(
          {
            ...ride,
            operatingNotes: 'o'.repeat(2000),
            transferNotes: 't'.repeat(2000),
          },
          10,
        ),
      })),
    ),
  ),
  refused(702, change(['routes', 0, 'legs', 1], [])),
  refused(704, leaveOut(['routes', 0, 'legs', 1, 'effort'])),
  refused(707, change(['routes', 0, 'legs', 0, 'speed'], 1)),
  refused(709, change(['routes', 0, 'legs', 0, 'mode'], null)),
  refused(712, change(['routes', 0, 'legs', 0, 'mode'], 'plane')),
  refused(
    714,
    change(['routes', 0, 'legs', 0, 'fromName'], 'n'.repeat(161)),
    change(['routes', 0, 'legs', 0, 'toName'], 'n'.repeat(161)),
    change(['routes', 0, 'legs', 0, 'signboard'], 'n'.repeat(161)),
  ),
  refused(722, change(['routes', 0, 'legs', 0, 'fromPoint'], { latitude: 1 })),
  refused(
    725,
    change(['routes', 0, 'legs', 0, 'toPoint'], { latitude: 95, longitude: 1 }),
  ),
  refused(728, change(['routes', 0, 'legs', 0, 'meters'], 1000001)),
  refused(731, change(['routes', 0, 'legs', 0, 'meters'], -1)),
  refused(733, change(['routes', 0, 'legs', 0, 'meters'], 150.5)),
  refused(735, change(['routes', 0, 'legs', 0, 'meters'], '150')),
  refused(738, change(['routes', 0, 'legs', 0, 'travelMinutes'], 1441)),
  refused(741, change(['routes', 0, 'legs', 0, 'travelMinutes'], -1)),
  refused(744, change(['routes', 0, 'legs', 0, 'waitMinutes'], -1)),
  refused(747, change(['routes', 0, 'legs', 0, 'waitMinutes'], 1441)),
  refused(
    750,
    change(['routes', 0, 'legs', 0, 'effort'], 0),
    change(['routes', 0, 'legs', 0, 'effort'], 6),
  ),
  refused(
    755,
    change(['routes', 0, 'legs', 0, 'operatingNotes'], 'n'.repeat(2001)),
    change(['routes', 0, 'legs', 0, 'transferNotes'], 'n'.repeat(2001)),
  ),
  accepted(
    762,
    change(
      ['routes', 0, 'legs'],
      [
        {
          ...ride,
          meters: 1000000,
          travelMinutes: 1440,
          waitMinutes: 1440,
          effort: 5,
          fromName: 'f'.repeat(160),
          toName: 't'.repeat(160),
          signboard: 's'.repeat(160),
          operatingNotes: 'o'.repeat(2000),
          transferNotes: 'x'.repeat(2000),
        },
        { ...stroll, meters: 0, travelMinutes: 0, waitMinutes: 0, effort: 1 },
      ],
    ),
  ),

  // A leg's fare.
  refused(773, change(['routes', 0, 'legs', 0, 'fare'], null)),
  refused(775, leaveOut(['routes', 0, 'legs', 1, 'fare', 'basis'])),
  refused(778, change(['routes', 0, 'legs', 0, 'fare', 'currency'], 'PHP')),
  refused(781, change(['routes', 0, 'legs', 0, 'fare', 'maxCentavos'], null)),
  refused(784, change(['routes', 0, 'legs', 0, 'fare', 'minCentavos'], null)),
  refused(787, change(['routes', 0, 'legs', 0, 'fare', 'maxCentavos'], 1499)),
  refused(
    790,
    change(['routes', 0, 'legs', 0, 'fare', 'maxCentavos'], 2000000001),
  ),
  refused(793, change(['routes', 0, 'legs', 0, 'fare', 'minCentavos'], -1)),
  refused(796, change(['routes', 0, 'legs', 0, 'fare', 'minCentavos'], 15.5)),
  refused(799, change(['routes', 0, 'legs', 0, 'fare', 'basis'], null)),
  refused(802, change(['routes', 0, 'legs', 0, 'fare', 'basis'], 'item')),
  refused(
    805,
    change(['routes', 0, 'legs', 0, 'fare', 'coversPeople'], 0),
    change(['routes', 0, 'legs', 0, 'fare', 'coversPeople'], 21),
  ),
  accepted(
    811,
    change(['routes', 0, 'legs', 1, 'fare'], {
      minCentavos: null,
      maxCentavos: null,
      basis: 'vehicle',
      coversPeople: 4,
    }),
  ),
  accepted(
    815,
    change(['routes', 0, 'legs', 1, 'fare'], {
      minCentavos: 0,
      maxCentavos: 2000000000,
      basis: 'group',
      coversPeople: 20,
    }),
  ),

  // Prices.
  refused(821, change(['prices'], 'none')),
  refused(823, change(['prices'], copies(fee, 41))),
  accepted(
    825,
    change(
      ['prices'],
      series(40, (n) => ({ ...fee, priceId: id(4000 + n) })),
    ),
  ),
  refused(831, change(['prices', 0], 5)),
  refused(833, leaveOut(['prices', 0, 'notes'])),
  refused(835, change(['prices', 0, 'tax'], 1)),
  refused(837, change(['prices', 0, 'priceId'], '451')),
  refused(839, change(['prices', 0, 'priceId'], null)),
  refused(841, change(['prices'], copies(fee, 2))),
  // Taken: the ID of a price in another revision.
  serverOnly(844, change(['prices', 0, 'priceId'], id(401))),
  refused(847, change(['prices', 0, 'kind'], 'tip')),
  refused(849, change(['prices', 0, 'kind'], null)),
  refused(851, change(['prices', 0, 'kind'], 'fuel')),
  refused(854, change(['prices', 0, 'routeId'], id(306))),
  refused(
    857,
    change(['prices', 0], { ...fee, kind: 'toll', routeId: id(399) }),
  ),
  refused(862, change(['prices', 0, 'routeId'], '306')),
  accepted(
    864,
    change(['prices', 0], { ...fee, kind: 'parking', routeId: id(306) }),
  ),
  refused(868, change(['prices', 0, 'label'], null)),
  refused(870, change(['prices', 0, 'label'], '   ')),
  refused(872, change(['prices', 0, 'label'], 'l'.repeat(161))),
  refused(874, change(['prices', 0, 'amountMaxCentavos'], null)),
  refused(877, change(['prices', 0, 'amountMinCentavos'], null)),
  refused(880, change(['prices', 0, 'amountMinCentavos'], 1)),
  refused(883, change(['prices', 0, 'amountMaxCentavos'], 2000000001)),
  refused(886, change(['prices', 0, 'basis'], null)),
  refused(889, change(['prices', 0, 'basis'], 'trip')),
  accepted(891, change(['prices', 0, 'basis'], 'item')),
  refused(893, change(['prices', 0, 'coversPeople'], 21)),
  refused(896, change(['prices', 0, 'optional'], null)),
  refused(899, change(['prices', 0, 'optional'], 'yes')),
  refused(901, change(['prices', 0, 'optional'], 1)),
  refused(903, change(['prices', 0, 'unitLabel'], 'u'.repeat(161))),
  refused(905, change(['prices', 0, 'notes'], 'n'.repeat(2001))),
  accepted(
    908,
    change(
      ['prices'],
      [
        {
          ...fee,
          label: 'l'.repeat(160),
          unitLabel: 'u'.repeat(160),
          notes: 'n'.repeat(2000),
          amountMinCentavos: 0,
          amountMaxCentavos: 2000000000,
          coversPeople: 20,
        },
        {
          ...fee,
          priceId: id(452),
          label: 'Each',
          basis: 'item',
          amountMinCentavos: 2000000000,
          amountMaxCentavos: 2000000000,
          coversPeople: 1,
        },
      ],
    ),
  ),

  // Offers.
  refused(919, change(['offers'], 5)),
  refused(921, change(['offers'], copies(merienda, 13))),
  accepted(
    923,
    change(
      ['offers'],
      series(12, (n) => ({ ...merienda, offerId: id(5000 + n) })),
    ),
  ),
  refused(929, change(['offers', 0], 'set')),
  refused(931, leaveOut(['offers', 0, 'terms'])),
  refused(933, change(['offers', 0, 'discount'], 1)),
  refused(935, change(['offers', 0, 'offerId'], '551')),
  refused(937, change(['offers'], copies(merienda, 2))),
  // Taken: the ID of an offer in another revision.
  serverOnly(940, change(['offers', 0, 'offerId'], id(501))),
  refused(943, change(['offers', 0, 'title'], null)),
  refused(945, change(['offers', 0, 'title'], 't'.repeat(161))),
  refused(947, change(['offers', 0, 'description'], 'd'.repeat(5001))),
  refused(
    950,
    change(['offers', 0, 'inclusions'], 'n'.repeat(2001)),
    change(['offers', 0, 'exclusions'], 'n'.repeat(2001)),
    change(['offers', 0, 'terms'], 'n'.repeat(2001)),
  ),
  refused(958, change(['offers', 0, 'amountMinCentavos'], 500)),
  refused(
    961,
    change(['offers', 0], {
      ...merienda,
      amountMinCentavos: 500,
      amountMaxCentavos: 400,
      basis: 'person',
    }),
  ),
  refused(
    966,
    change(['offers', 0], {
      ...merienda,
      amountMinCentavos: 500,
      amountMaxCentavos: 500,
    }),
  ),
  refused(971, change(['offers', 0, 'validFrom'], '2026-02-30')),
  refused(974, change(['offers', 0, 'validUntil'], '30/11/2026')),
  refused(976, change(['offers', 0, 'validUntil'], 'Dec 1, 2026')),
  refused(978, change(['offers', 0, 'validFrom'], 20261130)),
  refused(
    980,
    change(['offers', 0], {
      ...merienda,
      validFrom: '2026-12-10',
      validUntil: '2026-12-09',
    }),
  ),
  accepted(
    985,
    change(['offers', 0], {
      ...merienda,
      validFrom: '2026-12-10',
      validUntil: '2026-12-10',
    }),
  ),
  accepted(
    989,
    change(['offers', 0], {
      ...merienda,
      title: 't'.repeat(160),
      description: 'd'.repeat(5000),
      inclusions: 'i'.repeat(2000),
      exclusions: 'e'.repeat(2000),
      terms: 't'.repeat(2000),
      amountMinCentavos: 0,
      amountMaxCentavos: 2000000000,
      basis: 'item',
      coversPeople: 20,
    }),
  ),

  // Photos.
  refused(1002, change(['photos'], {})),
  refused(
    1004,
    change(
      ['photos'],
      series(13, (n) => ({ assetId: id(710 + n), altText: null })),
    ),
  ),
  accepted(
    1009,
    change(
      ['photos'],
      series(12, (n) => ({ assetId: id(710 + n), altText: null })),
    ),
  ),
  refused(1014, change(['photos'], ['701'])),
  refused(1016, change(['photos'], [{ assetId: id(701) }])),
  refused(
    1019,
    change(['photos'], [{ assetId: id(701), altText: null, path: 'x' }]),
  ),
  refused(1024, change(['photos'], [{ assetId: '701', altText: null }])),
  // Unknown: an upload of another place, then one that does not exist.
  serverOnly(1027, change(['photos'], [{ assetId: id(703), altText: null }])),
  serverOnly(1032, change(['photos'], [{ assetId: id(799), altText: null }])),
  refused(
    1037,
    change(['photos'], copies({ assetId: id(701), altText: null }, 2)),
  ),
  refused(
    1042,
    change(['photos'], [{ assetId: id(701), altText: 'a'.repeat(501) }]),
  ),
  accepted(
    1047,
    change(['photos'], [{ assetId: id(701), altText: 'a'.repeat(500) }]),
  ),
];

const linesOf = (verdict: Verdict) =>
  rows.filter((row) => row.verdict === verdict).map((row) => row.line);
// The rows of one verdict with a body that fails a check, by line: a failure
// names the assertions to look at.
const failing = (verdict: Verdict, fails: (one: Case) => boolean) =>
  rows
    .filter((row) => row.verdict === verdict && row.cases.some(fails))
    .map((row) => row.line);

// A fault lies on a changed path when one starts the other: it is at a part
// that holds the change, or inside the part that was changed.
const along = (fault: PropertyKey[], path: Path) =>
  fault.slice(0, path.length).every((step, index) => step === path[index]);

test('D08 the table has one row for each of the 189 server assertions', () => {
  const lines = rows.map((row) => row.line);
  expect(lines).toHaveLength(189);
  expect(new Set(lines).size).toBe(189);
  expect(lines).toStrictEqual([...lines].sort((one, other) => one - other));
  expect([lines[0], lines[188]]).toStrictEqual([366, 1047]);
  expect(rows.every((row) => row.cases.length > 0)).toBe(true);

  // The server's answer is 'true  ' in 21 of them: the 20 below and the blank
  // text of line 396.
  expect(linesOf('refused')).toHaveLength(159);
  expect(linesOf('accepted')).toHaveLength(20);
  expect(linesOf('server only')).toStrictEqual([
    608, 653, 655, 844, 940, 1027, 1032,
  ]);
  expect(linesOf('blank')).toStrictEqual([396]);
  expect(linesOf('read back')).toStrictEqual([400, 575]);
});

test('D08 a save refuses what the server refuses, at the part that was changed', () => {
  expect(failing('refused', ({ body }) => accepts(body))).toStrictEqual([]);
  // Every fault lies on the change. One anywhere else is a broken row.
  expect(
    failing('refused', ({ paths, body }) =>
      issuePaths(draftContentSchema, body).some(
        (fault) => !paths.some((path) => along(fault, path)),
      ),
    ),
  ).toStrictEqual([]);
});

test('D08 a save accepts what the server accepts', () => {
  expect(failing('accepted', ({ body }) => !accepts(body))).toStrictEqual([]);
});

test('D08 a save accepts what only the server can refuse', () => {
  expect(failing('server only', ({ body }) => !accepts(body))).toStrictEqual(
    [],
  );
});

test('D08 blank text is refused, not turned into null: the caller sends null', () => {
  // The server takes this body and stores both as null. Here the contract is
  // narrower than the server.
  expect(failing('blank', ({ body }) => accepts(body))).toStrictEqual([]);
  expect(faults(blank)).toStrictEqual(['place.name', 'place.description']);
  expect(draftContentSchema.parse(bare)).toStrictEqual(bare);
});

test('D08 what the server reads back after a save is a stored listing', () => {
  expect(failing('read back', ({ body }) => !reads(body))).toStrictEqual([]);
  // The server sends contact, which is dropped.
  for (const { body } of rows
    .filter((row) => row.verdict === 'read back')
    .flatMap((row) => row.cases))
    expect(storedDraftContentSchema.parse(body)).toStrictEqual(
      cut(body, ['place', 'contact']),
    );
});

// What those cases do not reach ----------------------------------------------
//
// Everything below is invented. The points sit in open ocean, and each ID has
// hex digits past 9, so it differs from itself in upper case.

const commuteId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const driveId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const entranceId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const parkingId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const bundleId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const assetId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

const terminal = { latitude: -2, longitude: 2 };
const plaza = { latitude: -1.97, longitude: 2.02 };
const gate = { latitude: -1.957, longitude: 2.03 };

const shut = { closed: true, intervals: [] };
const allDay = { closed: false, intervals: [{ opens: 420, closes: 1020 }] };
const withBreak = {
  closed: false,
  intervals: [
    { opens: 480, closes: 720 },
    { opens: 780, closes: 1020 },
  ],
};
// Seven days from Monday.
const hours: Hours = {
  timezone: 'Asia/Manila',
  days: [allDay, allDay, allDay, allDay, allDay, withBreak, shut],
};

// A leg with nothing unknown.
const tricycle: Leg = {
  mode: 'tricycle',
  fromName: 'Example Terminal',
  toName: 'Example Plaza',
  fromPoint: terminal,
  toPoint: plaza,
  signboard: 'EXAMPLE PLAZA',
  meters: 4200,
  travelMinutes: 15,
  waitMinutes: 5,
  effort: 1,
  fare: {
    minCentavos: 8000,
    maxCentavos: 10_000,
    basis: 'vehicle',
    coversPeople: 4,
  },
  operatingNotes: 'Rides wait by the terminal gate.\nFewer after dusk.',
  transferNotes: 'Get off at the plaza.',
};
const walk: Leg = {
  mode: 'walk',
  fromName: 'Example Plaza',
  toName: 'Example Falls gate',
  fromPoint: null,
  toPoint: null,
  signboard: null,
  meters: 350,
  travelMinutes: 6,
  waitMinutes: 0,
  effort: 2,
  fare: { minCentavos: 0, maxCentavos: 0, basis: 'person', coversPeople: null },
  operatingNotes: null,
  transferNotes: null,
};
const car: Leg = {
  mode: 'car',
  fromName: 'Example Terminal',
  toName: 'Example Trail parking area',
  fromPoint: terminal,
  toPoint: null,
  signboard: null,
  meters: 9000,
  travelMinutes: 18,
  waitMinutes: null,
  effort: null,
  fare: {
    minCentavos: null,
    maxCentavos: null,
    basis: null,
    coversPeople: null,
  },
  operatingNotes: null,
  transferNotes: 'Park at the lot by the trail.',
};

// A route with nothing unknown, and one with most of it unknown. Moments are
// written to the microsecond, as the server reads them back.
const commute: Route = {
  routeId: commuteId,
  direction: 'to_place',
  variant: 'commute',
  origin: { name: 'Example Terminal', point: terminal },
  destination: { name: 'Example Falls', point: gate },
  sourceLabel: 'Synthetic test fixture',
  verifiedAt: '2026-11-20T05:00:00.000000Z',
  fareUpdatedAt: '2026-11-27T05:00:00.000000Z',
  availability: 'open',
  accessNotes: 'The last stretch is unpaved.',
  seasonalityNotes: 'The trail may close after heavy rain.',
  parkingNotes: 'No parking at the terminal.',
  legs: [tricycle, walk],
};
const drive: Route = {
  routeId: driveId,
  direction: 'to_place',
  variant: 'own_vehicle',
  origin: { name: 'Example Terminal', point: terminal },
  destination: { name: 'Example Falls', point: null },
  sourceLabel: null,
  verifiedAt: null,
  fareUpdatedAt: null,
  availability: 'seasonal',
  accessNotes: null,
  seasonalityNotes: null,
  parkingNotes: null,
  legs: [car],
};

// A price of the place with nothing unknown but its route, and a price of
// the drive.
const entrance: Price = {
  priceId: entranceId,
  routeId: null,
  kind: 'entrance',
  label: 'Entrance',
  amountMinCentavos: 3000,
  amountMaxCentavos: 5000,
  basis: 'person',
  coversPeople: 1,
  optional: false,
  unitLabel: 'visitor',
  notes: 'Pay at the gate.',
};
const parking: Price = {
  priceId: parkingId,
  routeId: driveId,
  kind: 'parking',
  label: 'Parking',
  amountMinCentavos: null,
  amountMaxCentavos: null,
  basis: null,
  coversPeople: null,
  optional: true,
  unitLabel: null,
  notes: null,
};

const bundle: Offer = {
  offerId: bundleId,
  title: 'Picnic hut bundle',
  description: 'A shaded hut and a table for up to six people.',
  inclusions: 'One hut.\nOne table.',
  exclusions: 'Food and drinks.',
  amountMinCentavos: 50_000,
  amountMaxCentavos: 80_000,
  basis: 'group',
  coversPeople: 6,
  validFrom: '2026-12-01',
  validUntil: '2027-01-31',
  terms: 'Ask at the gate. Nothing is booked through the app.',
};

const photo: Photo = {
  assetId,
  altText: 'A wooden gate at the start of a shaded trail.',
};

const place: Place = {
  name: 'Example Falls',
  category: 'waterfall',
  kind: 'public_attraction',
  description:
    'An invented waterfall at the end of a shaded trail.\nNothing here is real.',
  area: {
    provinceCode: 'EXAMPLE-PROV',
    provinceName: 'Example Province',
    municipalityCode: 'EXAMPLE-TOWN',
    municipalityName: 'Example Town',
    barangayCode: 'EXAMPLE-BRGY-1',
    barangayName: 'Barangay Example Uno',
  },
  location: gate,
  hours,
  contact: null,
  sourceLabel: 'Synthetic test fixture',
};

// The fullest save: two routes with their legs, a price of the place and one
// of a route, an offer, a photo and opening hours.
const full: DraftContent = {
  place,
  routes: [commute, drive],
  prices: [entrance, parking],
  offers: [bundle],
  photos: [photo],
};
// The smallest: a place of nulls and four empty lists.
const empty: DraftContent = {
  place: bare.place,
  routes: [],
  prices: [],
  offers: [],
  photos: [],
};
// The same listing read back, as this contract keeps it: without the contact
// the server sends.
const { contact: sentContact, ...keptPlace } = place;
const stored: StoredDraftContent = { ...full, place: keptPlace };

// One object of each kind in the full listing.
const objects: Path[] = [
  [],
  ['place'],
  ['place', 'area'],
  ['place', 'location'],
  ['place', 'hours'],
  ['place', 'hours', 'days', 0],
  ['place', 'hours', 'days', 0, 'intervals', 0],
  ['routes', 0],
  ['routes', 0, 'origin'],
  ['routes', 0, 'origin', 'point'],
  ['routes', 0, 'destination'],
  ['routes', 0, 'destination', 'point'],
  ['routes', 0, 'legs', 0],
  ['routes', 0, 'legs', 0, 'fromPoint'],
  ['routes', 0, 'legs', 0, 'toPoint'],
  ['routes', 0, 'legs', 0, 'fare'],
  ['prices', 0],
  ['offers', 0],
  ['photos', 0],
];
// Every key of those objects.
const keys = objects.flatMap((path) =>
  Object.keys(record(full, path)).map((key) => [...path, key]),
);
const dotted = (paths: Path[]) => paths.map((path) => path.join('.')).sort();

// Every key of a save that may be null by itself. Each holds a value in the
// full listing.
const nullable: Path[] = [
  ['place', 'name'],
  ['place', 'category'],
  ['place', 'kind'],
  ['place', 'description'],
  ['place', 'area', 'provinceCode'],
  ['place', 'area', 'provinceName'],
  ['place', 'area', 'municipalityCode'],
  ['place', 'area', 'municipalityName'],
  ['place', 'area', 'barangayCode'],
  ['place', 'area', 'barangayName'],
  ['place', 'location'],
  ['place', 'hours'],
  ['place', 'sourceLabel'],
  ['routes', 0, 'origin', 'name'],
  ['routes', 0, 'origin', 'point'],
  ['routes', 0, 'destination', 'name'],
  ['routes', 0, 'destination', 'point'],
  ['routes', 0, 'sourceLabel'],
  ['routes', 0, 'verifiedAt'],
  ['routes', 0, 'fareUpdatedAt'],
  ['routes', 0, 'accessNotes'],
  ['routes', 0, 'seasonalityNotes'],
  ['routes', 0, 'parkingNotes'],
  ['routes', 0, 'legs', 0, 'fromName'],
  ['routes', 0, 'legs', 0, 'toName'],
  ['routes', 0, 'legs', 0, 'fromPoint'],
  ['routes', 0, 'legs', 0, 'toPoint'],
  ['routes', 0, 'legs', 0, 'signboard'],
  ['routes', 0, 'legs', 0, 'meters'],
  ['routes', 0, 'legs', 0, 'travelMinutes'],
  ['routes', 0, 'legs', 0, 'waitMinutes'],
  ['routes', 0, 'legs', 0, 'effort'],
  ['routes', 0, 'legs', 0, 'fare', 'coversPeople'],
  ['routes', 0, 'legs', 0, 'operatingNotes'],
  ['routes', 0, 'legs', 0, 'transferNotes'],
  ['prices', 0, 'coversPeople'],
  ['prices', 0, 'unitLabel'],
  ['prices', 0, 'notes'],
  ['offers', 0, 'description'],
  ['offers', 0, 'inclusions'],
  ['offers', 0, 'exclusions'],
  ['offers', 0, 'coversPeople'],
  ['offers', 0, 'validFrom'],
  ['offers', 0, 'validUntil'],
  ['offers', 0, 'terms'],
  ['photos', 0, 'altText'],
];
// The ends of an amount and its basis may be null too, but not one by one:
// a rule ties them, and null in one alone is a fault of the three together.
const tied: Path[] = [
  ['routes', 0, 'legs', 0, 'fare', 'minCentavos'],
  ['routes', 0, 'legs', 0, 'fare', 'maxCentavos'],
  ['routes', 0, 'legs', 0, 'fare', 'basis'],
  ['prices', 0, 'amountMinCentavos'],
  ['prices', 0, 'amountMaxCentavos'],
  ['prices', 0, 'basis'],
  ['offers', 0, 'amountMinCentavos'],
  ['offers', 0, 'amountMaxCentavos'],
  ['offers', 0, 'basis'],
];
// Null already: contact is nothing else, and this price is the place's.
const unknownAlready: Path[] = [
  ['place', 'contact'],
  ['prices', 0, 'routeId'],
];
// Every key that is never null.
const required: Path[] = [
  ['place'],
  ['routes'],
  ['prices'],
  ['offers'],
  ['photos'],
  ['place', 'area'],
  ['place', 'location', 'latitude'],
  ['place', 'location', 'longitude'],
  ['place', 'hours', 'timezone'],
  ['place', 'hours', 'days'],
  ['place', 'hours', 'days', 0, 'closed'],
  ['place', 'hours', 'days', 0, 'intervals'],
  ['place', 'hours', 'days', 0, 'intervals', 0, 'opens'],
  ['place', 'hours', 'days', 0, 'intervals', 0, 'closes'],
  ['routes', 0, 'routeId'],
  ['routes', 0, 'direction'],
  ['routes', 0, 'variant'],
  ['routes', 0, 'origin'],
  ['routes', 0, 'origin', 'point', 'latitude'],
  ['routes', 0, 'origin', 'point', 'longitude'],
  ['routes', 0, 'destination'],
  ['routes', 0, 'destination', 'point', 'latitude'],
  ['routes', 0, 'destination', 'point', 'longitude'],
  ['routes', 0, 'availability'],
  ['routes', 0, 'legs'],
  ['routes', 0, 'legs', 0, 'mode'],
  ['routes', 0, 'legs', 0, 'fromPoint', 'latitude'],
  ['routes', 0, 'legs', 0, 'fromPoint', 'longitude'],
  ['routes', 0, 'legs', 0, 'toPoint', 'latitude'],
  ['routes', 0, 'legs', 0, 'toPoint', 'longitude'],
  ['routes', 0, 'legs', 0, 'fare'],
  ['prices', 0, 'priceId'],
  ['prices', 0, 'kind'],
  ['prices', 0, 'label'],
  ['prices', 0, 'optional'],
  ['offers', 0, 'offerId'],
  ['offers', 0, 'title'],
  ['photos', 0, 'assetId'],
];

// Every text of a listing: where it is in the full listing, how long it may
// be, and whether it is one line or prose of several.
const texts: [Path, number, 'line' | 'prose'][] = [
  [['place', 'name'], 160, 'line'],
  [['place', 'description'], 5000, 'prose'],
  [['place', 'area', 'provinceCode'], 32, 'line'],
  [['place', 'area', 'provinceName'], 160, 'line'],
  [['place', 'area', 'municipalityCode'], 32, 'line'],
  [['place', 'area', 'municipalityName'], 160, 'line'],
  [['place', 'area', 'barangayCode'], 32, 'line'],
  [['place', 'area', 'barangayName'], 160, 'line'],
  [['place', 'sourceLabel'], 160, 'line'],
  [['routes', 0, 'origin', 'name'], 160, 'line'],
  [['routes', 0, 'destination', 'name'], 160, 'line'],
  [['routes', 0, 'sourceLabel'], 160, 'line'],
  [['routes', 0, 'accessNotes'], 2000, 'prose'],
  [['routes', 0, 'seasonalityNotes'], 2000, 'prose'],
  [['routes', 0, 'parkingNotes'], 2000, 'prose'],
  [['routes', 0, 'legs', 0, 'fromName'], 160, 'line'],
  [['routes', 0, 'legs', 0, 'toName'], 160, 'line'],
  [['routes', 0, 'legs', 0, 'signboard'], 160, 'line'],
  [['routes', 0, 'legs', 0, 'operatingNotes'], 2000, 'prose'],
  [['routes', 0, 'legs', 0, 'transferNotes'], 2000, 'prose'],
  [['prices', 0, 'label'], 160, 'line'],
  [['prices', 0, 'unitLabel'], 160, 'line'],
  [['prices', 0, 'notes'], 2000, 'prose'],
  [['offers', 0, 'title'], 160, 'line'],
  [['offers', 0, 'description'], 5000, 'prose'],
  [['offers', 0, 'inclusions'], 2000, 'prose'],
  [['offers', 0, 'exclusions'], 2000, 'prose'],
  [['offers', 0, 'terms'], 2000, 'prose'],
  [['photos', 0, 'altText'], 500, 'line'],
];

// Each list with its longest length and an item that is itself each time.
const lists: [Path, number, (n: number) => unknown][] = [
  [['routes'], 8, (n) => ({ ...commute, routeId: id(n) })],
  [['routes', 0, 'legs'], 20, () => walk],
  [['prices'], 40, (n) => ({ ...entrance, priceId: id(n) })],
  [['offers'], 12, (n) => ({ ...bundle, offerId: id(n) })],
  [['photos'], 12, (n) => ({ ...photo, assetId: id(n) })],
];

test('D08 the smallest save and the fullest parse to exactly themselves', () => {
  expect(draftContentSchema.parse(empty)).toStrictEqual(empty);
  expect(draftContentSchema.parse(full)).toStrictEqual(full);
  expect(draftContentSchema.parse(content)).toStrictEqual(content);
});

test('D08 a save refuses a key it does not know, at every level', () => {
  for (const path of objects)
    expect(faults(put(full, [...path, 'extra'], 1))).toStrictEqual([
      path.join('.'),
    ]);
});

test('D08 a save refuses a listing with a key left out, at every level', () => {
  // Among them: content without photos, place without contact, area without
  // barangayCode, a route without availability, a leg without fare, a fare
  // without coversPeople, a price without optional, an offer without terms
  // and a photo without altText.
  expect(keys).toHaveLength(95);
  for (const key of keys)
    expect(faults(cut(full, key))).toStrictEqual([key.join('.')]);
  for (const value of [null, [], 'listing', 1, undefined])
    expect(faults(value)).toStrictEqual(['']);
});

test('D08 every key of a save is one that may be null or one that may not', () => {
  expect(nullable.filter((path) => get(full, path) === null)).toStrictEqual([]);
  expect(tied.filter((path) => get(full, path) === null)).toStrictEqual([]);
  expect(
    unknownAlready.filter((path) => get(full, path) !== null),
  ).toStrictEqual([]);
  expect(
    dotted([...nullable, ...tied, ...unknownAlready, ...required]),
  ).toStrictEqual(dotted(keys));
});

test('D08 a save takes null for a value that may be unknown', () => {
  // The keys that refuse null, of those that must take it: none.
  expect(
    dotted(nullable.filter((path) => !accepts(put(full, path, null)))),
  ).toStrictEqual([]);
  // And all of them null at once.
  expect(draftContentSchema.parse(bare)).toStrictEqual(bare);
});

test('D08 a save refuses null for a value a row cannot do without', () => {
  for (const path of required)
    expect(faults(put(full, path, null))).toStrictEqual([path.join('.')]);
  // One end of an amount, or its basis, cannot be unknown alone.
  for (const path of tied)
    expect(faults(put(full, path, null))).toStrictEqual([
      path.slice(0, -1).join('.'),
    ]);
});

test('D08 a save sends contact as null and as nothing else', () => {
  expect(accepts(put(full, ['place', 'contact'], null))).toBe(true);
  for (const contact of [
    { phone: 'not a phone number' },
    {},
    'desk@example.invalid',
    '',
    false,
    0,
    [],
  ])
    expect(faults(put(full, ['place', 'contact'], contact))).toStrictEqual([
      'place.contact',
    ]);
  expect(faults(cut(full, ['place', 'contact']))).toStrictEqual([
    'place.contact',
  ]);
});

test('D08 typed text is trimmed and never blank', () => {
  const trimmed = draftContentSchema.parse(
    put(
      put(full, ['place', 'name'], ' \t Example Falls \r\n'),
      ['place', 'description'],
      '\n  Two lines.\nOf prose. \t\n',
    ),
  );
  expect(trimmed.place.name).toBe('Example Falls');
  expect(trimmed.place.description).toBe('Two lines.\nOf prose.');

  // A blank is not read as unknown: that is null, and the caller sends it.
  for (const [path] of texts)
    for (const nothing of ['', '   ', ' \t\r\n '])
      expect(faults(put(full, path, nothing))).toStrictEqual([path.join('.')]);
  expect(faults(put(full, ['prices', 0, 'label'], ' '))).toStrictEqual([
    'prices.0.label',
  ]);
  expect(faults(put(full, ['offers', 0, 'title'], ' '))).toStrictEqual([
    'offers.0.title',
  ]);
});

test('D08 a name is one line and prose keeps its line breaks', () => {
  for (const [path, , kind] of texts) {
    const here = [path.join('.')];
    const broken = put(full, path, 'Two\nlines');
    if (kind === 'line') expect(faults(broken)).toStrictEqual(here);
    else expect(get(draftContentSchema.parse(broken), path)).toBe('Two\nlines');
    // Every line end becomes a line feed, and a tab may stay inside prose.
    const mixed = put(full, path, 'One\r\ntwo\rthree\tfour');
    if (kind === 'line') expect(faults(mixed)).toStrictEqual(here);
    else
      expect(get(draftContentSchema.parse(mixed), path)).toBe(
        'One\ntwo\nthree\tfour',
      );
    for (const control of ['bell\u0007', 'null\u0000', 'delete\u007f'])
      expect(faults(put(full, path, control))).toStrictEqual(here);
    expect(faults(put(full, path, 7))).toStrictEqual(here);
  }
});

test('D08 text is held to its limit in characters, not in UTF-16 units', () => {
  // 160 and 161 for a name, 32 and 33 for an area code, 500 and 501 for a
  // photo's description, 2,000 and 2,001 for notes, 5,000 and 5,001 for a
  // description.
  expect(
    [...new Set(texts.map(([, longest]) => longest))].sort((a, b) => a - b),
  ).toStrictEqual([32, 160, 500, 2000, 5000]);
  for (const [path, longest] of texts) {
    const most = emoji.repeat(longest);
    expect(get(draftContentSchema.parse(put(full, path, most)), path)).toBe(
      most,
    );
    expect(faults(put(full, path, most + emoji))).toStrictEqual([
      path.join('.'),
    ]);
    // The limit is on the text after it is trimmed.
    expect(accepts(put(full, path, ` ${most} `))).toBe(true);
  }
});

test('D08 a leg measures in whole numbers within the limits of its columns', () => {
  const measures: [string, number, number][] = [
    ['meters', 0, 1_000_000],
    ['travelMinutes', 0, 1440],
    ['waitMinutes', 0, 1440],
    ['effort', 1, 5],
  ];
  for (const [key, least, most] of measures) {
    const path = ['routes', 0, 'legs', 0, key];
    for (const value of [least, most])
      expect(accepts(put(full, path, value))).toBe(true);
    for (const value of [least - 1, most + 1, 1.5, '5', true, [5]])
      expect(faults(put(full, path, value))).toStrictEqual([path.join('.')]);
  }
});

test('D08 a point is two numbers on the globe', () => {
  const points: Path[] = [
    ['place', 'location'],
    ['routes', 0, 'origin', 'point'],
    ['routes', 0, 'destination', 'point'],
    ['routes', 0, 'legs', 0, 'fromPoint'],
    ['routes', 0, 'legs', 0, 'toPoint'],
  ];
  for (const path of points) {
    for (const point of [
      { latitude: -90, longitude: -180 },
      { latitude: 90, longitude: 180 },
      { latitude: 0, longitude: 0 },
    ])
      expect(accepts(put(full, path, point))).toBe(true);
    for (const [key, value] of [
      ['latitude', 90.001],
      ['latitude', -90.001],
      ['longitude', 180.001],
      ['longitude', -180.001],
      ['latitude', '0.02'],
      ['longitude', Number.NaN],
    ])
      expect(faults(patch(full, path, { [key]: value }))).toStrictEqual([
        [...path, key].join('.'),
      ]);
    for (const value of ['0.02,0.03', [0.02, 0.03], 0])
      expect(faults(put(full, path, value))).toStrictEqual([path.join('.')]);
  }
});

// Where money is stated: a leg's fare, a price and an offer.
const stated: [Path, string, string][] = [
  [['routes', 0, 'legs', 0, 'fare'], 'minCentavos', 'maxCentavos'],
  [['prices', 0], 'amountMinCentavos', 'amountMaxCentavos'],
  [['offers', 0], 'amountMinCentavos', 'amountMaxCentavos'],
];

test('D08 an amount has both ends or neither, in order, and a known one names its basis', () => {
  for (const [path, low, high] of stated) {
    const money = (min: unknown, max: unknown, basis: unknown) =>
      patch(full, path, { [low]: min, [high]: max, basis });
    // Unknown, unknown with a basis, free, one amount and the widest range.
    for (const amount of [
      money(null, null, null),
      money(null, null, 'person'),
      money(0, 0, 'person'),
      money(1500, 1500, 'group'),
      money(0, 2_000_000_000, 'vehicle'),
      money(2_000_000_000, 2_000_000_000, 'vehicle'),
    ])
      expect(faults(amount)).toStrictEqual([]);
    // One end alone, the higher end first, and an amount charged per nothing,
    // zero included.
    for (const amount of [
      money(1500, null, 'person'),
      money(null, 1500, 'person'),
      money(0, null, null),
      money(1501, 1500, 'person'),
      money(1500, 2000, null),
      money(0, 0, null),
    ])
      expect(faults(amount)).toStrictEqual([path.join('.')]);
    // Each end is a whole number of centavos from zero to 2,000,000,000.
    for (const value of [-1, 2_000_000_001, 1500.5, '1500']) {
      expect(faults(money(value, 2_000_000_000, 'person'))).toContain(
        [...path, low].join('.'),
      );
      expect(faults(money(0, value, 'person'))).toContain(
        [...path, high].join('.'),
      );
    }
    // How many people it covers, 1 to 20, goes with any amount or with none.
    for (const coversPeople of [null, 1, 20]) {
      expect(faults(patch(full, path, { coversPeople }))).toStrictEqual([]);
      expect(
        faults(patch(money(null, null, null), path, { coversPeople })),
      ).toStrictEqual([]);
    }
    for (const coversPeople of [0, 21, 1.5, '4'])
      expect(faults(patch(full, path, { coversPeople }))).toStrictEqual([
        [...path, 'coversPeople'].join('.'),
      ]);
  }
});

test('D08 a leg is never charged per item, and a price or an offer may be', () => {
  expect(
    faults(patch(full, ['routes', 0, 'legs', 0, 'fare'], { basis: 'item' })),
  ).toStrictEqual(['routes.0.legs.0.fare.basis']);
  expect(accepts(patch(full, ['prices', 0], { basis: 'item' }))).toBe(true);
  expect(accepts(patch(full, ['offers', 0], { basis: 'item' }))).toBe(true);
});

test('D08 a price says whether it is optional, as true or false', () => {
  for (const optional of [true, false])
    expect(accepts(patch(full, ['prices', 0], { optional }))).toBe(true);
  for (const optional of ['true', 'yes', 1, 0, null])
    expect(faults(patch(full, ['prices', 0], { optional }))).toStrictEqual([
      'prices.0.optional',
    ]);
});

test('D08 fuel, toll and parking belong to a route of the listing, and no other fee does', () => {
  const fees = (price: Price) => put(full, ['prices', 1], price);
  for (const kind of ['fuel', 'toll', 'parking'] as const) {
    expect(accepts(fees({ ...parking, kind }))).toBe(true);
    expect(accepts(fees({ ...parking, kind, routeId: commuteId }))).toBe(true);
    // An ID is the same ID in upper case and in lower.
    expect(
      accepts(fees({ ...parking, kind, routeId: driveId.toUpperCase() })),
    ).toBe(true);
    expect(faults(fees({ ...parking, kind, routeId: null }))).toStrictEqual([
      'prices.1',
    ]);
    // The ID of no route in this listing: a rule across two lists.
    expect(faults(fees({ ...parking, kind, routeId: id(999) }))).toStrictEqual([
      '',
    ]);
  }
  for (const kind of ['entrance', 'guide', 'rental', 'other'] as const) {
    expect(accepts(fees({ ...parking, kind, routeId: null }))).toBe(true);
    expect(faults(fees({ ...parking, kind }))).toStrictEqual(['prices.1']);
  }
  // The route may be the one written in capitals.
  expect(
    accepts(put(full, ['routes', 1, 'routeId'], driveId.toUpperCase())),
  ).toBe(true);
  // The fee of a route that the listing no longer has.
  expect(faults(put(full, ['routes'], [commute]))).toStrictEqual(['']);
  expect(accepts(put(put(full, ['routes'], [commute]), ['prices'], []))).toBe(
    true,
  );
});

test('D08 no ID appears twice in a list, in either letter case', () => {
  // Each list of the full listing, and its first item with the ID in capitals.
  const twice: [string, unknown[], unknown][] = [
    [
      'routes',
      [commute, drive],
      { ...commute, routeId: commuteId.toUpperCase() },
    ],
    [
      'prices',
      [entrance, parking],
      { ...entrance, priceId: entranceId.toUpperCase() },
    ],
    ['offers', [bundle], { ...bundle, offerId: bundleId.toUpperCase() }],
    ['photos', [photo], { ...photo, assetId: assetId.toUpperCase() }],
  ];
  for (const [key, list, shouted] of twice) {
    const [first, ...others] = list;
    expect(faults(put(full, [key], list))).toStrictEqual([]);
    expect(faults(put(full, [key], [...list, first]))).toStrictEqual([key]);
    expect(faults(put(full, [key], [...list, shouted]))).toStrictEqual([key]);
    // Capitals alone are no fault: it is one ID, written once.
    expect(faults(put(full, [key], [shouted, ...others]))).toStrictEqual([]);
  }
  // Each list has its own IDs: an offer may share one with a price.
  expect(accepts(put(full, ['offers', 0, 'offerId'], entranceId))).toBe(true);
  expect(accepts(put(full, ['photos', 0, 'assetId'], commuteId))).toBe(true);
});

test('D08 an ID is 36 characters of hex digits and hyphens', () => {
  const ids: Path[] = [
    ['routes', 0, 'routeId'],
    ['prices', 0, 'priceId'],
    ['offers', 0, 'offerId'],
    ['photos', 0, 'assetId'],
  ];
  for (const path of ids) {
    expect(
      accepts(put(full, path, '00000000-0000-0000-0000-000000000001')),
    ).toBe(true);
    for (const value of ['306', `{${id(306)}}`, id(306).replace(/-/g, ''), 306])
      expect(faults(put(full, path, value))).toStrictEqual([path.join('.')]);
  }
});

test('D08 a fee names its route by an ID of the same form', () => {
  // A fuel fee has a route, so the fee's one fault is the form of the ID it
  // names. The listing has a fault too, because none of its routes has that
  // ID. That one does not show the form is checked: it is found for any text.
  for (const value of ['306', `{${id(306)}}`, id(306).replace(/-/g, '')])
    expect(
      faults(patch(full, ['prices', 0], { kind: 'fuel', routeId: value })),
    ).toStrictEqual(['prices.0.routeId', '']);
});

test('D08 an offer runs between two calendar days, in order', () => {
  const offer = (validFrom: unknown, validUntil: unknown) =>
    patch(full, ['offers', 0], { validFrom, validUntil });
  for (const valid of [
    offer('2026-12-10', '2026-12-10'),
    offer('2026-12-10', null),
    offer(null, '2026-12-10'),
    offer(null, null),
    offer('2024-02-29', '2999-12-31'),
  ])
    expect(accepts(valid)).toBe(true);
  expect(faults(offer('2026-12-10', '2026-12-09'))).toStrictEqual(['offers.0']);
  expect(faults(offer('2027-01-01', '2026-12-31'))).toStrictEqual(['offers.0']);
  for (const day of [
    '2026-02-30',
    '2026-2-03',
    '2025-02-29',
    '30/11/2026',
    '2026-12-01T00:00:00Z',
    20261201,
  ]) {
    expect(faults(offer(day, null))).toStrictEqual(['offers.0.validFrom']);
    expect(faults(offer(null, day))).toStrictEqual(['offers.0.validUntil']);
  }
});

test('D08 a check date is a UTC moment, and whether it has passed is left to the server', () => {
  for (const key of ['verifiedAt', 'fareUpdatedAt']) {
    const path = ['routes', 0, key];
    for (const moment of [
      '2026-12-01T04:05:06Z',
      '2026-12-01T04:05:06.5Z',
      '2026-12-01T04:05:06.123456Z',
      // No clock here: the server refuses this one, by its own.
      '2999-01-01T00:00:00Z',
    ])
      expect(accepts(put(full, path, moment))).toBe(true);
    for (const moment of [
      '2026-12-01T12:05:06+08:00',
      '2026-12-01 04:05:06Z',
      '2026-12-01',
      '2026-02-30T00:00:00Z',
      'yesterday',
      20261201,
    ])
      expect(faults(put(full, path, moment))).toStrictEqual([path.join('.')]);
  }
});

test('D08 opening hours follow the rules of a published place', () => {
  const opening = (value: unknown) => put(full, ['place', 'hours'], value);
  const monday = (day: unknown) =>
    opening({ ...hours, days: [day, ...hours.days.slice(1)] });
  const between = (...intervals: unknown[]) =>
    monday({ closed: false, intervals });

  for (const valid of [
    opening(hours),
    opening({ ...hours, days: copies(shut, 7) }),
    // Two spans that touch, from midnight to midnight.
    between({ opens: 0, closes: 720 }, { opens: 720, closes: 1440 }),
  ])
    expect(accepts(valid)).toBe(true);

  for (const broken of [
    // Six days, and eight.
    opening({ ...hours, days: hours.days.slice(1) }),
    opening({ ...hours, days: [...hours.days, shut] }),
    // Closed with a span, and open with none.
    monday({ closed: true, intervals: [{ opens: 480, closes: 600 }] }),
    between(),
    // A span that does not close after it opens.
    between({ opens: 600, closes: 600 }),
    between({ opens: 600, closes: 480 }),
    // Two that overlap, two out of order, and three.
    between({ opens: 480, closes: 720 }, { opens: 700, closes: 900 }),
    between({ opens: 780, closes: 1020 }, { opens: 480, closes: 720 }),
    between(
      { opens: 60, closes: 120 },
      { opens: 180, closes: 240 },
      { opens: 300, closes: 360 },
    ),
    // A minute off the clock, and half a minute.
    between({ opens: -1, closes: 600 }),
    between({ opens: 480, closes: 1441 }),
    between({ opens: 480.5, closes: 600 }),
  ])
    expect(faults(broken)).toStrictEqual(['place.hours']);

  // Another time zone, and a part of the wrong type.
  expect(faults(opening({ ...hours, timezone: 'Asia/Tokyo' }))).toStrictEqual([
    'place.hours.timezone',
  ]);
  expect(faults(opening({ ...hours, days: 'daily' }))).toStrictEqual([
    'place.hours.days',
  ]);
  expect(faults(monday({ closed: 'no', intervals: [] }))).toStrictEqual([
    'place.hours.days.0.closed',
  ]);
  expect(faults(between({ opens: '480', closes: 600 }))).toStrictEqual([
    'place.hours.days.0.intervals.0.opens',
  ]);
});

test('D08 each list of a save has its longest length', () => {
  // 8 routes, 20 legs in a route, 40 prices, 12 offers and 12 photos. The
  // parking fee is left out, so that the routes may be any.
  const feeless = put(full, ['prices'], [entrance]);
  for (const [path, longest, make] of lists) {
    const here = [path.join('.')];
    expect(faults(put(feeless, path, []))).toStrictEqual([]);
    expect(faults(put(feeless, path, series(longest, make)))).toStrictEqual([]);
    expect(faults(put(feeless, path, series(longest + 1, make)))).toStrictEqual(
      here,
    );
    for (const value of [{}, 'none', 5, null])
      expect(faults(put(feeless, path, value))).toStrictEqual(here);
  }
});

test('D08 a save takes every value the server lists, and no other', () => {
  const sets: [Path, string[], string[]][] = [
    [
      ['place', 'category'],
      [
        'restaurant',
        'cafe',
        'beach',
        'resort',
        'waterfall',
        'viewpoint',
        'attraction',
      ],
      ['museum', 'Cafe'],
    ],
    [['place', 'kind'], ['business', 'public_attraction'], ['chain']],
    [['routes', 0, 'direction'], ['to_place', 'from_place'], ['sideways']],
    // With an underscore. Only the demo snapshot writes a hyphen.
    [['routes', 0, 'variant'], ['commute', 'own_vehicle'], ['own-vehicle']],
    [
      ['routes', 0, 'availability'],
      ['unknown', 'open', 'seasonal', 'closed'],
      ['shut'],
    ],
    [
      ['routes', 0, 'legs', 0, 'mode'],
      [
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
      ],
      ['plane', 'habal-habal', 'ride'],
    ],
    [
      ['routes', 0, 'legs', 0, 'fare', 'basis'],
      ['person', 'vehicle', 'group'],
      ['item', 'trip'],
    ],
    [['prices', 0, 'kind'], ['entrance', 'guide', 'rental', 'other'], ['tip']],
    [['prices', 1, 'kind'], ['fuel', 'toll', 'parking'], ['tip']],
    [['prices', 0, 'basis'], ['person', 'vehicle', 'group', 'item'], ['trip']],
    [['offers', 0, 'basis'], ['person', 'vehicle', 'group', 'item'], ['trip']],
  ];
  for (const [path, listed, others] of sets) {
    for (const value of listed)
      expect(accepts(put(full, path, value))).toBe(true);
    for (const value of [...others, '', 1])
      expect(faults(put(full, path, value))).toStrictEqual([path.join('.')]);
  }
});

// What a read sends back -----------------------------------------------------

test('D08 a read parses to exactly itself, without contact', () => {
  expect(storedDraftContentSchema.parse(stored)).toStrictEqual(stored);
  // The server sends contact, null until public contact details have their
  // privacy notice. It is dropped, whatever it holds.
  expect(storedDraftContentSchema.parse(full)).toStrictEqual(stored);
  expect(
    storedDraftContentSchema.parse(
      put(full, ['place', 'contact'], { phone: 'not a phone number' }),
    ),
  ).toStrictEqual(stored);
  expect(storedDraftContentSchema.parse(empty)).toStrictEqual(
    cut(empty, ['place', 'contact']),
  );
});

test('D08 a read drops a key the server adds later, at every level', () => {
  expect(
    storedDraftContentSchema.parse({ ...stored, revisionNo: 2 }),
  ).toStrictEqual(stored);
  for (const path of objects)
    expect(
      storedDraftContentSchema.parse(put(stored, [...path, 'extra'], 1)),
    ).toStrictEqual(stored);
});

test('D08 a read has every key, with null only where a value may be unknown', () => {
  const sent = keys.filter((key) => key.join('.') !== 'place.contact');
  expect(sent).toHaveLength(94);
  for (const key of sent)
    expect(readFaults(cut(stored, key))).toStrictEqual([key.join('.')]);

  // Null exactly where a save may send it.
  expect(
    dotted(nullable.filter((path) => !reads(put(stored, path, null)))),
  ).toStrictEqual([]);
  // Among the rest: routes, place.area, a route's direction, a leg's mode and
  // a price's label.
  for (const path of required)
    expect(readFaults(put(stored, path, null))).toStrictEqual([path.join('.')]);
  for (const path of tied)
    expect(readFaults(put(stored, path, null))).toStrictEqual([
      path.slice(0, -1).join('.'),
    ]);
  for (const value of [null, [], 'listing', undefined])
    expect(readFaults(value)).toStrictEqual(['']);
});

test('D08 stored text is held to its column and never trimmed', () => {
  for (const [path, longest, kind] of texts) {
    const most = emoji.repeat(longest);
    for (const kept of [most, 'Example Falls ', ' \tx', 'Two\nlines'])
      expect(
        get(storedDraftContentSchema.parse(put(stored, path, kept)), path),
      ).toBe(kept);
    expect(readFaults(put(stored, path, most + emoji))).toStrictEqual([
      path.join('.'),
    ]);
    // A name has at least one character. Prose may be the empty string, which
    // its column allows: only data written outside a save holds one.
    expect(reads(put(stored, path, ''))).toBe(kind === 'prose');
    expect(readFaults(put(stored, path, 7))).toStrictEqual([path.join('.')]);
  }
  expect(reads(put(stored, ['place', 'description'], ''))).toBe(true);
  expect(reads(put(stored, ['place', 'name'], ''))).toBe(false);
});

test('D08 a stored leg keeps the limits of its columns and the two money rules', () => {
  const fare = (part: Record<string, unknown>) =>
    patch(stored, ['routes', 0, 'legs', 0, 'fare'], part);
  for (const part of [
    { minCentavos: null },
    { maxCentavos: null },
    { minCentavos: 10_001 },
    { basis: null },
  ])
    expect(readFaults(fare(part))).toStrictEqual(['routes.0.legs.0.fare']);
  expect(readFaults(fare({ basis: 'item' }))).toStrictEqual([
    'routes.0.legs.0.fare.basis',
  ]);
  for (const part of [
    { minCentavos: null, maxCentavos: null, basis: null },
    { minCentavos: null, maxCentavos: null },
    { minCentavos: 0, maxCentavos: 0 },
    { minCentavos: 0, maxCentavos: 2_000_000_000 },
  ])
    expect(reads(fare(part))).toBe(true);

  for (const [key, value] of [
    ['meters', 1_000_001],
    ['travelMinutes', 1441],
    ['waitMinutes', -1],
    ['effort', 6],
    ['effort', 0],
    ['meters', 1.5],
    ['mode', 'plane'],
  ])
    expect(
      readFaults(put(stored, ['routes', 0, 'legs', 0, key], value)),
    ).toStrictEqual([`routes.0.legs.0.${key}`]);
});

test('D08 a stored listing is refused where a column could not hold it', () => {
  // A part of the stored listing, what it cannot be, and where the fault is.
  const broken: [Path, unknown, string][] = [
    [['place', 'category'], 'museum', 'place.category'],
    [['place', 'kind'], 'chain', 'place.kind'],
    [['place', 'location', 'latitude'], 91, 'place.location.latitude'],
    [['place', 'hours', 'days'], hours.days.slice(1), 'place.hours.days'],
    [['place', 'hours', 'days', 0, 'closed'], true, 'place.hours.days.0'],
    [['place', 'hours', 'timezone'], 'UTC', 'place.hours.timezone'],
    [['routes', 0, 'routeId'], '306', 'routes.0.routeId'],
    [['routes', 0, 'direction'], 'sideways', 'routes.0.direction'],
    [['routes', 0, 'variant'], 'own-vehicle', 'routes.0.variant'],
    [['routes', 0, 'availability'], 'shut', 'routes.0.availability'],
    [
      ['routes', 0, 'verifiedAt'],
      '2026-12-01T12:05:06+08:00',
      'routes.0.verifiedAt',
    ],
    [['routes', 0, 'fareUpdatedAt'], '2026-12-01', 'routes.0.fareUpdatedAt'],
    [
      ['routes', 0, 'origin', 'point', 'longitude'],
      181,
      'routes.0.origin.point.longitude',
    ],
    [['prices', 0, 'amountMaxCentavos'], null, 'prices.0'],
    [['prices', 0, 'basis'], null, 'prices.0'],
    [['prices', 0, 'routeId'], driveId, 'prices.0'],
    [['prices', 1, 'routeId'], null, 'prices.1'],
    [['offers', 0, 'validUntil'], '2026-11-30', 'offers.0'],
    [['offers', 0, 'amountMinCentavos'], 80_001, 'offers.0'],
    [['photos', 0, 'assetId'], '701', 'photos.0.assetId'],
  ];
  for (const [path, value, fault] of broken)
    expect(readFaults(put(stored, path, value))).toStrictEqual([fault]);
});

test('D08 a stored price of a route names a route of the same listing', () => {
  const fees = (routeId: string | null) =>
    put(stored, ['prices', 1], { ...parking, routeId });
  expect(reads(fees(commuteId))).toBe(true);
  // In either letter case, whichever of the two is in capitals.
  expect(reads(fees(driveId.toUpperCase()))).toBe(true);
  expect(
    reads(put(stored, ['routes', 1, 'routeId'], driveId.toUpperCase())),
  ).toBe(true);
  expect(readFaults(fees(id(999)))).toStrictEqual(['']);
  expect(readFaults(put(stored, ['routes'], [commute]))).toStrictEqual(['']);
});

test('D08 no stored route appears twice, in either letter case', () => {
  expect(
    readFaults(put(stored, ['routes'], [commute, drive, drive])),
  ).toStrictEqual(['routes']);
  expect(
    readFaults(
      put(
        stored,
        ['routes'],
        [commute, drive, { ...drive, routeId: driveId.toUpperCase() }],
      ),
    ),
  ).toStrictEqual(['routes']);
});

test('D08 each list of a read has its longest length', () => {
  const feeless = put(stored, ['prices'], [entrance]);
  for (const [path, longest, make] of lists) {
    expect(reads(put(feeless, path, []))).toBe(true);
    expect(reads(put(feeless, path, series(longest, make)))).toBe(true);
    expect(
      readFaults(put(feeless, path, series(longest + 1, make))),
    ).toStrictEqual([path.join('.')]);
  }
});

// The three differences between a read and a save ----------------------------
//
// The first two are below. The third, text that is never trimmed, is in
// 'stored text is held to its column and never trimmed' above.

test('D08 a read is not a valid save until contact: null is added', () => {
  expect(faults(stored)).toStrictEqual(['place.contact']);
  const save: DraftContent = {
    ...stored,
    place: { ...stored.place, contact: null },
  };
  expect(draftContentSchema.parse(save)).toStrictEqual(save);
});

test('D08 a stored description or note may be empty, and a save refuses one', () => {
  for (const [path, , kind] of texts) {
    if (kind !== 'prose') continue;
    expect(reads(put(stored, path, ''))).toBe(true);
    expect(faults(put(full, path, ''))).toStrictEqual([path.join('.')]);
  }
  expect(reads(put(stored, ['place', 'description'], ''))).toBe(true);
  expect(faults(put(full, ['place', 'description'], ''))).toStrictEqual([
    'place.description',
  ]);
});
