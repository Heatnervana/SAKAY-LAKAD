import {
  draftContentSchema,
  storedDraftContentSchema,
  type DraftContent,
  type StoredDraftContent,
} from '@contracts/draft-content';

import {
  submissionProblems,
  type ListingToSubmit,
} from './submission-problems';

// The server's own expectations are in
// supabase/tests/database/08_drafts.test.sql. The listings below are its
// fixtures written out by hand, and every expected answer is written by hand
// too. All of it is fictional.

type Place = DraftContent['place'];
type Route = DraftContent['routes'][number];
type Leg = Route['legs'][number];
type Price = DraftContent['prices'][number];

// tests.id in supabase/tests/database/fixtures.psql: id(7) is
// 00000000-0000-4000-8000-000000000007.
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// tests.in_route: a path inside one route, as a submission reports it.
const inRoute = (route: number, field: string) =>
  `content.routes.${id(route)}.${field}`;

// One ID as an app may hold it and as the server writes it.
const upperRoute = 'ABCDEF12-3456-4ABC-8DEF-ABCDEF123456';
const lowerRoute = 'abcdef12-3456-4abc-8def-abcdef123456';

// tests.content(), lines 161-203, in parts: a complete listing with one
// commute of two legs, one fee and one offer.
const place = (): Place => ({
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
});

const ride = (): Leg => ({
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
});

const walk = (): Leg => ({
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
});

// Route 306.
const commute = (): Route => ({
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
  legs: [ride(), walk()],
});

// The place's own fee: it names no route.
const entrance = (): Price => ({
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
});

const complete = (): DraftContent => ({
  place: place(),
  routes: [commute()],
  prices: [entrance()],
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
});

// tests.fee, lines 1056-1063: a cost of one route, one amount at both ends.
const fee = (
  price: number,
  route: number,
  kind: Price['kind'],
  label: string,
  amount: number | null,
  basis: Price['basis'],
): Price => ({
  priceId: id(price),
  routeId: id(route),
  kind,
  label,
  amountMinCentavos: amount,
  amountMaxCentavos: amount,
  basis,
  coversPeople: null,
  optional: false,
  unitLabel: null,
  notes: null,
});

// A drive to the place: route 311 in the server's tests.
const drive = (): Route => ({
  ...commute(),
  routeId: id(311),
  variant: 'own_vehicle',
});

// A draft as it is opened, lines 1867-1868: a place of nulls and four empty
// lists.
const emptyDraft = (): DraftContent => ({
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
  routes: [],
  prices: [],
  offers: [],
  photos: [],
});

// The draft saved with gaps, lines 1880-1901: a commute with nothing filled
// in, a drive with a bare second leg and only its fuel, a drive back with no
// fuel, and four photos.
const withGaps = (): DraftContent => ({
  ...complete(),
  routes: [
    {
      ...commute(),
      routeId: id(312),
      origin: { name: null, point: null },
      destination: { name: null, point: null },
      sourceLabel: null,
      legs: [],
    },
    {
      ...commute(),
      routeId: id(311),
      variant: 'own_vehicle',
      legs: [ride(), { ...walk(), fromName: null, toName: null, effort: null }],
    },
    {
      ...commute(),
      routeId: id(331),
      direction: 'from_place',
      variant: 'own_vehicle',
    },
  ],
  prices: [
    fee(481, 311, 'fuel', 'Fuel', null, null),
    fee(483, 331, 'toll', 'Toll', 0, 'vehicle'),
    fee(484, 331, 'parking', 'Parking', 2000, 'vehicle'),
  ],
  offers: [],
  photos: [
    { assetId: id(701), altText: null },
    { assetId: id(702), altText: null },
    { assetId: id(704), altText: null },
    { assetId: id(705), altText: null },
  ],
});

// What the server answers for it, lines 1908-1919. Lines 1920-1922, its three
// photos, are the server's alone: only it knows the state of an upload.
const gapProblems = {
  [inRoute(312, 'origin.name')]: 'required',
  [inRoute(312, 'origin.point')]: 'required',
  [inRoute(312, 'destination.name')]: 'required',
  [inRoute(312, 'destination.point')]: 'required',
  [inRoute(312, 'sourceLabel')]: 'required',
  [inRoute(312, 'legs')]: 'required',
  [inRoute(311, 'legs.1.fromName')]: 'required',
  [inRoute(311, 'legs.1.toName')]: 'required',
  [inRoute(311, 'legs.1.effort')]: 'required',
  [inRoute(311, 'prices.toll')]: 'required',
  [inRoute(311, 'prices.parking')]: 'required',
  [inRoute(331, 'prices.fuel')]: 'required',
};

