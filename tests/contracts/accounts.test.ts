import type { z } from 'zod';

import {
  claimKind,
  claimStatus,
  createClaimDataSchema,
  createClaimRequestSchema,
  createPlaceDataSchema,
  createPlaceRequestSchema,
  getMyProfileRequestSchema,
  listMyPlacesDataSchema,
  listMyPlacesRequestSchema,
  listMyRequestsDataSchema,
  listMyRequestsRequestSchema,
  myPlaceSchema,
  myProfileDataSchema,
  myRequestSchema,
  placeAccess,
  placeStatus,
  profileLocale,
  updateProfileDataSchema,
  updateProfileRequestSchema,
  withdrawClaimDataSchema,
  withdrawClaimRequestSchema,
  type ClaimKind,
  type ClaimStatus,
  type CreateClaimData,
  type CreateClaimRequest,
  type CreatePlaceData,
  type CreatePlaceRequest,
  type GetMyProfileRequest,
  type ListMyPlacesData,
  type ListMyPlacesRequest,
  type ListMyRequestsData,
  type ListMyRequestsRequest,
  type MyPlace,
  type MyProfileData,
  type MyRequest,
  type PlaceAccess,
  type PlaceStatus,
  type ProfileLocale,
  type UpdateProfileData,
  type UpdateProfileRequest,
  type WithdrawClaimData,
  type WithdrawClaimRequest,
} from '@contracts/accounts';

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

const sendKey = '11111111-1111-4111-8111-111111111111';
const placeId = '22222222-2222-4222-8222-222222222222';
const revisionId = '33333333-3333-4333-8333-333333333333';
const draftId = '44444444-4444-4444-8444-444444444444';
const rejectedId = '55555555-5555-4555-8555-555555555555';
const claimId = '66666666-6666-4666-8666-666666666666';
// Hex digits past 9, which tell lower case from upper.
const lettered = 'abcdef01-2345-6789-abcd-ef0123456789';
// One character to the server, two UTF-16 units to JavaScript.
const emoji = '\u{1F600}';
// A moment as the server writes it, with six decimals.
const at = '2026-12-01T04:05:06.123456Z';
const later = '2026-12-03T09:00:00.000000Z';
const cursor = 'eyJ2IjoxfQ';

// Everything below is invented: no member, place or evidence is real.
const evidence = 'Example evidence, first line.\nSecond line.';
const command = {
  idempotencyKey: sendKey,
  issuedAt: '2026-12-22T06:30:00.000Z',
};

const firstSave: UpdateProfileRequest = {
  ...command,
  displayName: null,
  locale: 'en',
};
const rename: UpdateProfileRequest = {
  ...command,
  displayName: 'Example Member',
  locale: 'fil',
  expectedUpdatedAt: at,
};
const newPlace: CreatePlaceRequest = {
  ...command,
  claimKind: 'owner',
  evidence,
};
const claim: CreateClaimRequest = {
  ...command,
  placeId,
  requestedKind: 'tourism_desk',
  evidence,
};
const withdrawal: WithdrawClaimRequest = {
  ...command,
  claimId,
  expectedStatus: 'pending',
};
const firstPlaces: ListMyPlacesRequest = {};
const nextPlaces: ListMyPlacesRequest = { cursor, limit: 50 };
const firstRequests: ListMyRequestsRequest = { kind: 'claim' };
const nextRequests: ListMyRequestsRequest = {
  kind: 'claim',
  cursor,
  limit: 50,
};

// Each request at its smallest and at its fullest, then the keys it must have.
const requests: [
  z.ZodType,
  Record<string, unknown>,
  Record<string, unknown>,
  string[],
][] = [
  [getMyProfileRequestSchema, {}, {}, []],
  [
    updateProfileRequestSchema,
    firstSave,
    rename,
    ['idempotencyKey', 'issuedAt', 'displayName', 'locale'],
  ],
  [
    createPlaceRequestSchema,
    newPlace,
    { ...newPlace, claimKind: 'tourism_desk' },
    ['idempotencyKey', 'issuedAt', 'claimKind', 'evidence'],
  ],
  [listMyPlacesRequestSchema, firstPlaces, nextPlaces, []],
  [
    createClaimRequestSchema,
    claim,
    { ...claim, requestedKind: 'owner' },
    ['idempotencyKey', 'issuedAt', 'placeId', 'requestedKind', 'evidence'],
  ],
  [
    withdrawClaimRequestSchema,
    withdrawal,
    withdrawal,
    ['idempotencyKey', 'issuedAt', 'claimId', 'expectedStatus'],
  ],
  [listMyRequestsRequestSchema, firstRequests, nextRequests, ['kind']],
];

// The four that write, each with a request the server would take.
const commands: [z.ZodType, Record<string, unknown>][] = [
  [updateProfileRequestSchema, firstSave],
  [createPlaceRequestSchema, newPlace],
  [createClaimRequestSchema, claim],
  [withdrawClaimRequestSchema, withdrawal],
];

