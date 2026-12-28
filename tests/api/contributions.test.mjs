// I04 over HTTP: a member fills in, saves and submits the listing of a new
// place with a real Auth session. Needs the local backend: npm run db:start.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, test } from 'node:test';

import { command, confirmedMember, rpc } from './local-backend.mjs';

const stall = { latitude: 14.1023, longitude: 121.0456 };
const terminal = { latitude: 14.0987, longitude: 121.0411 };

// A complete synthetic listing: one commute of two legs, a fee and an offer.
const listing = () => ({
  place: {
    name: 'Demo Lugawan',
    category: 'restaurant',
    kind: 'business',
    description: 'A synthetic rice porridge stall used only by the API checks.',
    area: {
      provinceCode: 'DEMO-PROV',
      provinceName: 'Demo Province',
      municipalityCode: 'DEMO-TOWN',
      municipalityName: 'Demo Town',
      barangayCode: null,
      barangayName: null,
    },
    location: stall,
    hours: null,
    contact: null,
    sourceLabel: 'Owner',
  },
  routes: [
    {
      routeId: randomUUID(),
      direction: 'to_place',
      variant: 'commute',
      origin: { name: 'Demo Terminal', point: terminal },
      destination: { name: 'Demo Lugawan', point: stall },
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
          fromName: 'Demo Terminal',
          toName: 'Demo Plaza',
          fromPoint: terminal,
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
          transferNotes: 'Get off at the plaza.',
        },
        {
          mode: 'walk',
          fromName: 'Demo Plaza',
          toName: 'Demo Lugawan',
          fromPoint: null,
          toPoint: stall,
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
      priceId: randomUUID(),
      routeId: null,
      kind: 'other',
      label: 'Lugaw bowl',
      amountMinCentavos: 3500,
      amountMaxCentavos: 6000,
      basis: 'person',
      coversPeople: null,
      optional: false,
      unitLabel: null,
      notes: null,
    },
  ],
  offers: [
    {
      offerId: randomUUID(),
      title: 'Demo agahan set',
      description: null,
      inclusions: 'Lugaw, egg and tokwa.',
      exclusions: null,
      amountMinCentavos: 8000,
      amountMaxCentavos: 8000,
      basis: 'person',
      coversPeople: null,
      validFrom: null,
      validUntil: null,
      terms: null,
    },
  ],
  photos: [],
});

const newPlace = async (member) =>
  (
    await rpc(
      'create_place_v1',
      command({ claimKind: 'owner', evidence: 'I run this synthetic stall.' }),
      member.token,
    )
  ).body.data;

const read = (revisionId, member) =>
  rpc('get_draft_v1', { revisionId }, member.token);

const save = (revisionId, expectedEditVersion, content, member) =>
  rpc(
    'save_draft_v1',
    command({ revisionId, expectedEditVersion, content }),
    member.token,
  );

let owner;
let place;
let sent;
before(async () => {
  owner = await confirmedMember();
  place = await newPlace(owner);
  sent = listing();
});

test('a visitor cannot call a draft operation', async () => {
  for (const name of [
    'get_draft_v1',
    'open_draft_v1',
    'save_draft_v1',
    'discard_draft_v1',
    'submit_revision_v1',
  ]) {
    const answer = await rpc(name, { revisionId: place.revisionId });
    assert.equal(answer.status, 401, name);
    assert.equal(answer.body.code, '42501', name);
  }
});

test('a new place starts with an empty draft', async () => {
  const { data } = (await read(place.revisionId, owner)).body;
  assert.deepEqual(
    { ...data, content: null },
    {
      placeId: place.placeId,
      revisionId: place.revisionId,
      status: 'draft',
      editVersion: 1,
      baseRevisionId: null,
      publishedRevisionId: null,
      ownerFeedback: null,
      submittedAt: null,
      reviewedAt: null,
      content: null,
    },
  );
  assert.equal(data.content.place.name, null);
  assert.deepEqual(
    [
      data.content.routes,
      data.content.prices,
      data.content.offers,
      data.content.photos,
    ],
    [[], [], [], []],
  );
});

test('a save names the field it refuses and changes nothing', async () => {
  const wrong = listing();
  wrong.routes[0].legs[0].fare.maxCentavos = 1499;
  const answer = await save(place.revisionId, 1, wrong, owner);
  assert.deepEqual(answer.body.error.fieldErrors, {
    'content.routes.0.legs.0.fare.maxCentavos': 'range',
  });
  assert.equal(answer.body.error.code, 'VALIDATION_FAILED');
  const { data } = (await read(place.revisionId, owner)).body;
  assert.equal(data.editVersion, 1);
  assert.deepEqual(data.content.routes, []);
});