// One listing with a gap of every kind that can stand together: a place that
// lacks all a place may lack; a drive that lacks all a route may lack, with
// gaps in its first and third legs and no cost stated; then a commute with no
// leg. The drive holds its ID in upper case and is listed first though it
// sorts last, so the order of the list, a sorted order and the server's lower
// case can be told apart.
const everyGap = (): DraftContent => ({
  ...emptyDraft(),
  routes: [
    {
      ...commute(),
      routeId: upperRoute,
      variant: 'own_vehicle',
      origin: { name: null, point: null },
      destination: { name: null, point: null },
      sourceLabel: null,
      legs: [
        { ...ride(), fromName: null, toName: null, effort: null },
        walk(),
        { ...walk(), toName: null },
      ],
    },
    { ...commute(), routeId: id(311), sourceLabel: null, legs: [] },
  ],
});

// Its problems in reading order.
const everyGapPaths = [
  'content.place.name',
  'content.place.category',
  'content.place.kind',
  'content.place.area.municipalityCode',
  'content.place.area.municipalityName',
  'content.place.location',
  'content.place.sourceLabel',
  `content.routes.${lowerRoute}.origin.name`,
  `content.routes.${lowerRoute}.origin.point`,
  `content.routes.${lowerRoute}.destination.name`,
  `content.routes.${lowerRoute}.destination.point`,
  `content.routes.${lowerRoute}.sourceLabel`,
  `content.routes.${lowerRoute}.legs.0.fromName`,
  `content.routes.${lowerRoute}.legs.0.toName`,
  `content.routes.${lowerRoute}.legs.0.effort`,
  `content.routes.${lowerRoute}.legs.2.toName`,
  `content.routes.${lowerRoute}.prices.fuel`,
  `content.routes.${lowerRoute}.prices.toll`,
  `content.routes.${lowerRoute}.prices.parking`,
  inRoute(311, 'sourceLabel'),
  inRoute(311, 'legs'),
];

// The answer that names exactly these paths.
const required = (paths: string[]) =>
  Object.fromEntries(paths.map((path) => [path, 'required']));

// Every DraftContent in this file goes through here. A listing the save
// contract refuses, or rewrites, is a broken fixture: it fails here, loudly,
// and not as a wrong expectation further down.
const accepted = (content: DraftContent): DraftContent => {
  expect(draftContentSchema.parse(content)).toEqual(content);
  return content;
};
const problemsOf = (content: DraftContent) =>
  submissionProblems(accepted(content));

// Freezes a listing all the way down. Changing a list in place then throws,
// as a sort or a push does. A plain assignment does not: under Jest the check
// is not in strict mode, so the write is dropped and nothing is thrown.
const deepFreeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

// Every path private.submission_problems builds without a photo, lines
// 916-958: a field of the place, the routes as a whole, or something inside
// one route, which is named by its ID in lower case.
const lowerUuid = '[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}';
const inPlace = [
  'name|category|kind|area\\.municipalityCode|area\\.municipalityName',
  'location|sourceLabel',
].join('|');
const inOneRoute = [
  'origin\\.name|origin\\.point|destination\\.name|destination\\.point',
  'sourceLabel|legs',
  'legs\\.(0|[1-9][0-9]*)\\.(fromName|toName|effort)',
  'prices\\.(fuel|toll|parking)',
].join('|');
const serverPath = new RegExp(
  [
    `^content\\.place\\.(${inPlace})$`,
    '^content\\.routes$',
    `^content\\.routes\\.${lowerUuid}\\.(${inOneRoute})$`,
  ].join('|'),
);

// These two only have to compile. A draft is checked as it is saved and as it
// is read back, which are two types, and each must be a ListingToSubmit as it
// stands, with no cast. Jest does not check types, so no test holds these two
// lines: npm run typecheck does, which reads the test files under src/.
const asSaved = (content: DraftContent): ListingToSubmit => content;
const asRead = (content: StoredDraftContent): ListingToSubmit => content;

