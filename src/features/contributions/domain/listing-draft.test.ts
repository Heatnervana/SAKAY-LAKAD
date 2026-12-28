import {
  addLeg,
  addOffer,
  addPrice,
  draftLimits,
  emptyDraft,
  listingDraftSchema,
  moveLeg,
  newDraftId,
  patchLeg,
  patchOffer,
  patchPlace,
  patchPrice,
  patchRoute,
  removeLeg,
  removeOffer,
  removePrice,
} from './listing-draft';

test('a new draft is valid and blank: a commute with no legs, prices or offers', () => {
  const draft = emptyDraft('draft-test');
  expect(listingDraftSchema.parse(draft)).toEqual(draft);
  expect(draft).toEqual({
    version: 1,
    id: 'draft-test',
    place: { name: '', category: null, area: '', description: '', hours: '' },
    route: { origin: '', variant: 'commute', legs: [] },
    prices: [],
    offers: [],
  });
});

test('place and route edits change only the named fields', () => {
  const draft = patchRoute(
    patchPlace(emptyDraft('draft-test'), { name: 'Demo Bakery' }),
    { variant: 'own-vehicle' },
  );
  expect(draft.place).toEqual({
    name: 'Demo Bakery',
    category: null,
    area: '',
    description: '',
    hours: '',
  });
  expect(draft.route).toEqual({ origin: '', variant: 'own-vehicle', legs: [] });
});

test('a new leg starts blank: amounts and times unknown, effort not chosen', () => {
  const draft = addLeg(emptyDraft('draft-test'), 'ride');
  expect(draft.route.legs).toEqual([
    {
      key: 'leg-1',
      mode: 'ride',
      from: '',
      to: '',
      vehicle: '',
      signboard: '',
      fare: '',
      fareBasis: 'person',
      instruction: '',
      parking: '',
      distance: '',
      minutes: '',
      wait: '',
      effort: null,
    },
  ]);
  expect(listingDraftSchema.safeParse(draft).success).toBe(true);
});

test('legs keep their keys and text when they are edited, moved and removed', () => {
  let draft = emptyDraft('draft-test');
  draft = addLeg(draft, 'ride');
  draft = addLeg(draft, 'walk');
  draft = addLeg(draft, 'ride');
  draft = patchLeg(draft, 'leg-2', { from: 'Demo Market', distance: '350' });
  expect(draft.route.legs.map((leg) => leg.key)).toEqual([
    'leg-1',
    'leg-2',
    'leg-3',
  ]);

  draft = moveLeg(draft, 'leg-2', -1);
  expect(draft.route.legs.map((leg) => leg.key)).toEqual([
    'leg-2',
    'leg-1',
    'leg-3',
  ]);
  expect(draft.route.legs[0]).toMatchObject({
    mode: 'walk',
    from: 'Demo Market',
    distance: '350',
  });

  // Moving past either end changes nothing.
  expect(moveLeg(draft, 'leg-2', -1)).toBe(draft);
  expect(moveLeg(draft, 'leg-3', 1)).toBe(draft);
  expect(moveLeg(draft, 'leg-9', 1)).toBe(draft);

  draft = removeLeg(draft, 'leg-1');
  expect(draft.route.legs.map((leg) => leg.key)).toEqual(['leg-2', 'leg-3']);
  // A new key never collides with a leg that is still in the draft.
  expect(addLeg(draft, 'walk').route.legs.map((leg) => leg.key)).toEqual([
    'leg-2',
    'leg-3',
    'leg-4',
  ]);
});

test('switching a leg’s mode keeps what was typed for the other mode', () => {
  let draft = addLeg(emptyDraft('draft-test'), 'ride');
  draft = patchLeg(draft, 'leg-1', { vehicle: 'Jeep', fare: '20' });
  draft = patchLeg(draft, 'leg-1', { mode: 'walk' });
  draft = patchLeg(draft, 'leg-1', { mode: 'ride' });
  expect(draft.route.legs[0]).toMatchObject({ vehicle: 'Jeep', fare: '20' });
});