test('a saved listing reads back as it was sent', async () => {
  const saved = await save(place.revisionId, 1, sent, owner);
  assert.deepEqual(saved.body.data, {
    placeId: place.placeId,
    revisionId: place.revisionId,
    editVersion: 2,
  });
  const { data } = (await read(place.revisionId, owner)).body;
  assert.equal(data.editVersion, 2);
  assert.deepEqual(data.content, sent);
});

test('a save from an older version is refused', async () => {
  const answer = await save(place.revisionId, 1, listing(), owner);
  assert.equal(answer.body.error.code, 'CONFLICT');
  assert.deepEqual(answer.body.error.fieldErrors, {
    expectedEditVersion: 'stale',
  });
});

test('a listing over the size limit is refused whole', async () => {
  const heavy = listing();
  heavy.place.description = 'd'.repeat(530_000);
  const answer = await save(place.revisionId, 2, heavy, owner);
  assert.equal(answer.body.error.code, 'TOO_LARGE');
});

test('another member cannot find the draft', async () => {
  const other = await confirmedMember();
  const target = { revisionId: place.revisionId, expectedEditVersion: 2 };
  const answers = [
    await read(place.revisionId, other),
    await save(place.revisionId, 2, listing(), other),
    await rpc('discard_draft_v1', command(target), other.token),
    await rpc('submit_revision_v1', command(target), other.token),
    await rpc(
      'open_draft_v1',
      command({
        placeId: place.placeId,
        sourceRevisionId: null,
        expectedPublishedRevisionId: null,
      }),
      other.token,
    ),
  ];
  assert.deepEqual(
    answers.map((answer) => answer.body.error.code),
    Array(5).fill('NOT_FOUND'),
  );
  assert.equal((await read(place.revisionId, owner)).body.data.editVersion, 2);
});

test('an empty draft is not submitted, and the answer lists what it needs', async () => {
  const second = await newPlace(owner);
  const answer = await rpc(
    'submit_revision_v1',
    command({ revisionId: second.revisionId, expectedEditVersion: 1 }),
    owner.token,
  );
  assert.equal(answer.body.error.code, 'VALIDATION_FAILED');
  assert.deepEqual(answer.body.error.fieldErrors, {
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

test('a discarded draft makes room for a new one', async () => {
  const third = await newPlace(owner);
  const discarded = await rpc(
    'discard_draft_v1',
    command({ revisionId: third.revisionId, expectedEditVersion: 1 }),
    owner.token,
  );
  assert.deepEqual(discarded.body.data, {
    placeId: third.placeId,
    revisionId: third.revisionId,
    status: 'discarded',
  });
  assert.equal(
    (await read(third.revisionId, owner)).body.error.code,
    'NOT_FOUND',
  );
  const opened = await rpc(
    'open_draft_v1',
    command({
      placeId: third.placeId,
      sourceRevisionId: null,
      expectedPublishedRevisionId: null,
    }),
    owner.token,
  );
  assert.notEqual(opened.body.data.revisionId, third.revisionId);
  assert.deepEqual(
    { ...opened.body.data, revisionId: null },
    {
      placeId: third.placeId,
      revisionId: null,
      baseRevisionId: null,
      editVersion: 1,
    },
  );
});

test('a complete listing is submitted once and then frozen', async () => {
  const body = command({
    revisionId: place.revisionId,
    expectedEditVersion: 2,
  });
  const first = await rpc('submit_revision_v1', body, owner.token);
  const second = await rpc('submit_revision_v1', body, owner.token);
  assert.equal(first.body.data.status, 'submitted');
  assert.match(
    first.body.data.submittedAt,
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/,
  );
  assert.equal(first.body.meta.replayed, false);
  assert.equal(second.body.meta.replayed, true);
  assert.deepEqual(second.body.data, first.body.data);

  const { data } = (await read(place.revisionId, owner)).body;
  assert.equal(data.status, 'submitted');
  assert.equal(data.submittedAt, first.body.data.submittedAt);
  assert.deepEqual(data.content, sent);

  const late = await save(place.revisionId, 2, listing(), owner);
  assert.deepEqual(late.body.error.fieldErrors, { revisionId: 'not_draft' });
  const places = await rpc('list_my_places_v1', {}, owner.token);
  const mine = places.body.data.items.find(
    (item) => item.placeId === place.placeId,
  );
  assert.equal(mine.openRevision.status, 'submitted');
});
