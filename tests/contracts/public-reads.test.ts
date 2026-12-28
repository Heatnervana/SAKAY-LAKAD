import type { z } from 'zod';

import {
  areaSchema,
  getPlaceRequestSchema,
  getRouteSnapshotRequestSchema,
  hoursSchema,
  offerSchema,
  photoSchema,
  placeCardSchema,
  placeCategory,
  placeDataSchema,
  placeKind,
  priceKind,
  priceSchema,
  publishedLegSchema,
  publishedRouteSnapshotSchema,
  routeDirection,
  routeVariant,
  searchPlacesDataSchema,
  searchPlacesRequestSchema,
  type GetPlaceRequest,
  type GetRouteSnapshotRequest,
  type PlaceCard,
  type PlaceCategory,
  type PlaceData,
  type PlaceKind,
  type PriceKind,
  type PublishedLeg,
  type PublishedRouteSnapshot,
  type RouteDirection,
  type RouteVariant,
  type SearchPlacesData,
  type SearchPlacesRequest,
} from '@contracts/public-reads';
import type { RouteSummary } from '@contracts/route-summary-v1';

type Area = PlaceData['area'];
type Photo = PlaceData['photos'][number];
type Price = PlaceData['prices'][number];
type Offer = PlaceData['offers'][number];
type Hours = NonNullable<PlaceData['hours']>;
type RouteChoice = NonNullable<PlaceCard['route']>;

const accepts = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).success;

// Where a schema finds fault, '' being the value itself. A rule that ties keys
// together is one check on the object holding them, so a value that breaks
// only that rule has one fault, at that object and not at a key.
const faults = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues.map((issue) => issue.path.join('.')) ??
  [];

const without = (value: object, missing: string) =>
  Object.fromEntries(Object.entries(value).filter(([key]) => key !== missing));

const many = <T>(count: number, item: T) => Array<T>(count).fill(item);

const placeId = '11111111-1111-4111-8111-111111111111';
const revisionId = '22222222-2222-4222-8222-222222222222';
const routeId = '33333333-3333-4333-8333-333333333333';
const otherRouteId = '44444444-4444-4444-8444-444444444444';
const assetId = '55555555-5555-4555-8555-555555555555';
const offerId = '66666666-6666-4666-8666-666666666666';
const entranceId = '77777777-7777-4777-8777-777777777771';
const fuelId = '77777777-7777-4777-8777-777777777772';
const tollId = '77777777-7777-4777-8777-777777777773';
const parkingId = '77777777-7777-4777-8777-777777777774';
const guideId = '77777777-7777-4777-8777-777777777775';
// Hex digits past 9, which tell lower case from upper.
const lettered = 'abcdef01-2345-6789-abcd-ef0123456789';
// One character to the server, two UTF-16 units to JavaScript.
const emoji = '\u{1F600}';
const at = '2026-12-01T04:05:06.123456Z';
const checked = '2026-11-20T05:00:00.000000Z';
const fareChecked = '2026-11-27T05:00:00.000000Z';
const cursor = 'eyJ2IjoxfQ';
const everyCategory: PlaceCategory[] = [
  'restaurant',
  'cafe',
  'beach',
  'resort',
  'waterfall',
  'viewpoint',
  'attraction',
];

// Everything below is invented. The points sit in open ocean.
const area: Area = {
  municipalityCode: 'EXAMPLE-TOWN',
  municipalityName: 'Example Town',
  barangayName: 'Barangay Example Uno',
};
const location = { latitude: -1.957, longitude: 2.03 };
const terminal = { latitude: -2, longitude: 2 };
const lot = { latitude: -1.96, longitude: 2.028 };

const photo: Photo = {
  assetId,
  displayOrder: 1,
  altText: 'A wooden gate at the start of a shaded trail.',
};

const entrance: Price = {
  priceId: entranceId,
  routeId: null,
  kind: 'entrance',
  label: 'Entrance',
  amountMinCentavos: 3000,
  amountMaxCentavos: 3000,
  basis: 'person',
  coversPeople: null,
  optional: false,
  unitLabel: null,
  notes: null,
};
const fuel: Price = {
  priceId: fuelId,
  routeId,
  kind: 'fuel',
  label: 'Fuel',
  amountMinCentavos: null,
  amountMaxCentavos: null,
  basis: null,
  coversPeople: null,
  optional: false,
  unitLabel: null,
  notes: 'Depends on your vehicle.',
};
const toll: Price = {
  priceId: tollId,
  routeId,
  kind: 'toll',
  label: 'Toll',
  amountMinCentavos: 0,
  amountMaxCentavos: 0,
  basis: 'vehicle',
  coversPeople: null,
  optional: false,
  unitLabel: null,
  notes: 'No toll on this invented road.',
};
const parking: Price = {
  priceId: parkingId,
  routeId,
  kind: 'parking',
  label: 'Parking',
  amountMinCentavos: 2000,
  amountMaxCentavos: 2000,
  basis: 'vehicle',
  coversPeople: null,
  optional: false,
  unitLabel: 'car',
  notes: 'Pay at the lot.',
};
// A price of the place with nothing unknown but its route.
const guide: Price = {
  priceId: guideId,
  routeId: null,
  kind: 'guide',
  label: 'Trail guide',
  amountMinCentavos: 20_000,
  amountMaxCentavos: 30_000,
  basis: 'group',
  coversPeople: 5,
  optional: true,
  unitLabel: 'guide',
  notes: 'Ask at the gate.',
};

const offer: Offer = {
  offerId,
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
  days: [shut, allDay, allDay, allDay, allDay, withBreak, withBreak],
};
const week = (monday: unknown) => ({
  ...hours,
  days: [monday, ...hours.days.slice(1)],
});