// Parity with the server -----------------------------------------------------

// Lines 1864-1877.
test('D08 an empty draft lacks all a place needs, and a route', () => {
  expect(problemsOf(emptyDraft())).toEqual({
    'content.place.name': 'required',
    'content.place.category': 'required',
    'content.place.kind': 'required',
    'content.place.area.municipalityCode': 'required',
    'content.place.area.municipalityName': 'required',
    'content.place.location': 'required',
    'content.place.sourceLabel': 'required',
    'content.routes': 'required',
  });
});

// Lines 1879-1923.
test('D08 a draft with gaps is told each one by route, down to the costs of a drive', () => {
  expect(problemsOf(withGaps())).toEqual(gapProblems);
});

// Lines 1926-1949, which the server takes for review at lines 1974-1976.
test('D08 unknown fares, times and hours do not hold a listing back', () => {
  const lean: DraftContent = {
    ...complete(),
    place: {
      ...place(),
      description: null,
      area: { ...place().area, provinceCode: null, provinceName: null },
    },
    routes: [
      {
        ...commute(),
        routeId: id(311),
        variant: 'own_vehicle',
        availability: 'unknown',
        legs: [
          { ...walk(), meters: null, travelMinutes: null, waitMinutes: null },
          { ...walk(), meters: null, travelMinutes: null, waitMinutes: null },
        ],
      },
    ],
    prices: [
      fee(481, 311, 'fuel', 'Fuel', null, null),
      fee(485, 311, 'toll', 'Toll', null, null),
      fee(486, 311, 'parking', 'Parking', 0, 'vehicle'),
    ],
    offers: [],
    photos: [{ assetId: id(701), altText: null }],
  };
  expect(problemsOf(lean)).toEqual({});
});

// Lines 161-203.
test('D08 a complete listing lacks nothing', () => {
  expect(problemsOf(complete())).toEqual({});
});

// The place ------------------------------------------------------------------

test.each<[string, Place]>([
  ['name', { ...place(), name: null }],
  ['category', { ...place(), category: null }],
  ['kind', { ...place(), kind: null }],
  [
    'area.municipalityCode',
    { ...place(), area: { ...place().area, municipalityCode: null } },
  ],
  [
    'area.municipalityName',
    { ...place(), area: { ...place().area, municipalityName: null } },
  ],
  ['location', { ...place(), location: null }],
  ['sourceLabel', { ...place(), sourceLabel: null }],
])('D08 a place with no %s is told that and nothing else', (field, lacking) => {
  expect(problemsOf({ ...complete(), place: lacking })).toEqual({
    [`content.place.${field}`]: 'required',
  });
});

test('D08 a place may leave its description, hours, province and barangay unknown', () => {
  const content: DraftContent = {
    ...complete(),
    place: {
      ...place(),
      description: null,
      hours: null,
      area: {
        ...place().area,
        provinceCode: null,
        provinceName: null,
        barangayCode: null,
        barangayName: null,
      },
    },
  };
  expect(problemsOf(content)).toEqual({});
});

// A route --------------------------------------------------------------------

test.each<[string, Route]>([
  [
    'origin.name',
    { ...commute(), origin: { ...commute().origin, name: null } },
  ],
  [
    'origin.point',
    { ...commute(), origin: { ...commute().origin, point: null } },
  ],
  [
    'destination.name',
    { ...commute(), destination: { ...commute().destination, name: null } },
  ],
  [
    'destination.point',
    { ...commute(), destination: { ...commute().destination, point: null } },
  ],
  ['sourceLabel', { ...commute(), sourceLabel: null }],
])('D08 a route with no %s is told that and nothing else', (field, lacking) => {
  expect(problemsOf({ ...complete(), routes: [lacking] })).toEqual({
    [inRoute(306, field)]: 'required',
  });
});

test('D08 a route may leave its notes, check dates and availability unknown', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [
      {
        ...commute(),
        verifiedAt: null,
        fareUpdatedAt: null,
        availability: 'unknown',
        accessNotes: null,
        seasonalityNotes: null,
        parkingNotes: null,
      },
    ],
  };
  expect(problemsOf(content)).toEqual({});
});