test('prices and offers are added, edited and removed by key', () => {
  let draft = emptyDraft('draft-test');
  draft = addPrice(draft, 'entrance', 'Entrance');
  draft = addPrice(draft, 'other', '');
  draft = patchPrice(draft, 'price-2', { label: 'Parking', amount: '0' });
  expect(draft.prices).toEqual([
    {
      key: 'price-1',
      kind: 'entrance',
      label: 'Entrance',
      amount: '',
      basis: 'person',
      optional: false,
    },
    {
      key: 'price-2',
      kind: 'other',
      label: 'Parking',
      amount: '0',
      basis: 'person',
      optional: false,
    },
  ]);
  draft = removePrice(draft, 'price-1');
  expect(draft.prices.map((price) => price.key)).toEqual(['price-2']);

  draft = addOffer(draft);
  draft = patchOffer(draft, 'offer-1', { title: 'Demo bundle' });
  expect(draft.offers).toEqual([
    { key: 'offer-1', title: 'Demo bundle', description: '' },
  ]);
  expect(removeOffer(draft, 'offer-1').offers).toEqual([]);
  expect(listingDraftSchema.safeParse(draft).success).toBe(true);
});

test('lists stop at their limits without dropping what is already there', () => {
  let draft = emptyDraft('draft-test');
  for (let count = 0; count < draftLimits.legs; count += 1)
    draft = addLeg(draft, 'walk');
  for (let count = 0; count < draftLimits.prices; count += 1)
    draft = addPrice(draft, 'other', '');
  for (let count = 0; count < draftLimits.offers; count += 1)
    draft = addOffer(draft);
  expect(listingDraftSchema.safeParse(draft).success).toBe(true);
  expect(addLeg(draft, 'walk')).toBe(draft);
  expect(addPrice(draft, 'other', '')).toBe(draft);
  expect(addOffer(draft)).toBe(draft);
  expect(draft.route.legs).toHaveLength(12);
  expect(draft.prices).toHaveLength(40);
  expect(draft.offers).toHaveLength(12);
});

test('the stored shape rejects unknown fields, oversized text, extra items and repeated keys', () => {
  const draft = addLeg(emptyDraft('draft-test'), 'walk');
  const invalid = [
    { ...draft, version: 2 },
    { ...draft, id: 'Not A Key' },
    { ...draft, extra: true },
    { ...draft, place: { ...draft.place, name: 'x'.repeat(161) } },
    { ...draft, place: { ...draft.place, description: 'x'.repeat(5001) } },
    { ...draft, place: { ...draft.place, category: 'museum' } },
    {
      ...draft,
      route: {
        ...draft.route,
        legs: [draft.route.legs[0], draft.route.legs[0]],
      },
    },
    {
      ...draft,
      route: {
        ...draft.route,
        legs: [{ ...draft.route.legs[0], effort: 6 }],
      },
    },
    {
      ...draft,
      route: {
        ...draft.route,
        legs: Array.from({ length: 13 }, (_, index) => ({
          ...draft.route.legs[0],
          key: `leg-${index + 1}`,
        })),
      },
    },
  ];
  for (const candidate of invalid)
    expect(listingDraftSchema.safeParse(candidate).success).toBe(false);
  expect(
    listingDraftSchema.safeParse({
      ...draft,
      place: { ...draft.place, description: 'x'.repeat(5000) },
    }).success,
  ).toBe(true);
});

test('a new draft ID is a valid draft key and differs by time and by chance', () => {
  for (const random of [0, 0.5, 1 - Number.EPSILON]) {
    const id = newDraftId(Date.UTC(2026, 10, 27), random);
    expect(listingDraftSchema.safeParse(emptyDraft(id)).success).toBe(true);
  }
  expect(newDraftId(1, 0.25)).not.toBe(newDraftId(1, 0.75));
  expect(newDraftId(1, 0.5)).not.toBe(newDraftId(2, 0.5));
  expect(newDraftId(1, 0)).toBe('draft-1-00000000');
  expect(newDraftId()).toMatch(/^draft-[a-z0-9]+-[a-z0-9]{8}$/);
});