const drive: PublishedLeg = {
  sequence: 1,
  mode: 'car',
  fromName: 'Example Terminal exit',
  toName: 'Example Trail parking area',
  fromPoint: terminal,
  toPoint: lot,
  signboard: 'EXAMPLE TRAIL',
  meters: 9000,
  travelMinutes: 18,
  waitMinutes: 0,
  effort: 1,
  fare: { minCentavos: 0, maxCentavos: 0, basis: 'vehicle', coversPeople: 4 },
  operatingNotes: 'The trail road closes at dusk.',
  transferNotes: 'Park at the lot by the trail.',
};
const walk: PublishedLeg = {
  sequence: 2,
  mode: 'walk',
  fromName: 'Example Trail parking area',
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

// The one summary used wherever an answer carries one: the drive above for
// one traveler, worked by hand from private.route_summary. Both legs and the
// toll are free, the fuel price is unknown, one car is assumed for the 2,000
// centavo parking, and the 3,000 entrance stays apart. Its two dates are the
// snapshot's own: the server reads both from one row.
const summary: RouteSummary = {
  calculationVersion: 1,
  partySize: 1,
  cost: {
    transport: {
      knownSubtotalMin: 2000,
      knownSubtotalMax: 2000,
      totalMin: null,
      totalMax: null,
      complete: false,
      missing: [`price:${fuelId}`],
      assumptions: [
        { chargeKey: `price:${parkingId}`, assumption: 'one_unit_assumed' },
      ],
    },
    otherFees: {
      knownSubtotalMin: 3000,
      knownSubtotalMax: 3000,
      totalMin: 3000,
      totalMax: 3000,
      complete: true,
      missing: [],
      assumptions: [],
    },
    optionalCharges: {
      knownSubtotalMin: 0,
      knownSubtotalMax: 0,
      totalMin: 0,
      totalMax: 0,
      complete: true,
      missing: [],
      assumptions: [],
    },
  },
  startingFareCentavos: null,
  // Travel of 18 and 6 minutes with no wait.
  time: { totalMinutes: 24, knownMinutes: 24, missing: [] },
  modes: [
    { mode: 'walk', percent: 25 },
    { mode: 'car', percent: 75 },
  ],
  effort: { score: 2, label: 'easy' },
  freshness: {
    fareUpdatedAt: fareChecked,
    verifiedAt: checked,
    fare: 'current',
    verification: 'current',
  },
};

const choice: RouteChoice = {
  routeId,
  direction: 'to_place',
  variant: 'own_vehicle',
  originName: 'Example Terminal',
  availability: 'open',
  summary,
};

const card: PlaceCard = {
  placeId,
  revisionId,
  name: 'Example Falls',
  category: 'waterfall',
  area,
  location,
  distanceMeters: 6280,
  heroAssetId: assetId,
  route: choice,
};

const page: SearchPlacesData = {
  items: [card],
  nextCursor: cursor,
  hasMore: true,
};

const place: PlaceData = {
  placeId,
  revisionId,
  name: 'Example Falls',
  category: 'waterfall',
  kind: 'public_attraction',
  description:
    'An invented waterfall at the end of a shaded trail.\nNothing here is real.',
  area,
  location,
  hours,
  sourceLabel: 'Synthetic test fixture',
  firstPublishedAt: '2026-11-01T00:00:00.000000Z',
  publishedAt: at,
  photos: [photo],
  prices: [entrance, fuel, toll, parking],
  offers: [offer],
  routes: [{ ...choice, destinationName: 'Example Falls' }],
};
const [listed] = place.routes;

const snapshot: PublishedRouteSnapshot = {
  schemaVersion: 1,
  calculationVersion: 1,
  placeId,
  placeName: 'Example Falls',
  routeId,
  revisionId,
  direction: 'to_place',
  variant: 'own_vehicle',
  origin: { name: 'Example Terminal', point: terminal },
  destination: { name: 'Example Falls', point: location },
  availability: 'open',
  accessNotes: 'The last stretch is unpaved.',
  seasonalityNotes: 'The trail may close after heavy rain.',
  parkingNotes: 'Park at the lot by the trail.',
  legs: [drive, walk],
  prices: [entrance, fuel, toll, parking],
  offers: [offer],
  photos: [photo],
  summary,
  sourceLabel: 'Synthetic test fixture',
  verifiedAt: checked,
  fareUpdatedAt: fareChecked,
  syncedAt: at,
};

// The same shapes with every unknown explicit.
const bareArea: Area = { ...area, barangayName: null };
const barePhoto: Photo = { ...photo, altText: null };
const barePrice: Price = {
  priceId: entranceId,
  routeId: null,
  kind: 'entrance',
  label: 'Entrance',
  amountMinCentavos: null,
  amountMaxCentavos: null,
  basis: null,
  coversPeople: null,
  optional: false,
  unitLabel: null,
  notes: null,
};
const bareOffer: Offer = {
  offerId,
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
};
const bareHours: Hours = { timezone: 'Asia/Manila', days: many(7, shut) };
const bareLeg: PublishedLeg = {
  sequence: 1,
  mode: 'boat',
  fromName: 'Example Port, Pier 1',
  toName: 'Example Cove jetty',
  fromPoint: null,
  toPoint: null,
  signboard: null,
  meters: null,
  travelMinutes: null,
  waitMinutes: null,
  effort: 2,
  fare: {
    minCentavos: null,
    maxCentavos: null,
    basis: null,
    coversPeople: null,
  },
  operatingNotes: null,
  transferNotes: null,
};
// A place nobody has documented a route to.
const bareCard: PlaceCard = {
  ...card,
  area: bareArea,
  distanceMeters: null,
  heroAssetId: null,
  route: null,
};
const barePage: SearchPlacesData = {
  items: [],
  nextCursor: null,
  hasMore: false,
};
const barePlace: PlaceData = {
  ...place,
  description: null,
  area: bareArea,
  hours: null,
  photos: [],
  prices: [],
  offers: [],
  routes: [],
};
// The summary of the bare snapshot below, worked by hand from
// private.route_summary for one traveler: one boat leg with its fare and
// times unknown, no prices, never verified. An own-vehicle route with no
// fuel, toll or parking entry has those charges unknown, and so has a place
// with no entrance entry.
const bareSummary: RouteSummary = {
  calculationVersion: 1,
  partySize: 1,
  cost: {
    transport: {
      knownSubtotalMin: 0,
      knownSubtotalMax: 0,
      totalMin: null,
      totalMax: null,
      complete: false,
      missing: [
        `leg:${routeId}:1`,
        'required:fuel',
        'required:toll',
        'required:parking',
      ],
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
    optionalCharges: {
      knownSubtotalMin: 0,
      knownSubtotalMax: 0,
      totalMin: 0,
      totalMax: 0,
      complete: true,
      missing: [],
      assumptions: [],
    },
  },
  startingFareCentavos: null,
  time: {
    totalMinutes: null,
    knownMinutes: 0,
    missing: [`leg:${routeId}:1:travel`, `leg:${routeId}:1:wait`],
  },
  modes: [{ mode: 'boat', percent: null }],
  effort: { score: 2, label: 'easy' },
  freshness: {
    fareUpdatedAt: null,
    verifiedAt: null,
    fare: 'unverified',
    verification: 'unverified',
  },
};
const bareSnapshot: PublishedRouteSnapshot = {
  ...snapshot,
  accessNotes: null,
  seasonalityNotes: null,
  parkingNotes: null,
  legs: [bareLeg],
  prices: [],
  offers: [],
  photos: [],
  summary: bareSummary,
  verifiedAt: null,
  fareUpdatedAt: null,
};

// Each answer shape: its schema, a complete answer, the same shape with every
// unknown explicit, and the only keys that may be null.
const shapes: [
  z.ZodType,
  Record<string, unknown>,
  Record<string, unknown>,
  string[],
][] = [
  [areaSchema, area, bareArea, ['barangayName']],
  [photoSchema, photo, barePhoto, ['altText']],
  [
    priceSchema,
    guide,
    barePrice,
    [
      'routeId',
      'amountMinCentavos',
      'amountMaxCentavos',
      'basis',
      'coversPeople',
      'unitLabel',
      'notes',
    ],
  ],
  [
    offerSchema,
    offer,
    bareOffer,
    [
      'description',
      'inclusions',
      'exclusions',
      'amountMinCentavos',
      'amountMaxCentavos',
      'basis',
      'coversPeople',
      'validFrom',
      'validUntil',
      'terms',
    ],
  ],
  [hoursSchema, hours, bareHours, []],
  [
    publishedLegSchema,
    drive,
    bareLeg,
    [
      'fromPoint',
      'toPoint',
      'signboard',
      'meters',
      'travelMinutes',
      'waitMinutes',
      'operatingNotes',
      'transferNotes',
    ],
  ],
  [placeCardSchema, card, bareCard, ['distanceMeters', 'heroAssetId', 'route']],
  [searchPlacesDataSchema, page, barePage, ['nextCursor']],
  [placeDataSchema, place, barePlace, ['description', 'hours']],
  [
    publishedRouteSnapshotSchema,
    snapshot,
    bareSnapshot,
    [
      'accessNotes',
      'seasonalityNotes',
      'parkingNotes',
      'verifiedAt',
      'fareUpdatedAt',
    ],
  ],
];

const center = location;
const bbox = { west: 2, south: -2, east: 2.1, north: -1.9 };
const asks = (request: unknown) => accepts(searchPlacesRequestSchema, request);
const ride = `leg:${routeId}:1`;
const fee = `price:${parkingId}`;

// Enums ----------------------------------------------------------------------

test('D08 each enum holds the values the database holds', () => {
  const kinds: PlaceKind[] = ['business', 'public_attraction'];
  const directions: RouteDirection[] = ['to_place', 'from_place'];
  const variants: RouteVariant[] = ['commute', 'own_vehicle'];
  const fees: PriceKind[] = [
    'entrance',
    'guide',
    'rental',
    'fuel',
    'toll',
    'parking',
    'other',
  ];
  expect(placeCategory.options).toStrictEqual(everyCategory);
  expect(placeKind.options).toStrictEqual(kinds);
  expect(routeDirection.options).toStrictEqual(directions);
  expect(routeVariant.options).toStrictEqual(variants);
  expect(priceKind.options).toStrictEqual(fees);
});

test('D08 a variant, a direction or an availability the server does not know is refused', () => {
  const routed = (change: object) => [
    { ...snapshot, ...change },
    { ...card, route: { ...choice, ...change } },
    { ...place, routes: [{ ...listed, ...change }] },
  ];
  const schemas = [
    publishedRouteSnapshotSchema,
    placeCardSchema,
    placeDataSchema,
  ];
  // Whether the snapshot, the card and the place each take the change.
  const taken = (change: object) =>
    routed(change).map((answer, index) => accepts(schemas[index], answer));

  expect(taken({ variant: 'commute' })).toEqual([true, true, true]);
  // The demo snapshot writes own-vehicle with a hyphen. The server never does.
  for (const variant of ['own-vehicle', 'drive', 'Commute', '', null]) {
    expect(accepts(routeVariant, variant)).toBe(false);
    expect(taken({ variant })).toEqual([false, false, false]);
  }
  expect(taken({ direction: 'from_place' })).toEqual([true, true, true]);
  for (const direction of ['round_trip', 'to-place', 'To_place', '', null]) {
    expect(accepts(routeDirection, direction)).toBe(false);
    expect(taken({ direction })).toEqual([false, false, false]);
  }
  expect(taken({ availability: 'seasonal' })).toEqual([true, true, true]);
  for (const availability of ['busy', 'Open', '', null])
    expect(taken({ availability })).toEqual([false, false, false]);
});

test('D08 a category, a kind or a mode the server does not know is refused', () => {
  for (const category of everyCategory) {
    expect(accepts(placeCardSchema, { ...card, category })).toBe(true);
    expect(accepts(placeDataSchema, { ...place, category })).toBe(true);
  }
  for (const category of ['museum', 'Beach', 'all', '', null]) {
    expect(accepts(placeCategory, category)).toBe(false);
    expect(accepts(placeCardSchema, { ...card, category })).toBe(false);
    expect(accepts(placeDataSchema, { ...place, category })).toBe(false);
  }
  expect(accepts(placeDataSchema, { ...place, kind: 'business' })).toBe(true);
  for (const kind of ['private', 'public-attraction', 'waterfall', '', null]) {
    expect(accepts(placeKind, kind)).toBe(false);
    expect(accepts(placeDataSchema, { ...place, kind })).toBe(false);
  }
  for (const kind of ['guide', 'rental', 'other'])
    expect(accepts(priceSchema, { ...entrance, kind })).toBe(true);
  for (const kind of ['tip', 'Entrance', 'environmental', '', null]) {
    expect(accepts(priceKind, kind)).toBe(false);
    expect(accepts(priceSchema, { ...entrance, kind })).toBe(false);
  }
  for (const mode of ['boat', 'habal_habal', 'other'])
    expect(accepts(publishedLegSchema, { ...drive, mode })).toBe(true);
  for (const mode of ['ferry', 'ride', 'habal-habal', 'Car', '', null])
    expect(accepts(publishedLegSchema, { ...drive, mode })).toBe(false);
});

// search_places_v1 request ---------------------------------------------------

test('D08 a search request may be empty, or name every filter and one kind of area', () => {
  expect(searchPlacesRequestSchema.parse({})).toStrictEqual({});
  const filters: SearchPlacesRequest = {
    query: 'falls',
    categories: everyCategory,
    cursor,
    limit: 50,
  };
  const fullest: SearchPlacesRequest[] = [
    { ...filters, areaCode: 'EXAMPLE-TOWN' },
    { ...filters, center, radiusMeters: 50_000 },
    { ...filters, bbox },
  ];
  for (const request of fullest)
    expect(searchPlacesRequestSchema.parse(request)).toStrictEqual(request);
});

test('D08 a search request refuses an unknown key at the top, in center and in bbox', () => {
  expect(asks({ limit: 5 })).toBe(true);
  expect(asks({ limit: 5, sort: 'cheapest' })).toBe(false);
  expect(asks({ center, radiusMeters: 500 })).toBe(true);
  expect(asks({ center: { ...center, zoom: 3 }, radiusMeters: 500 })).toBe(
    false,
  );
  expect(asks({ bbox })).toBe(true);
  expect(asks({ bbox: { ...bbox, zoom: 3 } })).toBe(false);
  for (const request of [null, [], 'falls', 5])
    expect(asks(request)).toBe(false);
});

test('D08 a search request holds each filter to the bound the server sets', () => {
  for (const limit of [1, 50]) expect(asks({ limit })).toBe(true);
  for (const limit of [0, 51, 2.5, '5']) expect(asks({ limit })).toBe(false);

  expect(emoji).toHaveLength(2);
  for (const [key, longest] of [
    ['query', 80],
    ['areaCode', 32],
    ['cursor', 1024],
  ] as const) {
    expect(asks({ [key]: 'x'.repeat(longest) })).toBe(true);
    expect(asks({ [key]: 'x'.repeat(longest + 1) })).toBe(false);
    expect(asks({ [key]: emoji.repeat(longest) })).toBe(true);
    expect(asks({ [key]: emoji.repeat(longest + 1) })).toBe(false);
    expect(asks({ [key]: 5 })).toBe(false);
  }

  for (const radiusMeters of [1, 50_000])
    expect(asks({ center, radiusMeters })).toBe(true);
  for (const radiusMeters of [0, 50_001, 2.5, '500'])
    expect(asks({ center, radiusMeters })).toBe(false);

  expect(
    asks({ center: { latitude: 90, longitude: -180 }, radiusMeters: 5 }),
  ).toBe(true);
  for (const point of [
    { latitude: 90.0001, longitude: 0 },
    { latitude: 0, longitude: -180.0001 },
    { latitude: '0', longitude: 0 },
    { latitude: 0 },
    [0, 0],
  ])
    expect(asks({ center: point, radiusMeters: 5 })).toBe(false);
});

test('D08 a search request takes 1 to 7 categories, none repeated', () => {
  expect(asks({ categories: ['cafe'] })).toBe(true);
  expect(everyCategory).toHaveLength(7);
  expect(asks({ categories: everyCategory })).toBe(true);
  expect(asks({ categories: [] })).toBe(false);
  expect(
    faults(searchPlacesRequestSchema, { categories: ['cafe', 'cafe'] }),
  ).toEqual(['categories']);
  expect(asks({ categories: [...everyCategory, 'cafe'] })).toBe(false);
  expect(asks({ categories: ['museum'] })).toBe(false);
  expect(asks({ categories: 'beach' })).toBe(false);
});

test('D08 an optional request key is left out and never sent as null', () => {
  const near = { center, radiusMeters: 500 };
  for (const request of [
    { query: null },
    { categories: null },
    { areaCode: null },
    { ...near, center: null },
    { ...near, radiusMeters: null },
    { bbox: null },
    { cursor: null },
    { limit: null },
  ])
    expect(asks(request)).toBe(false);
  expect(accepts(getPlaceRequestSchema, { placeId, partySize: null })).toBe(
    false,
  );
  for (const key of ['expectedRevisionId', 'partySize', 'unitsByCharge'])
    expect(
      accepts(getRouteSnapshotRequestSchema, { routeId, [key]: null }),
    ).toBe(false);
});

test('D08 a center and a radius come together or not at all', () => {
  expect(
    faults(searchPlacesRequestSchema, { center, radiusMeters: 500 }),
  ).toEqual([]);
  expect(faults(searchPlacesRequestSchema, { center })).toEqual(['']);
  expect(faults(searchPlacesRequestSchema, { radiusMeters: 500 })).toEqual([
    '',
  ]);
});

test('D08 a search names one kind of area at most', () => {
  const areaCode = 'EXAMPLE-TOWN';
  const near = { center, radiusMeters: 500 };
  // None means the pilot area the server is set to.
  for (const request of [{}, { areaCode }, near, { bbox }])
    expect(faults(searchPlacesRequestSchema, request)).toEqual([]);
  for (const request of [
    { areaCode, bbox },
    { areaCode, ...near },
    { ...near, bbox },
    { areaCode, ...near, bbox },
  ])
    expect(faults(searchPlacesRequestSchema, request)).toEqual(['']);
});

test('D08 a box runs west to east and south to north', () => {
  const boxed = (change: object) =>
    faults(searchPlacesRequestSchema, { bbox: { ...bbox, ...change } });
  expect(boxed({})).toEqual([]);
  expect(boxed({ east: bbox.west })).toEqual(['bbox']);
  // A box across the 180th meridian would run east to west.
  expect(boxed({ west: 179, east: -179 })).toEqual(['bbox']);
  expect(boxed({ north: bbox.south })).toEqual(['bbox']);
  expect(boxed({ south: -1.9, north: -2 })).toEqual(['bbox']);
});

test('D08 a box has four finite coordinates in range and nothing else', () => {
  // The server also refuses a box over 100 km corner to corner. That check
  // is the server's alone, so the widest box passes here.
  expect(asks({ bbox: { west: -180, south: -90, east: 180, north: 90 } })).toBe(
    true,
  );
  for (const change of [
    { west: -180.0001 },
    { east: 180.0001 },
    { south: -90.0001 },
    { north: 90.0001 },
  ])
    expect(asks({ bbox: { ...bbox, ...change } })).toBe(false);
  for (const key of ['west', 'south', 'east', 'north']) {
    expect(asks({ bbox: without(bbox, key) })).toBe(false);
    for (const value of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '2',
      null,
    ])
      expect(asks({ bbox: { ...bbox, [key]: value } })).toBe(false);
  }
  expect(asks({ bbox: [2, -2, 2.1, -1.9] })).toBe(false);
});

test('D08 search text is trimmed, and blank text is left out by the caller', () => {
  expect(
    searchPlacesRequestSchema.parse({
      query: '  falls \n',
      areaCode: '\tEXAMPLE-TOWN ',
      cursor: ` ${cursor}\r\n`,
    }),
  ).toStrictEqual({ query: 'falls', areaCode: 'EXAMPLE-TOWN', cursor });
  for (const key of ['query', 'areaCode', 'cursor']) {
    for (const blank of ['', '   ', ' \t\n\r'])
      expect(asks({ [key]: blank })).toBe(false);
    expect(asks({ [key]: 'fa\tlls' })).toBe(false);
  }
});

// get_place_v1 and get_route_snapshot_v1 requests ------------------------------

test('D08 a place request names the place and may give a party size', () => {
  const smallest: GetPlaceRequest = { placeId };
  const fullest: GetPlaceRequest = {
    placeId: lettered.toUpperCase(),
    partySize: 20,
  };
  for (const request of [smallest, fullest])
    expect(getPlaceRequestSchema.parse(request)).toStrictEqual(request);
  expect(accepts(getPlaceRequestSchema, { placeId, partySize: 1 })).toBe(true);

  for (const request of [
    {},
    { partySize: 2 },
    { placeId: 'example-place' },
    { placeId, routeId },
    { placeId, partySize: 0 },
    { placeId, partySize: 21 },
    { placeId, partySize: 1.5 },
    { placeId, partySize: '2' },
    placeId,
    [placeId],
    null,
  ])
    expect(accepts(getPlaceRequestSchema, request)).toBe(false);
});

test('D08 a snapshot request names the route and may add a revision, a party size and unit counts', () => {
  const smallest: GetRouteSnapshotRequest = { routeId };
  const fullest: GetRouteSnapshotRequest = {
    routeId,
    expectedRevisionId: revisionId,
    partySize: 20,
    unitsByCharge: { [ride]: 1, [fee]: 20 },
  };
  for (const request of [smallest, fullest])
    expect(getRouteSnapshotRequestSchema.parse(request)).toStrictEqual(request);
  expect(
    accepts(getRouteSnapshotRequestSchema, { routeId, unitsByCharge: {} }),
  ).toBe(true);

  for (const request of [
    {},
    { expectedRevisionId: revisionId },
    { routeId: 'example-route' },
    { routeId, expectedRevisionId: 'latest' },
    { routeId, placeId },
    { routeId, partySize: 0 },
    { routeId, partySize: 21 },
    { routeId, partySize: '2' },
    routeId,
    null,
  ])
    expect(accepts(getRouteSnapshotRequestSchema, request)).toBe(false);
});

test('D08 a unit count is 1 to 20, for a leg fare or a listed price', () => {
  const counts = (unitsByCharge: unknown) =>
    accepts(getRouteSnapshotRequestSchema, { routeId, unitsByCharge });
  const upper = lettered.toUpperCase();

  for (const key of [ride, `leg:${routeId}:999`, fee, `price:${lettered}`])
    expect(counts({ [key]: 1 })).toBe(true);
  for (const key of [
    'required:fuel',
    `leg:${upper}:1`,
    `price:${upper}`,
    `leg:${routeId}:0`,
    `leg:${routeId}:1000`,
    `${ride}:wait`,
    parkingId,
    'sort',
    '',
  ])
    expect(counts({ [key]: 1 })).toBe(false);

  for (const count of [1, 20]) expect(counts({ [fee]: count })).toBe(true);
  for (const count of [0, 21, 1.5, '2', true, null])
    expect(counts({ [fee]: count })).toBe(false);
  for (const units of [[], [[fee, 1]], fee, 5])
    expect(counts(units)).toBe(false);
});

test('D08 unit counts cover 60 charges at most', () => {
  const charges = (count: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `leg:${routeId}:${index + 1}`,
        1,
      ]),
    );
  expect(Object.keys(charges(61))).toHaveLength(61);
  expect(
    faults(getRouteSnapshotRequestSchema, {
      routeId,
      unitsByCharge: charges(60),
    }),
  ).toEqual([]);
  expect(
    faults(getRouteSnapshotRequestSchema, {
      routeId,
      unitsByCharge: charges(61),
    }),
  ).toEqual(['unitsByCharge']);
});