test('D08 a route with no leg is told so once, and nothing of legs it does not have', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [{ ...commute(), legs: [] }],
  };
  expect(problemsOf(content)).toEqual({ [inRoute(306, 'legs')]: 'required' });
});

test('D08 a route is named in lower case, as the server writes its ID', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [
      {
        ...drive(),
        routeId: 'ABCDEF12-3456-4ABC-8DEF-ABCDEF123456',
        sourceLabel: null,
        legs: [{ ...ride(), effort: null }, walk()],
      },
    ],
    prices: [],
  };
  expect(problemsOf(content)).toEqual({
    'content.routes.abcdef12-3456-4abc-8def-abcdef123456.sourceLabel':
      'required',
    'content.routes.abcdef12-3456-4abc-8def-abcdef123456.legs.0.effort':
      'required',
    'content.routes.abcdef12-3456-4abc-8def-abcdef123456.prices.fuel':
      'required',
    'content.routes.abcdef12-3456-4abc-8def-abcdef123456.prices.toll':
      'required',
    'content.routes.abcdef12-3456-4abc-8def-abcdef123456.prices.parking':
      'required',
  });
});

test('D08 two routes with gaps are each told their own, in the order of the list', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [
      {
        ...commute(),
        routeId: id(331),
        direction: 'from_place',
        sourceLabel: null,
      },
      {
        ...commute(),
        routeId: id(311),
        origin: { ...commute().origin, name: null },
      },
    ],
  };
  const problems = problemsOf(content);
  expect(problems).toEqual({
    [inRoute(331, 'sourceLabel')]: 'required',
    [inRoute(311, 'origin.name')]: 'required',
  });
  expect(Object.keys(problems)).toEqual([
    inRoute(331, 'sourceLabel'),
    inRoute(311, 'origin.name'),
  ]);
});

// A leg ----------------------------------------------------------------------

test('D08 a gap in the second of two legs is reported under legs.1', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [{ ...commute(), legs: [ride(), { ...walk(), effort: null }] }],
  };
  expect(problemsOf(content)).toEqual({
    [inRoute(306, 'legs.1.effort')]: 'required',
  });
});

test('D08 gaps in the first and third of three legs are reported under legs.0 and legs.2', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [
      {
        ...commute(),
        legs: [
          { ...ride(), fromName: null },
          walk(),
          { ...walk(), toName: null },
        ],
      },
    ],
  };
  expect(problemsOf(content)).toEqual({
    [inRoute(306, 'legs.0.fromName')]: 'required',
    [inRoute(306, 'legs.2.toName')]: 'required',
  });
});

test('D08 a gap in the twelfth of twelve legs is reported under legs.11', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [
      {
        ...commute(),
        legs: [
          ...Array.from({ length: 11 }, walk),
          { ...walk(), effort: null },
        ],
      },
    ],
  };
  expect(problemsOf(content)).toEqual({
    [inRoute(306, 'legs.11.effort')]: 'required',
  });
});

test.each<[string, Leg]>([
  ['fromName', { ...ride(), fromName: null }],
  ['toName', { ...ride(), toName: null }],
  ['effort', { ...ride(), effort: null }],
])('D08 a leg with no %s is told that and nothing else', (field, lacking) => {
  const content: DraftContent = {
    ...complete(),
    routes: [{ ...commute(), legs: [lacking, walk()] }],
  };
  expect(problemsOf(content)).toEqual({
    [inRoute(306, `legs.0.${field}`)]: 'required',
  });
});

test('D08 a leg may leave its signboard, distance, times, points and fare unknown', () => {
  const bare: Leg = {
    mode: 'jeepney',
    fromName: 'Test Terminal',
    toName: 'Test Plaza',
    fromPoint: null,
    toPoint: null,
    signboard: null,
    meters: null,
    travelMinutes: null,
    waitMinutes: null,
    effort: 1,
    fare: {
      minCentavos: null,
      maxCentavos: null,
      basis: null,
      coversPeople: null,
    },
    operatingNotes: null,
    transferNotes: null,
  };
  const content: DraftContent = {
    ...complete(),
    routes: [{ ...commute(), legs: [bare, walk()] }],
  };
  expect(problemsOf(content)).toEqual({});
});