// The two that take evidence, and the two that list.
const proofs: [z.ZodType, Record<string, unknown>][] = [
  [createPlaceRequestSchema, newPlace],
  [createClaimRequestSchema, claim],
];
const lists: [z.ZodType, Record<string, unknown>][] = [
  [listMyPlacesRequestSchema, firstPlaces],
  [listMyRequestsRequestSchema, firstRequests],
];

const profile: MyProfileData = {
  displayName: 'Example Member',
  locale: 'fil',
  updatedAt: at,
  capabilities: { contribute: true, moderate: false, admin: false },
};
// A member who has saved no profile yet.
const noProfile: MyProfileData = {
  displayName: null,
  locale: 'en',
  updatedAt: null,
  capabilities: { contribute: false, moderate: false, admin: false },
};
const saved: UpdateProfileData = {
  displayName: 'Example Member',
  locale: 'fil',
  updatedAt: later,
};
const created: CreatePlaceData = {
  placeId,
  revisionId: draftId,
  claimId,
  editVersion: 1,
};

const openRevision: NonNullable<MyPlace['openRevision']> = {
  revisionId: draftId,
  status: 'submitted',
  editVersion: 3,
  submittedAt: later,
};
const rejection: NonNullable<MyPlace['lastRejection']> = {
  revisionId: rejectedId,
  ownerFeedback: 'Example feedback: add the entrance fee.',
  reviewedAt: at,
};
const ownClaim: NonNullable<MyPlace['claim']> = {
  claimId,
  requestedKind: 'owner',
  status: 'approved',
  ownerFeedback: 'Example feedback: approved.',
};
const listedPlace: MyPlace = {
  placeId,
  status: 'listed',
  name: 'Example Falls',
  access: 'owner',
  publishedRevisionId: revisionId,
  createdAt: at,
  openRevision,
  lastRejection: rejection,
  claim: ownClaim,
};
// A place its creator has just made: nothing published, a first draft and a
// claim that awaits review.
const draftedPlace: MyPlace = {
  placeId: lettered,
  status: 'unpublished',
  name: null,
  access: 'intake',
  publishedRevisionId: null,
  createdAt: later,
  openRevision: {
    revisionId: draftId,
    status: 'draft',
    editVersion: 1,
    submittedAt: null,
  },
  lastRejection: null,
  claim: {
    claimId,
    requestedKind: 'tourism_desk',
    status: 'pending',
    ownerFeedback: null,
  },
};
const barePlace: MyPlace = { ...draftedPlace, openRevision: null, claim: null };
const withdrawnPlace: MyPlace = { ...listedPlace, status: 'withdrawn' };
const placesPage: ListMyPlacesData = {
  items: [draftedPlace, listedPlace],
  nextCursor: cursor,
  hasMore: true,
};
const noPlaces: ListMyPlacesData = {
  items: [],
  nextCursor: null,
  hasMore: false,
};

const claimed: CreateClaimData = { claimId, status: 'pending' };
const withdrawn: WithdrawClaimData = { claimId, status: 'withdrawn' };
const reviewed: MyRequest = {
  claimId,
  placeId,
  placeName: 'Example Falls',
  requestedKind: 'tourism_desk',
  status: 'rejected',
  ownerFeedback: 'Example feedback: name the office you work for.',
  createdAt: at,
  reviewedAt: later,
};
const pending: MyRequest = {
  claimId: lettered,
  placeId,
  placeName: null,
  requestedKind: 'owner',
  status: 'pending',
  ownerFeedback: null,
  createdAt: later,
  reviewedAt: null,
};
const requestsPage: ListMyRequestsData = {
  items: [pending, reviewed],
  nextCursor: cursor,
  hasMore: true,
};
const noRequests: ListMyRequestsData = {
  items: [],
  nextCursor: null,
  hasMore: false,
};

// Each answer as the server writes it in full, then with every unknown as an
// explicit null, then the keys that may be null.
const shapes: [
  z.ZodType,
  Record<string, unknown>,
  Record<string, unknown>,
  string[],
][] = [
  [myProfileDataSchema, profile, noProfile, ['displayName', 'updatedAt']],
  [
    updateProfileDataSchema,
    saved,
    { ...saved, displayName: null },
    ['displayName'],
  ],
  [createPlaceDataSchema, created, created, []],
  [
    myPlaceSchema,
    listedPlace,
    barePlace,
    ['name', 'publishedRevisionId', 'openRevision', 'lastRejection', 'claim'],
  ],
  [listMyPlacesDataSchema, placesPage, noPlaces, ['nextCursor']],
  [createClaimDataSchema, claimed, claimed, []],
  [withdrawClaimDataSchema, withdrawn, withdrawn, []],
  [
    myRequestSchema,
    reviewed,
    pending,
    ['placeName', 'ownerFeedback', 'reviewedAt'],
  ],
  [listMyRequestsDataSchema, requestsPage, noRequests, ['nextCursor']],
];