// Answers --------------------------------------------------------------------

test('D08 each answer parses to exactly what the server wrote', () => {
  for (const [schema, answer] of shapes)
    expect(schema.parse(answer)).toStrictEqual(answer);
  for (const price of [entrance, fuel, toll, parking])
    expect(priceSchema.parse(price)).toStrictEqual(price);
  expect(publishedLegSchema.parse(walk)).toStrictEqual(walk);
});

test('D08 an answer with every unknown explicit parses, and no other key may be null', () => {
  for (const [schema, answer, bare, unknowns] of shapes) {
    expect(schema.parse(bare)).toStrictEqual(bare);
    expect(
      Object.keys(bare)
        .filter((key) => bare[key] === null)
        .sort(),
    ).toEqual([...unknowns].sort());
    for (const key of Object.keys(answer))
      if (!unknowns.includes(key))
        expect(accepts(schema, { ...answer, [key]: null })).toBe(false);
  }
});

test('D08 an answer missing any of its keys is refused, a null one included', () => {
  const lacking = shapes.flatMap(([schema, answer, bare]) =>
    [answer, bare].flatMap((whole) =>
      Object.keys(whole).map((key) => ({
        schema,
        value: without(whole, key),
      })),
    ),
  );
  expect(lacking).toHaveLength(
    2 * (3 + 3 + 11 + 12 + 2 + 14 + 9 + 3 + 16 + 23),
  );
  for (const { schema, value } of lacking)
    expect(accepts(schema, value)).toBe(false);
  for (const [schema] of shapes)
    for (const value of [null, [], 'answer', 5])
      expect(accepts(schema, value)).toBe(false);
});