// The costs of a drive -------------------------------------------------------

test('D08 a drive that states no cost lacks fuel, toll and parking, in that order', () => {
  const problems = problemsOf({
    ...complete(),
    routes: [drive()],
    prices: [],
  });
  expect(problems).toEqual({
    [inRoute(311, 'prices.fuel')]: 'required',
    [inRoute(311, 'prices.toll')]: 'required',
    [inRoute(311, 'prices.parking')]: 'required',
  });
  expect(Object.keys(problems)).toEqual([
    inRoute(311, 'prices.fuel'),
    inRoute(311, 'prices.toll'),
    inRoute(311, 'prices.parking'),
  ]);
});

// Each cost counts whatever its amount: an unknown, a zero or a sum.
test.each<[string, Price, Record<string, string>]>([
  [
    'fuel, of an unknown amount,',
    fee(481, 311, 'fuel', 'Fuel', null, null),
    {
      [inRoute(311, 'prices.toll')]: 'required',
      [inRoute(311, 'prices.parking')]: 'required',
    },
  ],
  [
    'toll, of zero,',
    fee(485, 311, 'toll', 'Toll', 0, 'vehicle'),
    {
      [inRoute(311, 'prices.fuel')]: 'required',
      [inRoute(311, 'prices.parking')]: 'required',
    },
  ],
  [
    'parking, of a sum,',
    fee(486, 311, 'parking', 'Parking', 2000, 'vehicle'),
    {
      [inRoute(311, 'prices.fuel')]: 'required',
      [inRoute(311, 'prices.toll')]: 'required',
    },
  ],
])(
  'D08 a drive that states only its %s still lacks the other two costs',
  (_stated, price, lacking) => {
    const content: DraftContent = {
      ...complete(),
      routes: [drive()],
      prices: [price],
    };
    expect(problemsOf(content)).toEqual(lacking);
  },
);

test('D08 an optional cost is a stated cost', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [drive()],
    prices: [
      { ...fee(481, 311, 'fuel', 'Fuel', null, null), optional: true },
      { ...fee(485, 311, 'toll', 'Toll', 0, 'vehicle'), optional: true },
      {
        ...fee(486, 311, 'parking', 'Parking', 2000, 'vehicle'),
        optional: true,
      },
    ],
  };
  expect(problemsOf(content)).toEqual({});
});

test('D08 the costs of one drive do not stand in for those of another', () => {
  const content: DraftContent = {
    ...complete(),
    routes: [
      drive(),
      { ...drive(), routeId: id(331), direction: 'from_place' },
    ],
    prices: [
      entrance(),
      fee(482, 331, 'fuel', 'Fuel', null, null),
      fee(483, 331, 'toll', 'Toll', 0, 'vehicle'),
      fee(484, 331, 'parking', 'Parking', 2000, 'vehicle'),
    ],
  };
  expect(problemsOf(content)).toEqual({
    [inRoute(311, 'prices.fuel')]: 'required',
    [inRoute(311, 'prices.toll')]: 'required',
    [inRoute(311, 'prices.parking')]: 'required',
  });
});

// The server counts the prices of the drive itself, p.route_id = t.route_id
// in private.submission_problems, and a price that names no route is none of
// them.
test('D08 fuel that names no route is no cost of a drive', () => {
  // The save contract refuses fuel that names no route, so this is a
  // ListingToSubmit and not a DraftContent.
  const content: ListingToSubmit = {
    ...complete(),
    routes: [drive()],
    prices: [
      { ...fee(481, 311, 'fuel', 'Fuel', null, null), routeId: null },
      fee(485, 311, 'toll', 'Toll', 0, 'vehicle'),
      fee(486, 311, 'parking', 'Parking', 2000, 'vehicle'),
    ],
  };
  expect(submissionProblems(content)).toEqual({
    [inRoute(311, 'prices.fuel')]: 'required',
  });
});