// What a place holds one level down, and the keys of each that may be null.
const inside: [string, Record<string, unknown>, string[]][] = [
  ['openRevision', openRevision, ['submittedAt']],
  ['lastRejection', rejection, ['ownerFeedback', 'reviewedAt']],
  ['claim', ownClaim, ['ownerFeedback']],
];

// The two pages, each with one of its items.
const pages: [z.ZodType, Record<string, unknown>, Record<string, unknown>][] = [
  [listMyPlacesDataSchema, placesPage, listedPlace],
  [listMyRequestsDataSchema, requestsPage, reviewed],
];

// Enums ----------------------------------------------------------------------

test('D08 each account enum holds the values the database holds', () => {
  const locales: ProfileLocale[] = ['en', 'fil'];
  const kinds: ClaimKind[] = ['owner', 'tourism_desk'];
  const outcomes: ClaimStatus[] = [
    'pending',
    'approved',
    'rejected',
    'withdrawn',
  ];
  const states: PlaceStatus[] = ['unpublished', 'listed', 'withdrawn'];
  const accesses: PlaceAccess[] = ['owner', 'tourism_desk', 'intake'];
  expect(profileLocale.options).toStrictEqual(locales);
  expect(claimKind.options).toStrictEqual(kinds);
  expect(claimStatus.options).toStrictEqual(outcomes);
  expect(placeStatus.options).toStrictEqual(states);
  expect(placeAccess.options).toStrictEqual(accesses);
});

// Every request --------------------------------------------------------------

test('D08 each account request parses at its smallest and at its fullest', () => {
  for (const [schema, smallest, fullest, required] of requests) {
    expect(schema.parse(smallest)).toStrictEqual(smallest);
    expect(schema.parse(fullest)).toStrictEqual(fullest);
    // The smallest names what it must and nothing more.
    expect(Object.keys(smallest).sort()).toEqual([...required].sort());
  }
});

test('D08 an account request refuses an unknown key, and anything but an object', () => {
  for (const [schema, smallest, fullest] of requests) {
    for (const request of [smallest, fullest])
      expect(accepts(schema, { ...request, added: true })).toBe(false);
    for (const body of [null, [], 'request', 5])
      expect(accepts(schema, body)).toBe(false);
  }
});

test('D08 an account request missing a key it must have is refused, a null one included', () => {
  for (const [schema, smallest, , required] of requests)
    for (const key of required) {
      expect(accepts(schema, without(smallest, key))).toBe(false);
      // Only a display name may be sent as null.
      expect(accepts(schema, { ...smallest, [key]: null })).toBe(
        key === 'displayName',
      );
    }
});

test('D08 every command carries the key of its receipt, a UUID', () => {
  for (const [schema, request] of commands) {
    const keyed = (idempotencyKey: unknown) =>
      accepts(schema, { ...request, idempotencyKey });
    expect(keyed(lettered)).toBe(true);
    expect(keyed(lettered.toUpperCase())).toBe(true);
    for (const malformed of [
      'example-key',
      sendKey.slice(1),
      `${sendKey}0`,
      sendKey.replace(/-/g, ''),
      `{${sendKey}}`,
      '',
      5,
    ])
      expect(keyed(malformed)).toBe(false);
  }
});

test('D08 every command says when it was first sent, as a UTC moment', () => {
  for (const [schema, request] of commands) {
    const sent = (issuedAt: unknown) =>
      accepts(schema, { ...request, issuedAt });
    for (const moment of ['2026-12-22T06:30:00Z', '2026-12-22T06:30:00.5Z', at])
      expect(sent(moment)).toBe(true);
    for (const moment of [
      '2026-12-22T14:30:00+08:00',
      '2026-12-22T06:30:00',
      '2026-12-22 06:30:00Z',
      '2026-12-22',
      '2026-02-30T06:30:00Z',
      '',
      1798000000000,
    ])
      expect(sent(moment)).toBe(false);
  }
});

// get_my_profile_v1 ----------------------------------------------------------

test('D08 a profile request has no key at all', () => {
  const request: GetMyProfileRequest = {};
  expect(getMyProfileRequestSchema.parse(request)).toStrictEqual({});
  expect(accepts(getMyProfileRequestSchema, { a: 1 })).toBe(false);
  expect(accepts(getMyProfileRequestSchema, command)).toBe(false);
});

test('D08 a member with no profile yet has no name and reads in English', () => {
  expect(faults(myProfileDataSchema, noProfile)).toEqual([]);
  // Each of the two breaks that rule and nothing else.
  expect(
    faults(myProfileDataSchema, {
      ...noProfile,
      displayName: 'Example Member',
    }),
  ).toEqual(['']);
  expect(faults(myProfileDataSchema, { ...noProfile, locale: 'fil' })).toEqual([
    '',
  ]);
  // A saved profile may have no name, in either language.
  for (const locale of ['en', 'fil'])
    expect(
      faults(myProfileDataSchema, { ...profile, displayName: null, locale }),
    ).toEqual([]);
});