test('D08 a point, an end, a fare or a route choice missing a key is refused', () => {
  for (const key of ['latitude', 'longitude']) {
    const cut = without(location, key);
    for (const point of [cut, { ...location, [key]: null }]) {
      expect(accepts(placeCardSchema, { ...card, location: point })).toBe(
        false,
      );
      expect(accepts(placeDataSchema, { ...place, location: point })).toBe(
        false,
      );
      expect(
        accepts(publishedRouteSnapshotSchema, {
          ...snapshot,
          destination: { ...snapshot.destination, point },
        }),
      ).toBe(false);
      expect(accepts(publishedLegSchema, { ...drive, fromPoint: point })).toBe(
        false,
      );
      expect(accepts(publishedLegSchema, { ...drive, toPoint: point })).toBe(
        false,
      );
    }
  }

  // A saved route always knows where it starts and where it ends.
  for (const end of ['origin', 'destination'] as const)
    for (const key of ['name', 'point'])
      for (const value of [
        without(snapshot[end], key),
        { ...snapshot[end], [key]: null },
      ])
        expect(
          accepts(publishedRouteSnapshotSchema, { ...snapshot, [end]: value }),
        ).toBe(false);

  for (const key of Object.keys(drive.fare))
    expect(
      accepts(publishedLegSchema, { ...drive, fare: without(drive.fare, key) }),
    ).toBe(false);

  expect(Object.keys(choice)).toHaveLength(6);
  for (const key of Object.keys(choice))
    for (const route of [without(choice, key), { ...choice, [key]: null }])
      expect(accepts(placeCardSchema, { ...card, route })).toBe(false);
  expect(Object.keys(listed)).toHaveLength(7);
  for (const key of Object.keys(listed))
    for (const route of [without(listed, key), { ...listed, [key]: null }])
      expect(accepts(placeDataSchema, { ...place, routes: [route] })).toBe(
        false,
      );

  for (const key of ['municipalityCode', 'municipalityName', 'barangayName']) {
    expect(
      accepts(placeCardSchema, { ...card, area: without(area, key) }),
    ).toBe(false);
    expect(
      accepts(placeDataSchema, { ...place, area: without(area, key) }),
    ).toBe(false);
  }

  for (const key of ['closed', 'intervals'])
    expect(accepts(hoursSchema, week(without(allDay, key)))).toBe(false);
  for (const key of ['opens', 'closes'])
    expect(
      accepts(
        hoursSchema,
        week({ closed: false, intervals: [without(allDay.intervals[0], key)] }),
      ),
    ).toBe(false);
});