test('D08 a cost belongs to its route whatever the letter case of the two IDs', () => {
  const costsOf = (routeId: string): Price[] => [
    { ...fee(481, 311, 'fuel', 'Fuel', null, null), routeId },
    { ...fee(485, 311, 'toll', 'Toll', 0, 'vehicle'), routeId },
    { ...fee(486, 311, 'parking', 'Parking', 2000, 'vehicle'), routeId },
  ];
  const lowerDrive: DraftContent = {
    ...complete(),
    routes: [{ ...drive(), routeId: lowerRoute }],
    prices: costsOf(upperRoute),
  };
  expect(problemsOf(lowerDrive)).toEqual({});
  const upperDrive: DraftContent = {
    ...complete(),
    routes: [{ ...drive(), routeId: upperRoute }],
    prices: costsOf(lowerRoute),
  };
  expect(problemsOf(upperDrive)).toEqual({});
});

test('D08 a commute states no cost of a drive', () => {
  expect(problemsOf({ ...complete(), prices: [] })).toEqual({});
});

// The answer as a whole ------------------------------------------------------

// A save trims spaces, tabs, line feeds and carriage returns from the ends of
// text and stores what is then empty as null: private.as_text in
// supabase/migrations/005_public_reads.sql. So text that is blank in a
// listing is null in the draft the server judges.
//
// None of the listings below is one the server stores, so they show this
// module's rule and not an answer of the server's. A save refuses the effort
// of 0 each of them holds, as out of range. It does not trim a category or a
// kind either: it refuses a blank one as not on its list, so that those two
// are lacking when blank is the module's rule alone.

const point = { latitude: 0.02, longitude: 0.03 };

// Every text the check reads, each holding what `each` gives for its place
// in the list: eleven texts.
const withTexts = (each: (index: number) => string): ListingToSubmit => ({
  place: {
    name: each(0),
    category: each(1),
    kind: each(2),
    area: { municipalityCode: each(3), municipalityName: each(4) },
    location: point,
    sourceLabel: each(5),
  },
  routes: [
    {
      routeId: id(306),
      variant: 'commute',
      origin: { name: each(6), point },
      destination: { name: each(7), point },
      sourceLabel: each(8),
      legs: [{ fromName: each(9), toName: each(10), effort: 0 }],
    },
  ],
  prices: [],
});

// Each text blank in its own way.
const blankTexts = () =>
  withTexts(
    (index) =>
      ['', ' ', '\t', '\n', '\r', '  ', '\t\t', '\r\n', ' \n ', '\n\n', ' \t'][
        index
      ],
  );

test('D08 blank text is lacking as null is, and an effort of zero is not', () => {
  // The save contract refuses blank text and an effort of zero, so these are
  // ListingToSubmit and not DraftContent.
  const named = (name: string, fromName: string): ListingToSubmit => ({
    place: {
      name,
      category: 'cafe',
      kind: 'business',
      area: { municipalityCode: 'TEST-TOWN', municipalityName: 'Test Town' },
      location: point,
      sourceLabel: 'Owner',
    },
    routes: [
      {
        routeId: id(306),
        variant: 'commute',
        origin: { name: 'Test Terminal', point },
        destination: { name: 'Demo Kapihan', point },
        sourceLabel: 'Owner',
        legs: [{ fromName, toName: 'Demo Kapihan', effort: 0 }],
      },
    ],
    prices: [],
  });
  // Spaces alone, and no character at all. The effort of 0 is not named:
  // only a null effort is lacking, and it is the save that refuses a zero.
  expect(submissionProblems(named('   ', ''))).toEqual({
    'content.place.name': 'required',
    [inRoute(306, 'legs.0.fromName')]: 'required',
  });
  // The four characters the server trims, together.
  expect(submissionProblems(named(' \t\r\n', 'Test Terminal'))).toEqual({
    'content.place.name': 'required',
  });
  // And no other character: the server keeps a no-break space as text, though
  // String.prototype.trim removes one.
  expect(submissionProblems(named('\u00a0', 'Test Terminal'))).toEqual({});
  // Text with those characters at its ends and another between them is not
  // blank.
  expect(submissionProblems(named(' Kapihan\n', '\tTerminal\r'))).toEqual({});
  // Every text the check reads, each blank in its own way.
  expect(submissionProblems(blankTexts())).toEqual({
    'content.place.name': 'required',
    'content.place.category': 'required',
    'content.place.kind': 'required',
    'content.place.area.municipalityCode': 'required',
    'content.place.area.municipalityName': 'required',
    'content.place.sourceLabel': 'required',
    [inRoute(306, 'origin.name')]: 'required',
    [inRoute(306, 'destination.name')]: 'required',
    [inRoute(306, 'sourceLabel')]: 'required',
    [inRoute(306, 'legs.0.fromName')]: 'required',
    [inRoute(306, 'legs.0.toName')]: 'required',
  });
});