test('D08 a profile states each capability as true or false', () => {
  const able = (capabilities: unknown) =>
    accepts(myProfileDataSchema, { ...profile, capabilities });
  for (const key of ['contribute', 'moderate', 'admin']) {
    for (const value of [true, false])
      expect(able({ ...profile.capabilities, [key]: value })).toBe(true);
    for (const value of [null, 'true', 1])
      expect(able({ ...profile.capabilities, [key]: value })).toBe(false);
    expect(able(without(profile.capabilities, key))).toBe(false);
  }
  for (const capabilities of [[], true, 'contribute'])
    expect(able(capabilities)).toBe(false);
});

// update_profile_v1 ----------------------------------------------------------

test('D08 a display name is one line of 1 to 80 characters, trimmed, or null', () => {
  const named = (displayName: unknown) =>
    accepts(updateProfileRequestSchema, { ...firstSave, displayName });
  expect(
    updateProfileRequestSchema.parse({
      ...firstSave,
      displayName: '  Example Member \r\n',
    }),
  ).toStrictEqual({ ...firstSave, displayName: 'Example Member' });
  expect(named(null)).toBe(true);
  // Blank text is not read as null here. The caller sends null.
  for (const blank of ['', '   ', ' \t\n\r']) expect(named(blank)).toBe(false);
  expect(named('Example\nMember')).toBe(false);
  expect(named('Example\tMember')).toBe(false);
  expect(named(5)).toBe(false);

  expect(emoji).toHaveLength(2);
  expect(named('x'.repeat(80))).toBe(true);
  expect(named('x'.repeat(81))).toBe(false);
  expect(named(emoji.repeat(80))).toBe(true);
  expect(named(emoji.repeat(81))).toBe(false);
  // Counted after it is trimmed, as the server counts.
  expect(named(` ${'x'.repeat(80)} `)).toBe(true);
});

test('D08 a profile update sends the display name key even to clear the name', () => {
  expect(accepts(updateProfileRequestSchema, firstSave)).toBe(true);
  expect(
    accepts(updateProfileRequestSchema, without(firstSave, 'displayName')),
  ).toBe(false);
  expect(
    accepts(updateProfileRequestSchema, {
      ...firstSave,
      displayName: undefined,
    }),
  ).toBe(false);
});

test('D08 a profile update expects the moment it read, sent back as written, or none', () => {
  const expecting = (expectedUpdatedAt: unknown) =>
    updateProfileRequestSchema.safeParse({ ...firstSave, expectedUpdatedAt });
  // A first write: the profile read answered null, or the key is left out.
  expect(firstSave).not.toHaveProperty('expectedUpdatedAt');
  expect(accepts(updateProfileRequestSchema, firstSave)).toBe(true);
  expect(expecting(null).data).toStrictEqual({
    ...firstSave,
    expectedUpdatedAt: null,
  });
  // The server compares to the microsecond, so not a digit may change.
  const precise = '2026-12-01T04:05:06.123456Z';
  expect(expecting(precise).data?.expectedUpdatedAt).toBe(precise);
  for (const moment of [
    '2026-12-01 04:05:06',
    '2026-12-01T04:05:06',
    '2026-12-01T12:05:06+08:00',
    '2026-12-01T04:05:06.1234567Z',
    '2026-12-01',
    '',
    1795755600000,
  ])
    expect(expecting(moment).success).toBe(false);
});

test('D08 a profile is saved in a language the server knows', () => {
  for (const locale of ['en', 'fil'])
    expect(accepts(updateProfileRequestSchema, { ...firstSave, locale })).toBe(
      true,
    );
  for (const locale of ['es', 'EN', 'tl', '', 5]) {
    expect(accepts(profileLocale, locale)).toBe(false);
    expect(accepts(updateProfileRequestSchema, { ...firstSave, locale })).toBe(
      false,
    );
    expect(accepts(myProfileDataSchema, { ...profile, locale })).toBe(false);
    expect(accepts(updateProfileDataSchema, { ...saved, locale })).toBe(false);
  }
});

test('D08 a saved profile always says when it was saved', () => {
  expect(updateProfileDataSchema.parse(saved)).toStrictEqual(saved);
  expect(accepts(updateProfileDataSchema, { ...saved, updatedAt: null })).toBe(
    false,
  );
  // Unlike the profile read, which answers null before the first save.
  expect(accepts(myProfileDataSchema, noProfile)).toBe(true);
});

// create_place_v1 and create_claim_v1 ----------------------------------------