test('D08 a key the server adds later is dropped at every level', () => {
  const more = { added: true };
  const and = <T extends object>(value: T) => ({ ...value, ...more });

  expect(
    searchPlacesDataSchema.parse({
      ...and(page),
      items: [
        {
          ...and(card),
          area: and(area),
          location: and(location),
          route: { ...and(choice), summary: and(summary) },
        },
      ],
    }),
  ).toStrictEqual(page);

  expect(
    placeDataSchema.parse({
      ...and(place),
      area: and(area),
      location: and(location),
      hours: {
        ...and(hours),
        days: hours.days.map((day) => ({
          ...and(day),
          intervals: day.intervals.map(and),
        })),
      },
      photos: [and(photo)],
      prices: place.prices.map(and),
      offers: [and(offer)],
      routes: [{ ...and(listed), summary: and(summary) }],
    }),
  ).toStrictEqual(place);

  expect(
    publishedRouteSnapshotSchema.parse({
      ...and(snapshot),
      origin: { ...and(snapshot.origin), point: and(terminal) },
      destination: { ...and(snapshot.destination), point: and(location) },
      legs: [
        {
          ...and(drive),
          fromPoint: and(terminal),
          toPoint: and(lot),
          fare: and(drive.fare),
        },
        { ...and(walk), fare: and(walk.fare) },
      ],
      prices: snapshot.prices.map(and),
      offers: [and(offer)],
      photos: [and(photo)],
      summary: and(summary),
    }),
  ).toStrictEqual(snapshot);
});

// The server sends the key, null today. No build reads it before the app is
// designed to hold a contact detail.
test('D08 contact details are dropped from a place', () => {
  for (const contact of [null, { email: 'desk@example.invalid' }]) {
    const parsed = placeDataSchema.parse({ ...place, contact });
    expect(parsed).toStrictEqual(place);
    expect(parsed).not.toHaveProperty('contact');
  }
});

test('D08 a summary that contradicts itself is refused inside every answer', () => {
  const wrong = { ...summary, effort: { score: 2, label: 'tough' } };
  expect(
    faults(placeCardSchema, { ...card, route: { ...choice, summary: wrong } }),
  ).toEqual(['route.summary.effort']);
  expect(
    faults(placeDataSchema, {
      ...place,
      routes: [{ ...listed, summary: wrong }],
    }),
  ).toEqual(['routes.0.summary.effort']);
  expect(
    faults(publishedRouteSnapshotSchema, { ...snapshot, summary: wrong }),
  ).toEqual(['summary.effort']);
});

// Text, numbers, IDs and moments in an answer --------------------------------

