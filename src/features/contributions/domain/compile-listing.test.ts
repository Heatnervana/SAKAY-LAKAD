import { summarizeRoute } from '@/features/routes/domain/route-summary';
import { routeSnapshotSchema } from '@contracts/route-snapshot';

import { compileListing, finishedSteps } from './compile-listing';
import {
  addLeg,
  addOffer,
  addPrice,
  draftLimits,
  emptyDraft,
  patchLeg,
  patchOffer,
  patchPlace,
  patchPrice,
  patchRoute,
  type ListingDraft,
} from './listing-draft';

function completeDraft(): ListingDraft {
  let draft = emptyDraft('draft-test');
  draft = patchPlace(draft, {
    name: '  Demo Bakery ',
    category: 'cafe',
    area: 'Barangay Demo Uno, Demo Town',
    description: 'A fictional bakery beside the market.',
    hours: 'Daily, 6:00 AM to 6:00 PM',
  });
  draft = patchRoute(draft, { origin: ' Demo Terminal ' });
  draft = addLeg(draft, 'ride');
  draft = patchLeg(draft, 'leg-1', {
    vehicle: 'Jeep',
    signboard: 'DEMO PLAZA',
    from: 'Demo Terminal · Bay 2',
    to: 'Demo Market entrance',
    fare: '20',
    minutes: '15',
    wait: '4',
    effort: 1,
  });
  draft = addLeg(draft, 'walk');
  draft = patchLeg(draft, 'leg-2', {
    from: 'Demo Market entrance',
    to: 'Demo Bakery door',
    distance: '350',
    minutes: '6',
    effort: 2,
  });
  draft = addPrice(draft, 'entrance', 'Entrance');
  draft = patchPrice(draft, 'price-1', { amount: '0' });
  draft = addPrice(draft, 'other', 'Baking class');
  draft = patchPrice(draft, 'price-2', {
    amount: '250.50',
    basis: 'group',
    optional: true,
  });
  draft = addOffer(draft);
  draft = patchOffer(draft, 'offer-1', {
    title: 'Merienda set',
    description: ' Coffee and bread for two. ',
  });
  return draft;
}

const codes = (draft: ListingDraft) =>
  compileListing(draft).problems.map(
    ({ step, field, number, code }) =>
      `${step} ${field}${number ? ` #${number}` : ''} ${code}`,
  );

test('a complete draft compiles into the traveler format with trimmed text and integer centavos', () => {
  const { problems, listing } = compileListing(completeDraft());
  expect(problems).toEqual([]);
  expect(listing?.place).toEqual({
    id: 'draft-test',
    name: 'Demo Bakery',
    category: 'cafe',
    area: 'Barangay Demo Uno, Demo Town',
    description: 'A fictional bakery beside the market.',
    hours: 'Daily, 6:00 AM to 6:00 PM',
    prices: [
      {
        kind: 'entrance',
        label: 'Entrance',
        centavos: 0,
        basis: 'person',
        optional: false,
      },
      {
        kind: 'other',
        label: 'Baking class',
        centavos: 25050,
        basis: 'group',
        optional: true,
      },
    ],
    offers: [
      { title: 'Merienda set', description: 'Coffee and bread for two.' },
    ],
  });
  expect(listing?.routes).toEqual([
    {
      version: 1,
      id: 'draft-test-commute',
      placeId: 'draft-test',
      destination: 'Demo Bakery',
      origin: 'Demo Terminal',
      variant: 'commute',
      source: 'demo',
      lastChecked: null,
      entranceCentavos: 0,
      legs: [
        {
          mode: 'ride',
          vehicle: 'Jeep',
          signboard: 'DEMO PLAZA',
          boardAt: 'Demo Terminal · Bay 2',
          dropAt: 'Demo Market entrance',
          fare: { centavos: 2000, basis: 'person' },
          minutes: 15,
          waitMinutes: 4,
          effort: 1,
        },
        {
          mode: 'walk',
          boardAt: 'Demo Market entrance',
          dropAt: 'Demo Bakery door',
          distanceMeters: 350,
          minutes: 6,
          waitMinutes: 0,
          effort: 2,
        },
      ],
    },
  ]);
  const route = listing!.routes[0];
  expect(routeSnapshotSchema.parse(route)).toEqual(route);
  expect(summarizeRoute(route)).toMatchObject({
    transportCentavos: 2000,
    minutes: 25,
    effort: 2,
  });
});