test('D08 evidence is 1 to 2000 characters over several lines, trimmed', () => {
  expect(emoji).toHaveLength(2);
  for (const [schema, request] of proofs) {
    const shown = (text: unknown) =>
      accepts(schema, { ...request, evidence: text });
    expect(
      schema.parse({
        ...request,
        evidence: ' \tFirst line.\r\nSecond line.\rThird\tline.\n ',
      }),
    ).toStrictEqual({
      ...request,
      evidence: 'First line.\nSecond line.\nThird\tline.',
    });
    for (const blank of ['', '   ', ' \t\n', '\r\n'])
      expect(shown(blank)).toBe(false);
    expect(shown('First\u0007line.')).toBe(false);
    expect(shown(5)).toBe(false);

    expect(shown('x'.repeat(2000))).toBe(true);
    expect(shown('x'.repeat(2001))).toBe(false);
    expect(shown(emoji.repeat(2000))).toBe(true);
    expect(shown(emoji.repeat(2001))).toBe(false);
  }
});

test('D08 a claim asks for a role the server grants', () => {
  for (const kind of ['owner', 'tourism_desk']) {
    expect(
      accepts(createPlaceRequestSchema, { ...newPlace, claimKind: kind }),
    ).toBe(true);
    expect(
      accepts(createClaimRequestSchema, { ...claim, requestedKind: kind }),
    ).toBe(true);
  }
  // Intake is access a creator is given, never a role to ask for.
  for (const kind of ['manager', 'intake', 'Owner', 'tourism-desk', '', 5]) {
    expect(accepts(claimKind, kind)).toBe(false);
    expect(
      accepts(createPlaceRequestSchema, { ...newPlace, claimKind: kind }),
    ).toBe(false);
    expect(
      accepts(createClaimRequestSchema, { ...claim, requestedKind: kind }),
    ).toBe(false);
    expect(accepts(myRequestSchema, { ...reviewed, requestedKind: kind })).toBe(
      false,
    );
    expect(
      accepts(myPlaceSchema, {
        ...listedPlace,
        claim: { ...ownClaim, requestedKind: kind },
      }),
    ).toBe(false);
  }
});

test('D08 a claim names its place by a UUID', () => {
  const placed = (id: unknown) =>
    accepts(createClaimRequestSchema, { ...claim, placeId: id });
  expect(placed(lettered.toUpperCase())).toBe(true);
  for (const id of ['example-place', '', 5]) expect(placed(id)).toBe(false);
});

test('D08 a new place starts at its first draft', () => {
  expect(createPlaceDataSchema.parse(created)).toStrictEqual(created);
  for (const editVersion of [2, 0, '1'])
    expect(accepts(createPlaceDataSchema, { ...created, editVersion })).toBe(
      false,
    );
});

test('D08 a new claim is pending, and a withdrawn one is withdrawn', () => {
  expect(createClaimDataSchema.parse(claimed)).toStrictEqual(claimed);
  for (const status of ['approved', 'rejected', 'withdrawn', ''])
    expect(accepts(createClaimDataSchema, { ...claimed, status })).toBe(false);
  expect(withdrawClaimDataSchema.parse(withdrawn)).toStrictEqual(withdrawn);
  for (const status of ['pending', 'approved', 'rejected', ''])
    expect(accepts(withdrawClaimDataSchema, { ...withdrawn, status })).toBe(
      false,
    );
});

// withdraw_claim_v1 ----------------------------------------------------------

test('D08 a withdrawal names a claim it expects to be pending', () => {
  const expecting = (expectedStatus: unknown) =>
    accepts(withdrawClaimRequestSchema, { ...withdrawal, expectedStatus });
  expect(expecting('pending')).toBe(true);
  for (const status of ['approved', 'rejected', 'withdrawn', 'Pending', ''])
    expect(expecting(status)).toBe(false);
  expect(
    accepts(withdrawClaimRequestSchema, { ...withdrawal, claimId: lettered }),
  ).toBe(true);
  for (const id of ['example-claim', '', 5])
    expect(
      accepts(withdrawClaimRequestSchema, { ...withdrawal, claimId: id }),
    ).toBe(false);
});

// list_my_places_v1 and list_my_requests_v1 requests -------------------------

test('D08 a list request holds its cursor and its limit to the bounds the server sets', () => {
  expect(emoji).toHaveLength(2);
  for (const [schema, least] of lists) {
    const asks = (more: object) => accepts(schema, { ...least, ...more });
    for (const limit of [1, 50]) expect(asks({ limit })).toBe(true);
    for (const limit of [0, 51, 1.5, '20']) expect(asks({ limit })).toBe(false);

    expect(asks({ cursor: 'x'.repeat(1024) })).toBe(true);
    expect(asks({ cursor: 'x'.repeat(1025) })).toBe(false);
    expect(asks({ cursor: emoji.repeat(1024) })).toBe(true);
    expect(asks({ cursor: emoji.repeat(1025) })).toBe(false);
    expect(asks({ cursor: 5 })).toBe(false);
    // Trimmed as the server trims it.
    expect(schema.parse({ ...least, cursor: ` ${cursor}\r\n` })).toStrictEqual({
      ...least,
      cursor,
    });
  }
});