test('D08 text in an answer is held to its column, counted as the server counts', () => {
  const bounds: [z.ZodType, object, string, number, number][] = [
    [areaSchema, area, 'municipalityCode', 1, 32],
    [areaSchema, area, 'municipalityName', 1, 160],
    [areaSchema, area, 'barangayName', 1, 160],
    [photoSchema, photo, 'altText', 1, 500],
    [priceSchema, guide, 'label', 1, 160],
    [priceSchema, guide, 'unitLabel', 1, 160],
    [priceSchema, guide, 'notes', 0, 2000],
    [offerSchema, offer, 'title', 1, 160],
    [offerSchema, offer, 'description', 0, 5000],
    [offerSchema, offer, 'inclusions', 0, 2000],
    [offerSchema, offer, 'exclusions', 0, 2000],
    [offerSchema, offer, 'terms', 0, 2000],
    [publishedLegSchema, drive, 'fromName', 1, 160],
    [publishedLegSchema, drive, 'toName', 1, 160],
    [publishedLegSchema, drive, 'signboard', 1, 160],
    [publishedLegSchema, drive, 'operatingNotes', 0, 2000],
    [publishedLegSchema, drive, 'transferNotes', 0, 2000],
    [placeCardSchema, card, 'name', 1, 160],
    [searchPlacesDataSchema, page, 'nextCursor', 1, 1024],
    [placeDataSchema, place, 'name', 1, 160],
    [placeDataSchema, place, 'description', 0, 5000],
    [placeDataSchema, place, 'sourceLabel', 1, 160],
    [publishedRouteSnapshotSchema, snapshot, 'placeName', 1, 160],
    [publishedRouteSnapshotSchema, snapshot, 'accessNotes', 0, 2000],
    [publishedRouteSnapshotSchema, snapshot, 'seasonalityNotes', 0, 2000],
    [publishedRouteSnapshotSchema, snapshot, 'parkingNotes', 0, 2000],
    [publishedRouteSnapshotSchema, snapshot, 'sourceLabel', 1, 160],
  ];
  expect(emoji).toHaveLength(2);
  for (const [schema, answer, key, shortest, longest] of bounds) {
    const holds = (value: unknown) =>
      accepts(schema, { ...answer, [key]: value });
    expect(holds('x')).toBe(true);
    expect(holds('x'.repeat(longest))).toBe(true);
    expect(holds('x'.repeat(longest + 1))).toBe(false);
    expect(holds(emoji.repeat(longest))).toBe(true);
    expect(holds(emoji.repeat(longest + 1))).toBe(false);
    expect(holds('')).toBe(shortest === 0);
    expect(holds(160)).toBe(false);
  }
});

test('D08 a name inside an answer is 1 to 160 characters', () => {
  const names: ((name: string) => boolean)[] = [
    (name) =>
      accepts(publishedRouteSnapshotSchema, {
        ...snapshot,
        origin: { ...snapshot.origin, name },
      }),
    (name) =>
      accepts(publishedRouteSnapshotSchema, {
        ...snapshot,
        destination: { ...snapshot.destination, name },
      }),
    (originName) =>
      accepts(placeCardSchema, { ...card, route: { ...choice, originName } }),
    (originName) =>
      accepts(placeDataSchema, {
        ...place,
        routes: [{ ...listed, originName }],
      }),
    (destinationName) =>
      accepts(placeDataSchema, {
        ...place,
        routes: [{ ...listed, destinationName }],
      }),
  ];
  for (const holds of names) {
    expect(holds(emoji.repeat(160))).toBe(true);
    expect(holds(emoji.repeat(161))).toBe(false);
    expect(holds('x'.repeat(161))).toBe(false);
    expect(holds('')).toBe(false);
  }
});

// What a person typed was trimmed on the way in. An answer is not typed.
test('D08 text in an answer is kept as the server sent it', () => {
  const untidy = '  Example Falls \n';
  const lines = 'First line\r\n\tSecond line\n';
  const written = { ...place, name: untidy, description: lines };
  expect(placeDataSchema.parse(written)).toStrictEqual(written);
  const saved = {
    ...snapshot,
    placeName: untidy,
    accessNotes: lines,
    legs: [{ ...drive, fromName: untidy, transferNotes: lines }, walk],
  };
  expect(publishedRouteSnapshotSchema.parse(saved)).toStrictEqual(saved);
});

test('D08 a count in an answer is whole and within its column', () => {
  const counts: [z.ZodType, object, string, number[], number[]][] = [
    [photoSchema, photo, 'displayOrder', [1, 12, 13], [0, -1, 1.5]],
    [publishedLegSchema, drive, 'sequence', [1, 20, 999], [0, -1, 1.5]],
    [publishedLegSchema, drive, 'meters', [0, 1_000_000], [-1, 1_000_001, 0.5]],
    [publishedLegSchema, drive, 'travelMinutes', [0, 1440], [-1, 1441, 0.5]],
    [publishedLegSchema, drive, 'waitMinutes', [0, 1440], [-1, 1441, 0.5]],
    [publishedLegSchema, drive, 'effort', [1, 5], [0, 6, 2.5]],
    [placeCardSchema, card, 'distanceMeters', [0, 6280, 50_000], [-10, 0.5]],
    [priceSchema, guide, 'coversPeople', [1, 20], [0, 21, 1.5]],
    [offerSchema, offer, 'coversPeople', [1, 20], [0, 21, 1.5]],
  ];
  for (const [schema, answer, key, inside, outside] of counts) {
    const holds = (value: unknown) =>
      accepts(schema, { ...answer, [key]: value });
    for (const value of inside) expect(holds(value)).toBe(true);
    for (const value of [...outside, String(inside[0]), true])
      expect(holds(value)).toBe(false);
  }
  const covering = (coversPeople: unknown) =>
    accepts(publishedLegSchema, {
      ...drive,
      fare: { ...drive.fare, coversPeople },
    });
  for (const people of [1, 20]) expect(covering(people)).toBe(true);
  for (const people of [0, 21, 1.5, '4']) expect(covering(people)).toBe(false);
});

test('D08 an amount in an answer is whole centavos from zero to two billion', () => {
  const most = 2_000_000_000;
  const amounts: ((min: unknown, max: unknown) => boolean)[] = [
    (amountMinCentavos, amountMaxCentavos) =>
      accepts(priceSchema, { ...guide, amountMinCentavos, amountMaxCentavos }),
    (amountMinCentavos, amountMaxCentavos) =>
      accepts(offerSchema, { ...offer, amountMinCentavos, amountMaxCentavos }),
    (minCentavos, maxCentavos) =>
      accepts(publishedLegSchema, {
        ...drive,
        fare: { ...drive.fare, minCentavos, maxCentavos },
      }),
  ];
  for (const holds of amounts) {
    expect(holds(0, 0)).toBe(true);
    expect(holds(0, most)).toBe(true);
    expect(holds(most, most)).toBe(true);
    expect(holds(0, most + 1)).toBe(false);
    expect(holds(-1, 3000)).toBe(false);
    expect(holds(2000.5, 3000)).toBe(false);
    expect(holds(2000, 3000.5)).toBe(false);
    expect(holds('2000', 3000)).toBe(false);
    expect(holds(2000, '3000')).toBe(false);
  }
});

test('D08 an ID in an answer is a UUID', () => {
  const ids: [z.ZodType, object, string][] = [
    [photoSchema, photo, 'assetId'],
    [priceSchema, guide, 'priceId'],
    [priceSchema, parking, 'routeId'],
    [offerSchema, offer, 'offerId'],
    [placeCardSchema, card, 'placeId'],
    [placeCardSchema, card, 'revisionId'],
    [placeCardSchema, card, 'heroAssetId'],
    [placeDataSchema, place, 'placeId'],
    [placeDataSchema, place, 'revisionId'],
    [publishedRouteSnapshotSchema, snapshot, 'placeId'],
    [publishedRouteSnapshotSchema, snapshot, 'revisionId'],
  ];
  for (const [schema, answer, key] of ids) {
    expect(accepts(schema, { ...answer, [key]: lettered })).toBe(true);
    for (const id of ['example-id', lettered.slice(1), `${lettered}\n`, '', 7])
      expect(accepts(schema, { ...answer, [key]: id })).toBe(false);
  }
  for (const id of ['example-route', lettered.slice(1), '', 7, null]) {
    expect(
      accepts(publishedRouteSnapshotSchema, { ...snapshot, routeId: id }),
    ).toBe(false);
    expect(
      accepts(placeCardSchema, { ...card, route: { ...choice, routeId: id } }),
    ).toBe(false);
    expect(
      accepts(placeDataSchema, {
        ...place,
        routes: [{ ...listed, routeId: id }],
      }),
    ).toBe(false);
  }
});