test('blank amounts, times and hours stay unknown and never become zero', () => {
  let draft = completeDraft();
  draft = patchPlace(draft, { hours: '  ' });
  draft = patchLeg(draft, 'leg-1', { fare: '', minutes: ' ', wait: '' });
  draft = patchPrice(draft, 'price-1', { kind: 'other', label: 'Locker' });
  draft = patchPrice(draft, 'price-2', { amount: '' });
  const { problems, listing } = compileListing(draft);
  expect(problems).toEqual([]);
  expect(listing?.place.hours).toBeNull();
  expect(listing?.place.prices.map((price) => price.centavos)).toEqual([
    0,
    null,
  ]);
  const route = listing!.routes[0];
  // No price is marked as the entrance fee, so the fee is unknown, not free.
  expect(route.entranceCentavos).toBeNull();
  expect(route.legs[0]).toMatchObject({
    fare: { centavos: null, basis: 'person' },
    minutes: null,
    waitMinutes: null,
  });
  expect(summarizeRoute(route)).toMatchObject({
    transportCentavos: null,
    knownTransportCentavos: 0,
    minutes: null,
  });
});

test('a blank draft lists every missing essential in step order and has no preview', () => {
  const { problems, listing } = compileListing(emptyDraft('draft-test'));
  expect(listing).toBeNull();
  expect(problems).toEqual([
    { step: 'place', field: 'place.name', code: 'required' },
    { step: 'place', field: 'place.category', code: 'required' },
    { step: 'place', field: 'place.area', code: 'required' },
    { step: 'place', field: 'place.description', code: 'required' },
    { step: 'directions', field: 'route.origin', code: 'required' },
    { step: 'legs', field: 'route.legs', code: 'no-legs' },
  ]);
});

test('each kind of leg names its own missing essentials in form order', () => {
  let draft = patchRoute(completeDraft(), { variant: 'own-vehicle' });
  draft = { ...draft, route: { ...draft.route, legs: [] } };
  draft = addLeg(addLeg(addLeg(draft, 'ride'), 'drive'), 'walk');
  expect(codes(draft)).toEqual([
    'legs leg.leg-1.vehicle #1 required',
    'legs leg.leg-1.signboard #1 required',
    'legs leg.leg-1.from #1 required',
    'legs leg.leg-1.to #1 required',
    'legs leg.leg-1.effort #1 required',
    'legs leg.leg-2.from #2 required',
    'legs leg.leg-2.to #2 required',
    'legs leg.leg-2.instruction #2 required',
    'legs leg.leg-2.effort #2 required',
    'legs leg.leg-3.from #3 required',
    'legs leg.leg-3.to #3 required',
    'legs leg.leg-3.distance #3 required',
    'legs leg.leg-3.effort #3 required',
  ]);
  expect(compileListing(draft).listing).toBeNull();
});

test('a mistyped number is reported on its own field', () => {
  let draft = completeDraft();
  draft = patchLeg(draft, 'leg-1', {
    fare: '12.345',
    minutes: '1.5',
    wait: '2000',
  });
  draft = patchLeg(draft, 'leg-2', { distance: '0', minutes: '1441' });
  draft = patchPrice(draft, 'price-1', { amount: 'free' });
  draft = patchPrice(draft, 'price-2', { amount: '100000.01' });
  expect(codes(draft)).toEqual([
    'legs leg.leg-1.fare #1 money-precision',
    'legs leg.leg-1.minutes #1 number-format',
    'legs leg.leg-1.wait #1 minutes-range',
    'legs leg.leg-2.distance #2 meters-range',
    'legs leg.leg-2.minutes #2 minutes-range',
    'prices price.price-1.amount #1 money-format',
    'prices price.price-2.amount #2 money-range',
  ]);
  draft = patchLeg(draft, 'leg-2', { distance: '50001' });
  expect(codes(draft)).toContain('legs leg.leg-2.distance #2 meters-range');
  draft = patchLeg(draft, 'leg-2', { distance: '12.5' });
  expect(codes(draft)).toContain('legs leg.leg-2.distance #2 number-format');
});