// The other half of the rule, for every text the check reads: nothing but
// those four characters is trimmed. String.prototype.trim and \s take each of
// the first nine below for white space, and the server keeps each as text
// (private.as_text trims the four and no more). A zero-width space cannot be
// seen. A save refuses the last three, control characters, so none of them
// is ever stored: they are not blank here either.
test.each([
  ['a no-break space', '\u00a0'],
  ['an ogham space mark', '\u1680'],
  ['an em space', '\u2003'],
  ['a line separator', '\u2028'],
  ['a paragraph separator', '\u2029'],
  ['an ideographic space', '\u3000'],
  ['a byte order mark', '\ufeff'],
  ['a next line', '\u0085'],
  ['a zero-width space', '\u200b'],
  ['a vertical tab', '\v'],
  ['a form feed', '\f'],
  ['U+0001', '\u0001'],
])('D08 %s is text, not blank, in each of the eleven texts', (_, text) => {
  expect(submissionProblems(withTexts(() => text))).toEqual({});
  // Nor between two of the four that are trimmed.
  expect(submissionProblems(withTexts(() => ` ${text}\n`))).toEqual({});
});

test('D08 the problems come in reading order: the place, then each route as listed', () => {
  expect(Object.keys(problemsOf(everyGap()))).toEqual(everyGapPaths);
  // With no route, that is said after the place.
  expect(Object.keys(problemsOf(emptyDraft()))).toEqual([
    'content.place.name',
    'content.place.category',
    'content.place.kind',
    'content.place.area.municipalityCode',
    'content.place.area.municipalityName',
    'content.place.location',
    'content.place.sourceLabel',
    'content.routes',
  ]);
});

test('D08 every problem is the reason required, under a path the server builds', () => {
  const answers = [everyGap(), emptyDraft(), withGaps()].map(problemsOf);
  // So that nothing below passes for want of a problem to look at.
  expect(answers.map((answer) => Object.keys(answer).length)).toEqual([
    21, 8, 12,
  ]);
  for (const answer of answers) {
    for (const [path, reason] of Object.entries(answer)) {
      expect(path).toMatch(serverPath);
      expect(reason).toBe('required');
    }
  }
  // And the pattern refuses what the server never builds: a field it does
  // not ask for, an ID in upper case, a padded number, a photo.
  for (const never of [
    'content.place.description',
    `content.routes.${upperRoute}.sourceLabel`,
    `content.routes.${lowerRoute}.legs.01.effort`,
    `content.photos.${lowerRoute}`,
  ]) {
    expect(never).not.toMatch(serverPath);
  }
});

// A caller may hold its listing frozen. The answer shows that the check
// changes no list in place, which would throw. It does not show that nothing
// is assigned: see deepFreeze.
test('D08 a frozen listing gets the same answer', () => {
  const frozen = deepFreeze(everyGap());
  expect(problemsOf(frozen)).toEqual(required(everyGapPaths));
});

// A listing that is not frozen takes a plain assignment, so it shows one:
// after the check it still equals a fresh one.
test('D08 a listing is left as it was', () => {
  const listing = everyGap();
  problemsOf(listing);
  expect(listing).toEqual(everyGap());
  // Blank text is read as lacking and not replaced by null.
  const blank = blankTexts();
  submissionProblems(blank);
  expect(blank).toEqual(blankTexts());
});

test('D08 every call answers with an object of its own', () => {
  for (const content of [everyGap(), complete()]) {
    const first = problemsOf(content);
    const second = problemsOf(content);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
  }
});

test('D08 a draft is checked as it is saved and as it is read back', () => {
  const saved = accepted(withGaps());
  // What get_draft_v1 answers with for that save, as the app holds it: the
  // same listing without the contact key.
  const read = storedDraftContentSchema.parse(saved);
  expect(read.place).not.toHaveProperty('contact');
  expect(submissionProblems(asSaved(saved))).toEqual(gapProblems);
  expect(submissionProblems(asRead(read))).toEqual(gapProblems);
});