test('D08 a moment in an answer is a UTC moment as the server writes it', () => {
  const moments: [z.ZodType, object, string][] = [
    [placeDataSchema, place, 'firstPublishedAt'],
    [placeDataSchema, place, 'publishedAt'],
    [publishedRouteSnapshotSchema, snapshot, 'verifiedAt'],
    [publishedRouteSnapshotSchema, snapshot, 'fareUpdatedAt'],
    [publishedRouteSnapshotSchema, snapshot, 'syncedAt'],
  ];
  for (const [schema, answer, key] of moments) {
    expect(accepts(schema, { ...answer, [key]: at })).toBe(true);
    for (const moment of [
      '2026-12-01T12:05:06+08:00',
      '2026-12-01T04:05:06',
      '2026-12-01',
      '2026-02-30T04:05:06Z',
      '',
      1795755600000,
    ])
      expect(accepts(schema, { ...answer, [key]: moment })).toBe(false);
  }
});

test('D08 a point in an answer lies on the globe', () => {
  const points: ((point: unknown) => boolean)[] = [
    (point) => accepts(placeCardSchema, { ...card, location: point }),
    (point) => accepts(placeDataSchema, { ...place, location: point }),
    (point) =>
      accepts(publishedRouteSnapshotSchema, {
        ...snapshot,
        origin: { ...snapshot.origin, point },
      }),
    (point) => accepts(publishedLegSchema, { ...drive, fromPoint: point }),
    (point) => accepts(publishedLegSchema, { ...drive, toPoint: point }),
  ];
  for (const holds of points) {
    expect(holds({ latitude: 90, longitude: 180 })).toBe(true);
    expect(holds({ latitude: -90, longitude: -180 })).toBe(true);
    for (const point of [
      { latitude: 90.0001, longitude: 0 },
      { latitude: 0, longitude: 180.0001 },
      { latitude: '0', longitude: 0 },
      { latitude: 0, longitude: Number.NaN },
      [0, 0],
      '0,0',
    ])
      expect(holds(point)).toBe(false);
  }
});

// Money ----------------------------------------------------------------------

test('D08 a price or an offer states both ends of its amount, in order, or neither', () => {
  for (const [schema, item] of [
    [priceSchema, guide],
    [offerSchema, offer],
  ] as const) {
    expect(faults(schema, item)).toEqual([]);
    expect(faults(schema, { ...item, amountMinCentavos: null })).toEqual(['']);
    expect(faults(schema, { ...item, amountMaxCentavos: null })).toEqual(['']);
    expect(
      faults(schema, {
        ...item,
        amountMinCentavos: 3001,
        amountMaxCentavos: 3000,
      }),
    ).toEqual(['']);
    expect(
      faults(schema, {
        ...item,
        amountMinCentavos: 3000,
        amountMaxCentavos: 3000,
      }),
    ).toEqual([]);
  }
});

test('D08 a known amount names what it is charged per', () => {
  for (const [schema, item] of [
    [priceSchema, guide],
    [offerSchema, offer],
  ] as const) {
    expect(faults(schema, { ...item, basis: null })).toEqual(['']);
    // Zero is known: the server reads it as free.
    expect(
      faults(schema, {
        ...item,
        amountMinCentavos: 0,
        amountMaxCentavos: 0,
        basis: null,
      }),
    ).toEqual(['']);
    for (const basis of ['person', 'vehicle', 'group', 'item'])
      expect(faults(schema, { ...item, basis })).toEqual([]);
    expect(accepts(schema, { ...item, basis: 'seat' })).toBe(false);
    // An unknown amount may still say what it will be charged per.
    for (const basis of [null, 'person'])
      expect(
        faults(schema, {
          ...item,
          amountMinCentavos: null,
          amountMaxCentavos: null,
          basis,
        }),
      ).toEqual([]);
  }
});

test('D08 fuel, toll and parking belong to a route, and every other price to the place', () => {
  for (const kind of ['fuel', 'toll', 'parking']) {
    expect(faults(priceSchema, { ...parking, kind })).toEqual([]);
    expect(faults(priceSchema, { ...parking, kind, routeId: null })).toEqual([
      '',
    ]);
  }
  for (const kind of ['entrance', 'guide', 'rental', 'other']) {
    expect(faults(priceSchema, { ...entrance, kind })).toEqual([]);
    expect(faults(priceSchema, { ...entrance, kind, routeId })).toEqual(['']);
  }
});

test('D08 a leg fare states both ends or neither, and a known fare names its basis', () => {
  const fared = (change: object) =>
    faults(publishedLegSchema, {
      ...drive,
      fare: { ...drive.fare, ...change },
    });
  expect(fared({ minCentavos: 2000, maxCentavos: 2500 })).toEqual([]);
  expect(fared({ minCentavos: null })).toEqual(['fare']);
  expect(fared({ maxCentavos: null })).toEqual(['fare']);
  expect(fared({ minCentavos: 2500, maxCentavos: 2000 })).toEqual(['fare']);
  expect(fared({ basis: null })).toEqual(['fare']);
  expect(fared({ minCentavos: null, maxCentavos: null })).toEqual([]);
  expect(fared({ minCentavos: null, maxCentavos: null, basis: null })).toEqual(
    [],
  );
  for (const basis of ['person', 'vehicle', 'group'])
    expect(fared({ basis })).toEqual([]);
  // A leg is never charged per item.
  expect(
    accepts(publishedLegSchema, {
      ...drive,
      fare: { ...drive.fare, basis: 'item' },
    }),
  ).toBe(false);
});

// Offers and hours -----------------------------------------------------------

test('D08 an offer does not end before it starts', () => {
  const dated = (validFrom: string | null, validUntil: string | null) =>
    faults(offerSchema, { ...offer, validFrom, validUntil });
  expect(dated('2026-12-02', '2026-12-01')).toEqual(['']);
  expect(dated('2027-01-01', '2026-12-31')).toEqual(['']);
  expect(dated('2026-12-01', '2026-12-01')).toEqual([]);
  expect(dated('2026-12-31', '2027-01-01')).toEqual([]);
  expect(dated('2026-12-01', null)).toEqual([]);
  expect(dated(null, '2026-12-01')).toEqual([]);
});

test('D08 an offer date is a day on the calendar, written as the server writes it', () => {
  for (const day of ['2024-02-29', '2026-01-31', '0001-01-01', '9999-12-31']) {
    expect(
      faults(offerSchema, { ...offer, validFrom: day, validUntil: null }),
    ).toEqual([]);
    expect(
      faults(offerSchema, { ...offer, validFrom: null, validUntil: day }),
    ).toEqual([]);
  }
  for (const day of [
    '2026-02-30',
    '2026-02-29',
    '2026-11-31',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '0000-01-01',
    '2026-12-1',
    '26-12-01',
    '2026/12/01',
    '2026-12-01T00:00:00Z',
    ' 2026-12-01',
    '',
    20261201,
  ]) {
    expect(
      faults(offerSchema, { ...offer, validFrom: day, validUntil: null }),
    ).toEqual(['validFrom']);
    expect(
      faults(offerSchema, { ...offer, validFrom: null, validUntil: day }),
    ).toEqual(['validUntil']);
  }
});