test('a commute cannot include a drive leg and an own-vehicle route needs one', () => {
  let draft = addLeg(completeDraft(), 'drive');
  draft = patchLeg(draft, 'leg-3', {
    from: 'Demo Terminal exit',
    to: 'Demo Bakery parking',
    instruction: 'Follow the coast road.',
    minutes: '8',
    effort: 1,
  });
  expect(codes(draft)).toEqual(['legs leg.leg-3.mode #3 drive-in-commute']);

  draft = patchRoute(draft, { variant: 'own-vehicle' });
  const { problems, listing } = compileListing(draft);
  expect(problems).toEqual([]);
  const route = listing!.routes[0];
  expect(route.id).toBe('draft-test-own-vehicle');
  // A blank parking fee is unknown. A drive or walk has no wait to document.
  expect(route.legs[2]).toEqual({
    mode: 'drive',
    boardAt: 'Demo Terminal exit',
    dropAt: 'Demo Bakery parking',
    instruction: 'Follow the coast road.',
    parkingCentavos: null,
    minutes: 8,
    waitMinutes: 0,
    effort: 1,
  });
  expect(
    compileListing(patchLeg(draft, 'leg-3', { parking: '0' })).listing
      ?.routes[0].legs[2],
  ).toMatchObject({ parkingCentavos: 0 });

  expect(
    codes(patchRoute(completeDraft(), { variant: 'own-vehicle' })),
  ).toEqual(['legs route.legs needs-drive']);
});

test('prices and offers need a name, and names cannot repeat', () => {
  let draft = completeDraft();
  draft = addPrice(draft, 'entrance', 'Entrance fee');
  draft = addPrice(draft, 'guide', ' baking CLASS ');
  draft = addPrice(draft, 'rental', '   ');
  draft = addOffer(draft);
  draft = addOffer(draft);
  draft = patchOffer(draft, 'offer-3', {
    title: 'merienda set',
    description: 'Second',
  });
  expect(codes(draft)).toEqual([
    'prices price.price-3.kind #3 second-entrance',
    'prices price.price-4.label #4 duplicate',
    'prices price.price-5.label #5 required',
    'prices offer.offer-2.title #2 required',
    'prices offer.offer-2.description #2 required',
    'prices offer.offer-3.title #3 duplicate',
  ]);
});

test('a draft at every limit still compiles to a valid snapshot', () => {
  const long = 'x'.repeat(draftLimits.label);
  let draft = patchPlace(completeDraft(), {
    name: long,
    area: long,
    description: 'y'.repeat(draftLimits.description),
    hours: long,
  });
  draft = { ...draft, route: { ...draft.route, origin: long, legs: [] } };
  for (let count = 1; count <= draftLimits.legs; count += 1) {
    draft = addLeg(draft, 'ride');
    draft = patchLeg(draft, `leg-${count}`, {
      vehicle: long,
      signboard: long,
      from: long,
      to: long,
      fare: '100000',
      fareBasis: 'vehicle',
      minutes: '1440',
      wait: '1440',
      effort: 5,
    });
  }
  const { problems, listing } = compileListing(draft);
  expect(problems).toEqual([]);
  expect(listing?.routes[0].legs).toHaveLength(12);
  expect(routeSnapshotSchema.safeParse(listing?.routes[0]).success).toBe(true);
});

test('a saved draft counts the steps it has filled in with nothing missing as finished', () => {
  expect(finishedSteps(emptyDraft('draft-test'))).toEqual([]);
  expect(finishedSteps(completeDraft())).toEqual([
    'place',
    'directions',
    'legs',
    'prices',
  ]);

  // Started but missing something: not finished, so its blanks stay quiet.
  const named = patchPlace(emptyDraft('draft-test'), { name: 'Demo Bakery' });
  expect(finishedSteps(named)).toEqual([]);

  // Nothing missing but never touched: prices and offers are optional, and an
  // empty step is not a finished one.
  const placeOnly = patchPlace(emptyDraft('draft-test'), completeDraft().place);
  expect(finishedSteps(placeOnly)).toEqual(['place']);

  // Choosing own vehicle is a start on the directions, not a finish.
  const driving = patchRoute(emptyDraft('draft-test'), {
    variant: 'own-vehicle',
  });
  expect(finishedSteps(driving)).toEqual([]);
});