// The contract's own rule: a request with no cursor leaves the key out.
test('D08 a list request refuses a blank cursor, which the server reads as none', () => {
  for (const [schema, least] of lists)
    for (const blank of ['', '   '])
      expect(accepts(schema, { ...least, cursor: blank })).toBe(false);
});

test('D08 an optional list key is left out and never sent as null', () => {
  for (const [schema, least] of lists) {
    expect(accepts(schema, least)).toBe(true);
    expect(accepts(schema, { ...least, cursor: null })).toBe(false);
    expect(accepts(schema, { ...least, limit: null })).toBe(false);
  }
});

test('D08 a request list asks for claims, the only kind there is', () => {
  expect(accepts(listMyRequestsRequestSchema, firstRequests)).toBe(true);
  for (const kind of ['report', 'privacy', 'Claim', 'claims', ''])
    expect(accepts(listMyRequestsRequestSchema, { kind })).toBe(false);
  expect(accepts(listMyRequestsRequestSchema, {})).toBe(false);
  expect(accepts(listMyRequestsRequestSchema, nextPlaces)).toBe(false);
  // The list of places takes no kind.
  expect(accepts(listMyPlacesRequestSchema, firstRequests)).toBe(false);
});

// Answers --------------------------------------------------------------------

test('D08 each account answer parses to exactly what the server wrote', () => {
  for (const [schema, answer] of shapes)
    expect(schema.parse(answer)).toStrictEqual(answer);
  for (const place of [draftedPlace, withdrawnPlace])
    expect(myPlaceSchema.parse(place)).toStrictEqual(place);
});