test('D08 opening hours are a Manila week of seven days', () => {
  expect(faults(hoursSchema, { ...hours, days: many(6, allDay) })).toEqual([
    'days',
  ]);
  expect(faults(hoursSchema, { ...hours, days: many(8, allDay) })).toEqual([
    'days',
  ]);
  expect(faults(hoursSchema, { ...hours, days: [] })).toEqual(['days']);
  for (const timezone of ['Asia/Tokyo', 'UTC', 'asia/manila', '', null])
    expect(accepts(hoursSchema, { ...hours, timezone })).toBe(false);
  for (const day of [null, [], 'closed'])
    expect(accepts(hoursSchema, week(day))).toBe(false);
  expect(accepts(placeDataSchema, { ...place, hours: week(null) })).toBe(false);
});

test('D08 a day is closed exactly when it has no interval', () => {
  expect(faults(hoursSchema, week(shut))).toEqual([]);
  expect(faults(hoursSchema, week(allDay))).toEqual([]);
  expect(faults(hoursSchema, week({ ...allDay, closed: true }))).toEqual([
    'days.0',
  ]);
  expect(faults(hoursSchema, week({ ...shut, closed: false }))).toEqual([
    'days.0',
  ]);
  for (const closed of ['false', 0, null])
    expect(accepts(hoursSchema, week({ ...allDay, closed }))).toBe(false);
});

test('D08 an interval closes after it opens, within one day', () => {
  const open = (opens: unknown, closes: unknown) =>
    faults(
      hoursSchema,
      week({ closed: false, intervals: [{ opens, closes }] }),
    );
  expect(open(0, 1440)).toEqual([]);
  expect(open(0, 1)).toEqual([]);
  expect(open(720, 720)).toEqual(['days.0.intervals.0']);
  expect(open(721, 720)).toEqual(['days.0.intervals.0']);
  // A span past midnight is split across two days.
  expect(open(1320, 120)).toEqual(['days.0.intervals.0']);
  for (const [opens, closes] of [
    [-1, 720],
    [480, 1441],
    [480.5, 720],
    ['480', 720],
    [480, null],
  ])
    expect(open(opens, closes)).not.toEqual([]);
});

test('D08 a day has two intervals at most, and the second opens no earlier than the first closes', () => {
  const open = (...intervals: { opens: number; closes: number }[]) =>
    faults(hoursSchema, week({ closed: false, intervals }));
  const morning = { opens: 480, closes: 720 };
  expect(open(morning, { opens: 780, closes: 1020 })).toEqual([]);
  expect(open(morning, { opens: 720, closes: 1020 })).toEqual([]);
  expect(open(morning, { opens: 719, closes: 1020 })).toEqual([
    'days.0.intervals',
  ]);
  expect(open({ opens: 780, closes: 1020 }, morning)).toEqual([
    'days.0.intervals',
  ]);
  expect(open(morning, morning)).toEqual(['days.0.intervals']);
  expect(
    open(
      { opens: 0, closes: 60 },
      { opens: 120, closes: 180 },
      { opens: 240, closes: 300 },
    ),
  ).toEqual(['days.0.intervals']);
});

// Pages and lists ------------------------------------------------------------

test('D08 a page has more exactly when it carries a cursor', () => {
  expect(faults(searchPlacesDataSchema, page)).toEqual([]);
  expect(faults(searchPlacesDataSchema, { ...page, nextCursor: null })).toEqual(
    [''],
  );
  expect(faults(searchPlacesDataSchema, { ...page, hasMore: false })).toEqual([
    '',
  ]);
  expect(
    faults(searchPlacesDataSchema, {
      ...page,
      nextCursor: null,
      hasMore: false,
    }),
  ).toEqual([]);
  for (const hasMore of ['true', 1, null])
    expect(accepts(searchPlacesDataSchema, { ...page, hasMore })).toBe(false);
});

test('D08 a list holds no more than the server allows', () => {
  const lists: [z.ZodType, object, string, number, unknown][] = [
    [searchPlacesDataSchema, page, 'items', 50, card],
    [placeDataSchema, place, 'routes', 8, listed],
    [placeDataSchema, place, 'prices', 40, entrance],
    [placeDataSchema, place, 'offers', 12, offer],
    [placeDataSchema, place, 'photos', 12, photo],
    [publishedRouteSnapshotSchema, snapshot, 'prices', 40, entrance],
    [publishedRouteSnapshotSchema, snapshot, 'offers', 12, offer],
    [publishedRouteSnapshotSchema, snapshot, 'photos', 12, photo],
  ];
  for (const [schema, answer, key, most, item] of lists) {
    expect(faults(schema, { ...answer, [key]: many(most, item) })).toEqual([]);
    expect(faults(schema, { ...answer, [key]: many(most + 1, item) })).toEqual([
      key,
    ]);
    for (const list of [null, item, 'none'])
      expect(accepts(schema, { ...answer, [key]: list })).toBe(false);
  }
});

// get_route_snapshot_v1 answer -------------------------------------------------

const numbered = (...sequences: number[]) => ({
  ...snapshot,
  legs: sequences.map((sequence) => ({ ...walk, sequence })),
});
const upTo = (count: number) =>
  numbered(...Array.from({ length: count }, (_, index) => index + 1));

test('D08 a snapshot has 1 to 20 legs', () => {
  expect(faults(publishedRouteSnapshotSchema, upTo(1))).toEqual([]);
  expect(faults(publishedRouteSnapshotSchema, upTo(20))).toEqual([]);
  expect(faults(publishedRouteSnapshotSchema, upTo(21))).toEqual(['legs']);
});

// A route without legs is not directions, and a traveler must never be told
// it is saved for offline use.
test('D08 a snapshot with no legs is refused', () => {
  expect(faults(publishedRouteSnapshotSchema, upTo(0))).toEqual(['legs']);
  expect(accepts(publishedRouteSnapshotSchema, without(snapshot, 'legs'))).toBe(
    false,
  );
});

test('D08 snapshot legs are numbered 1, 2, 3 in order with no gap', () => {
  for (const sequences of [[1], [1, 2], [1, 2, 3]])
    expect(
      faults(publishedRouteSnapshotSchema, numbered(...sequences)),
    ).toEqual([]);
  for (const sequences of [[1, 3], [2], [2, 3], [2, 1], [1, 1], [1, 2, 4]])
    expect(
      faults(publishedRouteSnapshotSchema, numbered(...sequences)),
    ).toEqual(['legs']);
});

test('D08 a snapshot carries the prices of the place and of its own route only', () => {
  const priced = (routeOfSnapshot: string, routeOfPrice: string | null) =>
    faults(publishedRouteSnapshotSchema, {
      ...snapshot,
      routeId: routeOfSnapshot,
      prices: [entrance, { ...parking, routeId: routeOfPrice }],
    });
  expect(priced(routeId, routeId)).toEqual([]);
  expect(priced(routeId, otherRouteId)).toEqual(['']);
  // The server writes an ID in lower case, and an ID is the same in either.
  const upper = lettered.toUpperCase();
  expect(priced(lettered, upper)).toEqual([]);
  expect(priced(upper, lettered)).toEqual([]);
  expect(priced(upper, otherRouteId)).toEqual(['']);

  // A place lists the prices of every route to it.
  expect(
    faults(placeDataSchema, {
      ...place,
      prices: [entrance, { ...parking, routeId: otherRouteId }],
    }),
  ).toEqual([]);
});

test('D08 a snapshot of another schema or calculation version is refused', () => {
  for (const version of [2, 0, 1.5, '1', null]) {
    expect(
      accepts(publishedRouteSnapshotSchema, {
        ...snapshot,
        schemaVersion: version,
      }),
    ).toBe(false);
    expect(
      accepts(publishedRouteSnapshotSchema, {
        ...snapshot,
        calculationVersion: version,
      }),
    ).toBe(false);
  }
});