test('D08 an account answer with every unknown explicit parses, and no other key may be null', () => {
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

test('D08 an account answer missing any of its keys is refused, a null one included', () => {
  const lacking = shapes.flatMap(([schema, answer, bare]) =>
    [answer, bare].flatMap((whole) =>
      Object.keys(whole).map((key) => ({ schema, value: without(whole, key) })),
    ),
  );
  expect(lacking).toHaveLength(2 * (4 + 3 + 4 + 9 + 3 + 2 + 2 + 8 + 3));
  for (const { schema, value } of lacking)
    expect(accepts(schema, value)).toBe(false);
  for (const [schema] of shapes)
    for (const value of [null, [], 'answer', 5])
      expect(accepts(schema, value)).toBe(false);
});

test('D08 an open revision, a rejection and a claim inside a place state every key', () => {
  for (const [key, whole, unknowns] of inside) {
    const holds = (value: unknown) =>
      accepts(myPlaceSchema, { ...listedPlace, [key]: value });
    expect(holds(whole)).toBe(true);
    expect(holds(null)).toBe(true);
    for (const name of Object.keys(whole)) {
      expect(holds({ ...whole, [name]: null })).toBe(unknowns.includes(name));
      expect(holds(without(whole, name))).toBe(false);
    }
    for (const value of [[], 'none', 5]) expect(holds(value)).toBe(false);
  }
});

test('D08 a key the server adds later is dropped from an account answer at every level', () => {
  const more = { added: true };
  const and = <T extends object>(value: T) => ({ ...value, ...more });

  expect(
    myProfileDataSchema.parse({
      ...and(profile),
      capabilities: and(profile.capabilities),
    }),
  ).toStrictEqual(profile);
  expect(updateProfileDataSchema.parse(and(saved))).toStrictEqual(saved);
  expect(createPlaceDataSchema.parse(and(created))).toStrictEqual(created);
  expect(
    listMyPlacesDataSchema.parse({
      ...and(placesPage),
      items: [
        and(draftedPlace),
        {
          ...and(listedPlace),
          openRevision: and(openRevision),
          lastRejection: and(rejection),
          claim: and(ownClaim),
        },
      ],
    }),
  ).toStrictEqual(placesPage);
  expect(createClaimDataSchema.parse(and(claimed))).toStrictEqual(claimed);
  expect(withdrawClaimDataSchema.parse(and(withdrawn))).toStrictEqual(
    withdrawn,
  );
  expect(
    listMyRequestsDataSchema.parse({
      ...and(requestsPage),
      items: requestsPage.items.map(and),
    }),
  ).toStrictEqual(requestsPage);
});

// Text, IDs and moments in an answer -----------------------------------------

test('D08 text in an account answer is held to its column, counted as the server counts', () => {
  const feedback = (key: string, whole: object) => (ownerFeedback: unknown) =>
    accepts(myPlaceSchema, {
      ...listedPlace,
      [key]: { ...whole, ownerFeedback },
    });
  const bounds: [(value: unknown) => boolean, number][] = [
    [
      (value) =>
        accepts(myProfileDataSchema, { ...profile, displayName: value }),
      80,
    ],
    [
      (value) =>
        accepts(updateProfileDataSchema, { ...saved, displayName: value }),
      80,
    ],
    [(value) => accepts(myPlaceSchema, { ...listedPlace, name: value }), 160],
    [feedback('lastRejection', rejection), 2000],
    [feedback('claim', ownClaim), 2000],
    [
      (value) =>
        accepts(listMyPlacesDataSchema, { ...placesPage, nextCursor: value }),
      1024,
    ],
    [
      (value) => accepts(myRequestSchema, { ...reviewed, placeName: value }),
      160,
    ],
    [
      (value) =>
        accepts(myRequestSchema, { ...reviewed, ownerFeedback: value }),
      2000,
    ],
    [
      (value) =>
        accepts(listMyRequestsDataSchema, {
          ...requestsPage,
          nextCursor: value,
        }),
      1024,
    ],
  ];
  expect(emoji).toHaveLength(2);
  for (const [holds, longest] of bounds) {
    expect(holds('x')).toBe(true);
    expect(holds('x'.repeat(longest))).toBe(true);
    expect(holds('x'.repeat(longest + 1))).toBe(false);
    expect(holds(emoji.repeat(longest))).toBe(true);
    expect(holds(emoji.repeat(longest + 1))).toBe(false);
    expect(holds('')).toBe(false);
    expect(holds(80)).toBe(false);
  }
});

// What a person typed was trimmed on the way in. An answer is not typed.
test('D08 text in an account answer is kept as the server sent it', () => {
  const untidy = '  Example Member \n';
  const lines = 'First line\r\n\tSecond line\n';
  const named = { ...profile, displayName: untidy };
  expect(myProfileDataSchema.parse(named)).toStrictEqual(named);
  const kept = { ...saved, displayName: untidy };
  expect(updateProfileDataSchema.parse(kept)).toStrictEqual(kept);
  const place = {
    ...listedPlace,
    name: untidy,
    lastRejection: { ...rejection, ownerFeedback: lines },
    claim: { ...ownClaim, ownerFeedback: lines },
  };
  expect(myPlaceSchema.parse(place)).toStrictEqual(place);
  const request = { ...reviewed, placeName: untidy, ownerFeedback: lines };
  expect(myRequestSchema.parse(request)).toStrictEqual(request);
});

test('D08 an ID in an account answer is a UUID', () => {
  const ids: [z.ZodType, object, string][] = [
    [createPlaceDataSchema, created, 'placeId'],
    [createPlaceDataSchema, created, 'revisionId'],
    [createPlaceDataSchema, created, 'claimId'],
    [myPlaceSchema, listedPlace, 'placeId'],
    [myPlaceSchema, listedPlace, 'publishedRevisionId'],
    [createClaimDataSchema, claimed, 'claimId'],
    [withdrawClaimDataSchema, withdrawn, 'claimId'],
    [myRequestSchema, reviewed, 'claimId'],
    [myRequestSchema, reviewed, 'placeId'],
  ];
  for (const [schema, answer, key] of ids) {
    expect(accepts(schema, { ...answer, [key]: lettered })).toBe(true);
    for (const id of ['example-id', sendKey.slice(1), '', 5])
      expect(accepts(schema, { ...answer, [key]: id })).toBe(false);
  }
  for (const [key, whole] of inside) {
    const name = key === 'claim' ? 'claimId' : 'revisionId';
    expect(whole).toHaveProperty(name);
    for (const id of ['example-id', '', 5])
      expect(
        accepts(myPlaceSchema, {
          ...listedPlace,
          [key]: { ...whole, [name]: id },
        }),
      ).toBe(false);
  }
});

test('D08 a moment in an account answer is a UTC moment as the server writes it', () => {
  const inner =
    (key: string, whole: object, name: string) => (value: unknown) =>
      accepts(myPlaceSchema, {
        ...listedPlace,
        [key]: { ...whole, [name]: value },
      });
  const moments: ((value: unknown) => boolean)[] = [
    (value) => accepts(myProfileDataSchema, { ...profile, updatedAt: value }),
    (value) => accepts(updateProfileDataSchema, { ...saved, updatedAt: value }),
    (value) => accepts(myPlaceSchema, { ...listedPlace, createdAt: value }),
    inner('openRevision', openRevision, 'submittedAt'),
    inner('lastRejection', rejection, 'reviewedAt'),
    (value) => accepts(myRequestSchema, { ...reviewed, createdAt: value }),
    (value) => accepts(myRequestSchema, { ...reviewed, reviewedAt: value }),
  ];
  for (const holds of moments) {
    expect(holds(at)).toBe(true);
    for (const moment of [
      '2026-12-01T12:05:06+08:00',
      '2026-12-01T04:05:06',
      '2026-12-01 04:05:06',
      '2026-12-01',
      '2026-02-30T04:05:06Z',
      '',
      1795755600000,
    ])
      expect(holds(moment)).toBe(false);
  }
});

// list_my_places_v1 answer ---------------------------------------------------

test('D08 a place is unpublished exactly until it has a published revision', () => {
  for (const place of [listedPlace, withdrawnPlace, draftedPlace, barePlace])
    expect(faults(myPlaceSchema, place)).toEqual([]);
  // Each breaks that rule and nothing else.
  expect(
    faults(myPlaceSchema, { ...barePlace, publishedRevisionId: revisionId }),
  ).toEqual(['']);
  for (const place of [listedPlace, withdrawnPlace])
    expect(
      faults(myPlaceSchema, { ...place, publishedRevisionId: null }),
    ).toEqual(['']);
  expect(
    faults(myPlaceSchema, { ...listedPlace, status: 'unpublished' }),
  ).toEqual(['']);
});

test('D08 intake access is for an unpublished place only', () => {
  expect(draftedPlace.access).toBe('intake');
  expect(faults(myPlaceSchema, draftedPlace)).toEqual([]);
  // Each breaks that rule and nothing else.
  for (const place of [listedPlace, withdrawnPlace])
    expect(faults(myPlaceSchema, { ...place, access: 'intake' })).toEqual(['']);
  // A member keeps a role whatever becomes of the place.
  for (const access of ['owner', 'tourism_desk'])
    for (const place of [listedPlace, withdrawnPlace, draftedPlace])
      expect(faults(myPlaceSchema, { ...place, access })).toEqual([]);
});

test('D08 a status or an access the server does not know is refused', () => {
  for (const status of ['published', 'draft', 'Listed', '', 5]) {
    expect(accepts(placeStatus, status)).toBe(false);
    expect(accepts(myPlaceSchema, { ...listedPlace, status })).toBe(false);
  }
  for (const access of ['moderator', 'admin', 'Owner', '', 5]) {
    expect(accepts(placeAccess, access)).toBe(false);
    expect(accepts(myPlaceSchema, { ...listedPlace, access })).toBe(false);
  }
  for (const status of ['pending', 'approved', 'rejected', 'withdrawn']) {
    expect(
      accepts(myPlaceSchema, {
        ...listedPlace,
        claim: { ...ownClaim, status },
      }),
    ).toBe(true);
    expect(accepts(myRequestSchema, { ...reviewed, status })).toBe(true);
  }
  for (const status of ['expired', 'draft', 'Pending', '', 5]) {
    expect(accepts(claimStatus, status)).toBe(false);
    expect(
      accepts(myPlaceSchema, {
        ...listedPlace,
        claim: { ...ownClaim, status },
      }),
    ).toBe(false);
    expect(accepts(myRequestSchema, { ...reviewed, status })).toBe(false);
  }
});

test('D08 an open revision is a draft or submitted, at a whole edit version from 1', () => {
  const open = (change: object) =>
    accepts(myPlaceSchema, {
      ...listedPlace,
      openRevision: { ...openRevision, ...change },
    });
  for (const status of ['draft', 'submitted'])
    expect(open({ status })).toBe(true);
  for (const status of ['rejected', 'published', 'superseded', '', 5])
    expect(open({ status })).toBe(false);
  for (const editVersion of [1, 2, 2_147_483_647])
    expect(open({ editVersion })).toBe(true);
  for (const editVersion of [0, -1, 1.5, 2_147_483_648, '1'])
    expect(open({ editVersion })).toBe(false);
});

// Pages ----------------------------------------------------------------------

test('D08 an account page has more exactly when it carries a cursor', () => {
  for (const [schema, page] of pages) {
    expect(faults(schema, page)).toEqual([]);
    // Each of the two breaks that rule and nothing else.
    expect(faults(schema, { ...page, nextCursor: null })).toEqual(['']);
    expect(faults(schema, { ...page, hasMore: false })).toEqual(['']);
    expect(
      faults(schema, { ...page, nextCursor: null, hasMore: false }),
    ).toEqual([]);
    for (const hasMore of ['true', 1])
      expect(accepts(schema, { ...page, hasMore })).toBe(false);
  }
});

test('D08 an account page holds 50 items at most, each of them whole', () => {
  for (const [schema, page, item] of pages) {
    expect(faults(schema, { ...page, items: many(50, item) })).toEqual([]);
    expect(faults(schema, { ...page, items: many(51, item) })).toEqual([
      'items',
    ]);
    for (const items of [item, 'none'])
      expect(accepts(schema, { ...page, items })).toBe(false);
    expect(
      accepts(schema, { ...page, items: [item, without(item, 'status')] }),
    ).toBe(false);
    expect(accepts(schema, { ...page, items: [item, null] })).toBe(false);
  }
  // A rule an item breaks fails its page, at that item.
  expect(
    faults(listMyPlacesDataSchema, {
      ...placesPage,
      items: [draftedPlace, { ...listedPlace, access: 'intake' }],
    }),
  ).toEqual(['items.1']);
});
