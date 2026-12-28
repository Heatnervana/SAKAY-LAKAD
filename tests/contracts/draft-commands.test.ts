import type { z } from 'zod';

import {
  discardDraftDataSchema,
  discardDraftRequestSchema,
  draftDataSchema,
  getDraftRequestSchema,
  maxSaveBytes,
  openDraftDataSchema,
  openDraftRequestSchema,
  revisionStatus,
  saveDraftDataSchema,
  saveDraftRequestSchema,
  submitRevisionDataSchema,
  submitRevisionRequestSchema,
  type DiscardDraftData,
  type DiscardDraftRequest,
  type DraftData,
  type GetDraftRequest,
  type OpenDraftData,
  type OpenDraftRequest,
  type RevisionStatus,
  type SaveDraftData,
  type SaveDraftRequest,
  type SubmitRevisionData,
  type SubmitRevisionRequest,
} from '@contracts/draft-commands';

// A listing as a read keeps it, and the review state the server sends around
// it.
type Listing = DraftData['content'];
type Review = Omit<DraftData, 'content'>;

const accepts = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).success;

// Where a schema finds fault, each place once and '' being the value itself.
// A key nobody knows is named. A rule that ties keys together is one check on
// the object holding them, so a value that breaks only that rule has one
// fault: at that object, or at the key the contract names for it, as the rule
// of an opening names its source.
const faults = (schema: z.ZodType, value: unknown) => [
  ...new Set(
    schema
      .safeParse(value)
      .error?.issues.flatMap((issue) =>
        issue.code === 'unrecognized_keys'
          ? issue.keys.map((key) => [...issue.path, key].join('.'))
          : [issue.path.join('.')],
      ),
  ),
];

const without = (value: object, missing: string) =>
  Object.fromEntries(Object.entries(value).filter(([key]) => key !== missing));

const sendKey = '11111111-1111-4111-8111-111111111111';
const placeId = '22222222-2222-4222-8222-222222222222';
const revisionId = '33333333-3333-4333-8333-333333333333';
const publishedId = '44444444-4444-4444-8444-444444444444';
const rejectedId = '55555555-5555-4555-8555-555555555555';
// Two IDs the server made while its own tests ran, the draft it opened for
// place 104 and a draft of place 101. Fictional ones stand in for them.
const d104 = '66666666-6666-4666-8666-666666666666';
const copy = '77777777-7777-4777-8777-777777777777';
// Hex digits past 9, which tell lower case from upper.
const lettered = 'abcdef01-2345-6789-abcd-ef0123456789';
// One character to the server, two UTF-16 units to JavaScript.
const emoji = '\u{1F600}';
// A moment as the server writes it, with six decimals.
const at = '2026-12-01T04:05:06.123456Z';
const later = '2026-12-03T09:00:00.000000Z';
// The states of a revision, in the order the CHECK on its column lists them.
const statuses: RevisionStatus[] = [
  'draft',
  'submitted',
  'rejected',
  'published',
  'superseded',
];

// The helpers of the server's own tests, under the names they have in
// supabase/tests/database/fixtures.psql and 08_drafts.test.sql.
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// A command body with its key and its send time, which tests.cmd writes with
// six decimals.
const cmd = (key: number, body: Record<string, unknown>) => ({
  ...body,
  idempotencyKey: id(9000 + key),
  issuedAt: '2026-12-22T06:30:00.123456Z',
});
// The draft and the version it was read at: tests.discard and tests.submit
// build the same body. Left without a key, the SQL takes the next of a
// sequence that starts at 100.
const versioned = (revision: string, version: number, key = 100) =>
  cmd(key, { revisionId: revision, expectedEditVersion: version });
const tests = {
  id,
  cmd,
  save: (revision: number, content: unknown, version: number, key = 100) =>
    cmd(key, {
      revisionId: id(revision),
      expectedEditVersion: version,
      content,
    }),
  open: (
    place: number,
    source: number | null,
    published: number | null,
    key = 100,
  ) =>
    cmd(key, {
      placeId: id(place),
      sourceRevisionId: source === null ? null : id(source),
      expectedPublishedRevisionId: published === null ? null : id(published),
    }),
  discard: versioned,
  submit: versioned,
};

// Everything below is invented, or is the synthetic data of the server's own
// tests: no member, place or listing is real.

// Listings ---------------------------------------------------------------------

// A place nobody has described yet.
const unknownPlace = {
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
  sourceLabel: null,
};

// The smallest listing a save may carry: nothing known and every key sent,
// contact among them.
const blank: SaveDraftRequest['content'] = {
  place: { ...unknownPlace, contact: null },
  routes: [],
  prices: [],
  offers: [],
  photos: [],
};

// The empty draft a place starts over from, which the server's own test
// expects at lines 1620 to 1624, as a read keeps it: without contact.
const empty: Listing = {
  place: unknownPlace,
  routes: [],
  prices: [],
  offers: [],
  photos: [],
};

// The draft of place 101 that the server's own test expects at lines 28 to
// 60, as a read keeps it.
const falls: Listing = {
  place: {
    name: 'Test Falls edited',
    category: 'waterfall',
    kind: 'public_attraction',
    description: 'A synthetic listing used only by the database tests.',
    area: {
      provinceCode: 'TEST-PROV',
      provinceName: 'Test Province',
      municipalityCode: 'TEST-TOWN',
      municipalityName: 'Test Town',
      barangayCode: 'TEST-BRGY-1',
      barangayName: 'Barangay Test Uno',
    },
    location: { latitude: 0.01, longitude: 0.01 },
    hours: null,
    sourceLabel: 'Synthetic test fixture',
  },
  routes: [
    {
      routeId: tests.id(301),
      direction: 'to_place',
      variant: 'commute',
      origin: { name: 'Test Terminal', point: { latitude: 0, longitude: 0 } },
      destination: {
        name: 'Test destination',
        point: { latitude: 0.01, longitude: 0.01 },
      },
      sourceLabel: 'Synthetic test fixture',
      verifiedAt: null,
      fareUpdatedAt: null,
      availability: 'unknown',
      accessNotes: null,
      seasonalityNotes: null,
      parkingNotes: null,
      legs: [
        {
          mode: 'bus',
          fromName: 'Test stop 1',
          toName: 'Test stop 2',
          fromPoint: null,
          toPoint: null,
          signboard: null,
          meters: null,
          travelMinutes: 40,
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
        },
      ],
    },
  ],
  prices: [
    {
      priceId: tests.id(406),
      routeId: null,
      kind: 'entrance',
      label: 'Entrance',
      amountMinCentavos: 3500,
      amountMaxCentavos: 3500,
      basis: 'person',
      coversPeople: null,
      optional: false,
      unitLabel: null,
      notes: null,
    },
  ],
  offers: [
    {
      offerId: tests.id(502),
      title: 'Draft offer',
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

// The server sends a listing with contact, null until public contact details
// have their privacy notice, and a read drops the key. So a listing as it is
// sent is the listing as it is kept, and contact.
const asSent = (listing: Listing) => ({
  ...listing,
  place: { ...listing.place, contact: null },
});

// Requests ---------------------------------------------------------------------

const command = {
  idempotencyKey: sendKey,
  issuedAt: '2026-12-22T06:30:00.000Z',
};

const reading: GetDraftRequest = { revisionId };
// An empty draft of a place that was never published.
const starting: OpenDraftRequest = {
  ...command,
  placeId,
  sourceRevisionId: null,
  expectedPublishedRevisionId: null,
};
// A copy of the published revision.
const copying: OpenDraftRequest = {
  ...command,
  placeId,
  sourceRevisionId: publishedId,
  expectedPublishedRevisionId: publishedId,
};
const saving: SaveDraftRequest = {
  ...command,
  revisionId,
  expectedEditVersion: 1,
  content: blank,
};
const discarding: DiscardDraftRequest = {
  ...command,
  revisionId,
  expectedEditVersion: 2,
};
const submitting: SubmitRevisionRequest = {
  ...command,
  revisionId,
  expectedEditVersion: 2,
};

const commandKeys = ['idempotencyKey', 'issuedAt'];
const openKeys = [
  ...commandKeys,
  'placeId',
  'sourceRevisionId',
  'expectedPublishedRevisionId',
];
const draftKeys = [...commandKeys, 'revisionId', 'expectedEditVersion'];
// The two keys of an opening that are always sent and may be null.
const openUnknowns = ['sourceRevisionId', 'expectedPublishedRevisionId'];

// Each request the server would take, the keys it must have, and those of
// them that may be sent as null.
const requests: [z.ZodType, Record<string, unknown>, string[], string[]][] = [
  [getDraftRequestSchema, reading, ['revisionId'], []],
  [openDraftRequestSchema, starting, openKeys, openUnknowns],
  [openDraftRequestSchema, copying, openKeys, openUnknowns],
  [saveDraftRequestSchema, saving, [...draftKeys, 'content'], []],
  [discardDraftRequestSchema, discarding, draftKeys, []],
  [submitRevisionRequestSchema, submitting, draftKeys, []],
];

// The requests of the four functions that write: every one but the read.
const commands = requests.slice(1);

// The three that name a draft at the version the sender read.
const versions: [z.ZodType, Record<string, unknown>][] = [
  [saveDraftRequestSchema, saving],
  [discardDraftRequestSchema, discarding],
  [submitRevisionRequestSchema, submitting],
];

// Answers ----------------------------------------------------------------------

// A revision a reviewer sent back: every key known.
const rejected: Review = {
  placeId,
  revisionId,
  status: 'rejected',
  editVersion: 4,
  baseRevisionId: publishedId,
  publishedRevisionId: publishedId,
  ownerFeedback: 'Example feedback: add the entrance fee.',
  submittedAt: at,
  reviewedAt: later,
};
// The first draft of a place that was never published: every unknown a null.
const first: Review = {
  placeId,
  revisionId: lettered,
  status: 'draft',
  editVersion: 1,
  baseRevisionId: null,
  publishedRevisionId: null,
  ownerFeedback: null,
  submittedAt: null,
  reviewedAt: null,
};
// Each as the contract keeps it, then as the server sends it.
const review: DraftData = { ...rejected, content: falls };
const sentReview = { ...rejected, content: asSent(falls) };
const draft: DraftData = { ...first, content: empty };
const sentDraft = { ...first, content: asSent(empty) };

const opened: OpenDraftData = {
  placeId,
  revisionId,
  baseRevisionId: publishedId,
  editVersion: 1,
};
const started: OpenDraftData = { ...opened, baseRevisionId: null };
const saved: SaveDraftData = { placeId, revisionId, editVersion: 2 };
const discarded: DiscardDraftData = {
  placeId,
  revisionId,
  status: 'discarded',
};
const submitted: SubmitRevisionData = {
  placeId,
  revisionId,
  status: 'submitted',
  editVersion: 2,
  submittedAt: at,
};

const draftUnknowns = [
  'baseRevisionId',
  'publishedRevisionId',
  'ownerFeedback',
  'submittedAt',
  'reviewedAt',
];

// Each answer as the server writes it, then as the contract keeps it, then
// the keys that may be null.
const answers: [
  z.ZodType,
  Record<string, unknown>,
  Record<string, unknown>,
  string[],
][] = [
  [draftDataSchema, sentReview, review, draftUnknowns],
  [draftDataSchema, sentDraft, draft, draftUnknowns],
  [openDraftDataSchema, opened, opened, ['baseRevisionId']],
  [openDraftDataSchema, started, started, ['baseRevisionId']],
  [saveDraftDataSchema, saved, saved, []],
  [discardDraftDataSchema, discarded, discarded, []],
  [submitRevisionDataSchema, submitted, submitted, []],
];

// Everywhere an ID is, but for the key of a command: a value its schema
// takes, and the keys of it that hold an ID.
const ids: [z.ZodType, Record<string, unknown>, string[]][] = [
  [getDraftRequestSchema, reading, ['revisionId']],
  [
    openDraftRequestSchema,
    copying,
    ['placeId', 'sourceRevisionId', 'expectedPublishedRevisionId'],
  ],
  [saveDraftRequestSchema, saving, ['revisionId']],
  [discardDraftRequestSchema, discarding, ['revisionId']],
  [submitRevisionRequestSchema, submitting, ['revisionId']],
  [
    draftDataSchema,
    sentReview,
    ['placeId', 'revisionId', 'baseRevisionId', 'publishedRevisionId'],
  ],
  [openDraftDataSchema, opened, ['placeId', 'revisionId', 'baseRevisionId']],
  [saveDraftDataSchema, saved, ['placeId', 'revisionId']],
  [discardDraftDataSchema, discarded, ['placeId', 'revisionId']],
  [submitRevisionDataSchema, submitted, ['placeId', 'revisionId']],
];

// Every moment in an answer.
const moments: [z.ZodType, Record<string, unknown>, string[]][] = [
  [draftDataSchema, sentReview, ['submittedAt', 'reviewedAt']],
  [submitRevisionDataSchema, submitted, ['submittedAt']],
];

// Parity with the server -------------------------------------------------------
//
// supabase/tests/database/08_drafts.test.sql states the server's answer to
// each request it sends. Each row below is one of its assertions, under the
// line the assertion starts on and with that file's own synthetic data. Where
// the SQL sends tests.content(), a row sends the smallest listing: what is
// inside content is for draft-content.test.ts to check.

// Refused by the server for a reason the contract can know: the line, the
// field and the reason the server names, the schema and the request.
// BAD_REQUEST is a body that is no object, and names no field. The reason is
// the server's word, typed from the SQL to be read beside it: the contract
// gives a fault no such word, and no test compares the two.
const refused: [number, string, string, z.ZodType, unknown][] = [
  // get_draft_v1
  [130, 'revisionId', 'required', getDraftRequestSchema, {}],
  [132, 'revisionId', 'format', getDraftRequestSchema, { revisionId: '202' }],
  [
    134,
    'placeId',
    'unknown',
    getDraftRequestSchema,
    { revisionId: tests.id(202), placeId: 1 },
  ],
  [137, '', 'BAD_REQUEST', getDraftRequestSchema, '202'],
  // save_draft_v1
  [
    268,
    'force',
    'unknown',
    saveDraftRequestSchema,
    tests.cmd(2, {
      revisionId: tests.id(203),
      expectedEditVersion: 1,
      content: blank,
      force: true,
    }),
  ],
  [
    272,
    'revisionId',
    'required',
    saveDraftRequestSchema,
    tests.cmd(3, { expectedEditVersion: 1, content: blank }),
  ],
  [
    276,
    'revisionId',
    'format',
    saveDraftRequestSchema,
    tests.cmd(4, {
      revisionId: '203',
      expectedEditVersion: 1,
      content: blank,
    }),
  ],
  [
    280,
    'expectedEditVersion',
    'required',
    saveDraftRequestSchema,
    tests.cmd(5, { revisionId: tests.id(203), content: blank }),
  ],
  [
    285,
    'expectedEditVersion',
    'type',
    saveDraftRequestSchema,
    tests.cmd(6, {
      revisionId: tests.id(203),
      expectedEditVersion: '1',
      content: blank,
    }),
  ],
  [
    289,
    'expectedEditVersion',
    'range',
    saveDraftRequestSchema,
    tests.save(203, blank, 0),
  ],
  [
    291,
    'content',
    'required',
    saveDraftRequestSchema,
    tests.cmd(7, { revisionId: tests.id(203), expectedEditVersion: 1 }),
  ],
  // The SQL leaves the version out of these two, and the draft was at 1.
  [295, 'content', 'type', saveDraftRequestSchema, tests.save(203, [], 1)],
  [297, 'content', 'type', saveDraftRequestSchema, tests.save(203, null, 1)],
  // open_draft_v1
  [
    1380,
    'authorId',
    'unknown',
    openDraftRequestSchema,
    tests.cmd(21, {
      placeId: tests.id(104),
      sourceRevisionId: tests.id(206),
      expectedPublishedRevisionId: tests.id(206),
      authorId: tests.id(1),
    }),
  ],
  [
    1386,
    'placeId',
    'required',
    openDraftRequestSchema,
    tests.cmd(22, {
      sourceRevisionId: tests.id(206),
      expectedPublishedRevisionId: tests.id(206),
    }),
  ],
  [
    1390,
    'placeId',
    'format',
    openDraftRequestSchema,
    tests.cmd(23, {
      placeId: '104',
      sourceRevisionId: tests.id(206),
      expectedPublishedRevisionId: tests.id(206),
    }),
  ],
  [
    1394,
    'sourceRevisionId',
    'required',
    openDraftRequestSchema,
    tests.cmd(24, {
      placeId: tests.id(104),
      expectedPublishedRevisionId: tests.id(206),
    }),
  ],
  [
    1399,
    'sourceRevisionId',
    'format',
    openDraftRequestSchema,
    tests.cmd(25, {
      placeId: tests.id(104),
      sourceRevisionId: 206,
      expectedPublishedRevisionId: tests.id(206),
    }),
  ],
  [
    1403,
    'expectedPublishedRevisionId',
    'required',
    openDraftRequestSchema,
    tests.cmd(26, {
      placeId: tests.id(104),
      sourceRevisionId: tests.id(206),
    }),
  ],
  [
    1408,
    'expectedPublishedRevisionId',
    'format',
    openDraftRequestSchema,
    tests.cmd(27, {
      placeId: tests.id(104),
      sourceRevisionId: tests.id(206),
      expectedPublishedRevisionId: true,
    }),
  ],
  // The source is sent, as null, with a published revision expected: the
  // rule across the two keys, reported at the key the server names.
  [
    1420,
    'sourceRevisionId',
    'required',
    openDraftRequestSchema,
    tests.open(104, null, 206),
  ],
  [
    1612,
    'sourceRevisionId',
    'required',
    openDraftRequestSchema,
    tests.cmd(29, {
      placeId: tests.id(102),
      expectedPublishedRevisionId: null,
    }),
  ],
  // discard_draft_v1
  [
    1668,
    'placeId',
    'unknown',
    discardDraftRequestSchema,
    tests.cmd(31, {
      revisionId: d104,
      expectedEditVersion: 2,
      placeId: tests.id(104),
    }),
  ],
  [
    1673,
    'revisionId',
    'required',
    discardDraftRequestSchema,
    tests.cmd(32, { expectedEditVersion: 2 }),
  ],
  [
    1676,
    'revisionId',
    'format',
    discardDraftRequestSchema,
    tests.cmd(33, { revisionId: 'd104', expectedEditVersion: 2 }),
  ],
  [
    1680,
    'expectedEditVersion',
    'required',
    discardDraftRequestSchema,
    tests.cmd(34, { revisionId: d104 }),
  ],
  [
    1685,
    'expectedEditVersion',
    'type',
    discardDraftRequestSchema,
    tests.cmd(35, { revisionId: d104, expectedEditVersion: '2' }),
  ],
  [
    1689,
    'expectedEditVersion',
    'range',
    discardDraftRequestSchema,
    tests.discard(d104, 0),
  ],
  // submit_revision_v1
  [
    1833,
    'content',
    'unknown',
    submitRevisionRequestSchema,
    tests.cmd(41, { revisionId: copy, expectedEditVersion: 2, content: {} }),
  ],
  [
    1838,
    'revisionId',
    'required',
    submitRevisionRequestSchema,
    tests.cmd(42, { expectedEditVersion: 2 }),
  ],
  [
    1841,
    'revisionId',
    'format',
    submitRevisionRequestSchema,
    tests.cmd(43, { revisionId: 'copy', expectedEditVersion: 2 }),
  ],
  [
    1845,
    'expectedEditVersion',
    'required',
    submitRevisionRequestSchema,
    tests.cmd(44, { revisionId: copy }),
  ],
  [
    1850,
    'expectedEditVersion',
    'type',
    submitRevisionRequestSchema,
    tests.cmd(45, { revisionId: copy, expectedEditVersion: 2.5 }),
  ],
  [
    1854,
    'expectedEditVersion',
    'range',
    submitRevisionRequestSchema,
    tests.submit(copy, 0),
  ],
];

// Taken by the contract: the line, what the server did, the schema and the
// request. The server applied it, or refused it for a reason only it can
// know: "server only", with the code it answered.
const taken: [number, string, z.ZodType, unknown][] = [
  [22, 'applied', getDraftRequestSchema, { revisionId: tests.id(202) }],
  [
    139,
    'server only: NOT_FOUND',
    getDraftRequestSchema,
    { revisionId: tests.id(299) },
  ],
  [305, 'applied', saveDraftRequestSchema, tests.save(203, blank, 1, 10)],
  [
    320,
    'server only: KEY_REUSE',
    saveDraftRequestSchema,
    tests.save(
      203,
      { ...blank, place: { ...blank.place, name: 'Other' } },
      1,
      10,
    ),
  ],
  [
    1417,
    'server only: CONFLICT',
    openDraftRequestSchema,
    tests.open(104, 206, null),
  ],
  [1433, 'applied', openDraftRequestSchema, tests.open(104, 206, 206, 28)],
  [1617, 'applied', openDraftRequestSchema, tests.open(102, null, null)],
  [1713, 'applied', discardDraftRequestSchema, tests.discard(d104, 2, 36)],
  [1981, 'applied', submitRevisionRequestSchema, tests.submit(copy, 2, 46)],
];

// A revision as the server sends it and as the contract keeps it, around one
// of the two listings above.
const read = (state: Review, listing: Listing): [object, DraftData] => [
  { ...state, content: asSent(listing) },
  { ...state, content: listing },
];
// An answer that is kept as it was sent.
const whole = <T extends object>(answer: T): [T, T] => [answer, answer];

// The server's own answers: the line, the schema, the answer as it was sent
// and as the contract keeps it. Where the SQL compares only part of an
// answer, the rest is completed by hand, as each row says.
const answered: [number, z.ZodType, object, object][] = [
  [
    22,
    draftDataSchema,
    ...read(
      {
        placeId: tests.id(101),
        revisionId: tests.id(202),
        status: 'draft',
        editVersion: 1,
        baseRevisionId: tests.id(201),
        publishedRevisionId: tests.id(201),
        ownerFeedback: null,
        submittedAt: null,
        reviewedAt: null,
      },
      falls,
    ),
  ],
  // The SQL sets content aside in the next two. A listing above stands in.
  [
    69,
    draftDataSchema,
    ...read(
      {
        placeId: tests.id(101),
        revisionId: tests.id(201),
        status: 'published',
        editVersion: 1,
        baseRevisionId: null,
        publishedRevisionId: tests.id(201),
        ownerFeedback: null,
        submittedAt: null,
        reviewedAt: null,
      },
      falls,
    ),
  ],
  [
    91,
    draftDataSchema,
    ...read(
      {
        placeId: tests.id(102),
        revisionId: tests.id(203),
        status: 'draft',
        editVersion: 1,
        baseRevisionId: null,
        publishedRevisionId: null,
        ownerFeedback: null,
        submittedAt: null,
        reviewedAt: null,
      },
      empty,
    ),
  ],
  [
    305,
    saveDraftDataSchema,
    ...whole<SaveDraftData>({
      placeId: tests.id(102),
      revisionId: tests.id(203),
      editVersion: 2,
    }),
  ],
  // The SQL looks at the version alone: the two IDs are those of line 305.
  [
    327,
    saveDraftDataSchema,
    ...whole<SaveDraftData>({
      placeId: tests.id(102),
      revisionId: tests.id(203),
      editVersion: 3,
    }),
  ],
  // The SQL sets the new revision's ID aside.
  [
    1433,
    openDraftDataSchema,
    ...whole<OpenDraftData>({
      placeId: tests.id(104),
      revisionId: d104,
      baseRevisionId: tests.id(206),
      editVersion: 1,
    }),
  ],
  // The SQL sets content aside, and the ID is the one the server made.
  [
    1441,
    draftDataSchema,
    ...read(
      {
        placeId: tests.id(104),
        revisionId: d104,
        status: 'draft',
        editVersion: 1,
        baseRevisionId: tests.id(206),
        publishedRevisionId: tests.id(206),
        ownerFeedback: null,
        submittedAt: null,
        reviewedAt: null,
      },
      falls,
    ),
  ],
  // A rejected revision as its manager reads it. The SQL sets content aside,
  // where a listing above stands in, and reads the version from the table: 4,
  // by its own saves of this draft at lines 351, 1282 and 1302. It expects
  // the moment of its own transaction, written by to_char with six decimals.
  [
    1526,
    draftDataSchema,
    ...read(
      {
        placeId: tests.id(101),
        revisionId: tests.id(202),
        status: 'rejected',
        editVersion: 4,
        baseRevisionId: null,
        publishedRevisionId: tests.id(201),
        ownerFeedback: 'Add the fare.',
        submittedAt: null,
        reviewedAt: '2026-12-22T06:30:00.123456Z',
      },
      falls,
    ),
  ],
  [
    1713,
    discardDraftDataSchema,
    ...whole<DiscardDraftData>({
      placeId: tests.id(104),
      revisionId: d104,
      status: 'discarded',
    }),
  ],
  // The SQL expects the moment of its own transaction, written by to_char
  // with six decimals.
  [
    1981,
    submitRevisionDataSchema,
    ...whole<SubmitRevisionData>({
      placeId: tests.id(101),
      revisionId: copy,
      status: 'submitted',
      editVersion: 2,
      submittedAt: '2026-12-22T06:30:00.123456Z',
    }),
  ],
  // The same revision read back as submitted. The SQL sets aside content,
  // where a listing above stands in, and the ID the server made. It expects
  // the moment line 1981 answered with.
  [
    1990,
    draftDataSchema,
    ...read(
      {
        placeId: tests.id(101),
        revisionId: copy,
        status: 'submitted',
        editVersion: 2,
        baseRevisionId: tests.id(201),
        publishedRevisionId: tests.id(201),
        ownerFeedback: null,
        submittedAt: '2026-12-22T06:30:00.123456Z',
        reviewedAt: null,
      },
      falls,
    ),
  ],
];

// Enum -------------------------------------------------------------------------

test('D08 a revision status is one of the five the database holds, in its order', () => {
  expect(revisionStatus.options).toStrictEqual(statuses);
});

// Parity with the server -------------------------------------------------------

test('D08 a draft request the server refuses for its shape is refused at the field the server names', () => {
  expect(refused).toHaveLength(34);
  for (const [line, field, reason, schema, body] of refused) {
    // The reason is the server's word and is never compared with the
    // contract, which has no such word. This holds a row to one of the six
    // the server answers with, and says nothing about the contract.
    expect([
      'required',
      'format',
      'type',
      'range',
      'unknown',
      'BAD_REQUEST',
    ]).toContain(reason);
    expect([line, faults(schema, body)]).toStrictEqual([line, [field]]);
  }
});

test('D08 a draft request the server applies is taken, and so is one only the server can refuse', () => {
  expect(taken).toHaveLength(9);
  for (const [line, , schema, body] of taken) {
    expect([line, faults(schema, body)]).toStrictEqual([line, []]);
    expect(schema.parse(body)).toStrictEqual(body);
  }
  expect(
    taken.filter(([, outcome]) => outcome.startsWith('server only')),
  ).toHaveLength(3);
});

test("D08 the answers of the server's own draft tests parse to what the server wrote", () => {
  expect(answered).toHaveLength(11);
  for (const [line, schema, sent, kept] of answered)
    expect([line, schema.parse(sent)]).toStrictEqual([line, kept]);
});

// Every request ----------------------------------------------------------------

test('D08 each draft request parses to exactly itself, with the keys it must have and no other', () => {
  for (const [schema, request, keys] of requests) {
    expect(schema.parse(request)).toStrictEqual(request);
    expect(Object.keys(request).sort()).toStrictEqual([...keys].sort());
  }
});

test('D08 a draft request refuses an unknown key, and anything but an object', () => {
  for (const [schema, request] of requests) {
    expect(faults(schema, { ...request, added: true })).toStrictEqual([
      'added',
    ]);
    for (const body of [null, [], 'request', 5])
      expect(faults(schema, body)).toStrictEqual(['']);
  }
});

test('D08 a draft request missing a key is refused, and so is a null where a value must be', () => {
  for (const [schema, request, keys, unknowns] of requests)
    for (const key of keys) {
      expect(faults(schema, without(request, key))).toStrictEqual([key]);
      // The two keys an opening may send as null have their own test below.
      if (!unknowns.includes(key))
        expect(faults(schema, { ...request, [key]: null })).toStrictEqual([
          key,
        ]);
    }
});

test('D08 every draft command carries the key of its receipt, a UUID', () => {
  expect(commands).toHaveLength(5);
  for (const [schema, request] of commands) {
    const keyed = (idempotencyKey: unknown) =>
      faults(schema, { ...request, idempotencyKey });
    expect(keyed(lettered)).toStrictEqual([]);
    expect(keyed(lettered.toUpperCase())).toStrictEqual([]);
    for (const malformed of [
      'example-key',
      sendKey.slice(1),
      `${sendKey}0`,
      sendKey.replace(/-/g, ''),
      `{${sendKey}}`,
      '',
      5,
    ])
      expect(keyed(malformed)).toStrictEqual(['idempotencyKey']);
  }
});

test('D08 every draft command says when it was first sent, as a UTC moment', () => {
  for (const [schema, request] of commands) {
    const sent = (issuedAt: unknown) =>
      faults(schema, { ...request, issuedAt });
    // No decimals, one, and the six the server writes.
    for (const moment of ['2026-12-22T06:30:00Z', '2026-12-22T06:30:00.5Z', at])
      expect(sent(moment)).toStrictEqual([]);
    for (const moment of [
      '2026-12-22T14:30:00+08:00',
      '2026-12-22T06:30:00',
      '2026-12-22 06:30:00Z',
      '2026-12-22',
      '2026-02-30T06:30:00Z',
      '',
      1798000000000,
    ])
      expect(sent(moment)).toStrictEqual(['issuedAt']);
  }
});

test('D08 a draft read is not a command: it carries no key and no send time', () => {
  expect(
    faults(getDraftRequestSchema, { ...reading, ...command }).sort(),
  ).toStrictEqual(['idempotencyKey', 'issuedAt']);
});

test('D08 a draft is saved, discarded and submitted at a whole version from 1 to 2,147,483,647', () => {
  for (const [schema, request] of versions) {
    const expecting = (expectedEditVersion: unknown) =>
      faults(schema, { ...request, expectedEditVersion });
    for (const version of [1, 2, 2_147_483_647])
      expect(expecting(version)).toStrictEqual([]);
    for (const version of [0, -1, 2_147_483_648, 1.5, '1', true])
      expect(expecting(version)).toStrictEqual(['expectedEditVersion']);
  }
});

test('D08 an ID in a draft request or answer is a UUID in either case, kept as it was sent', () => {
  const upper = lettered.toUpperCase();
  expect(upper).not.toBe(lettered);
  for (const [schema, value, keys] of ids)
    for (const key of keys) {
      for (const sent of [lettered, upper])
        expect(schema.parse({ ...value, [key]: sent })).toMatchObject({
          [key]: sent,
        });
      for (const malformed of ['203', 203, lettered.replace(/-/g, ''), ''])
        expect(faults(schema, { ...value, [key]: malformed })).toStrictEqual([
          key,
        ]);
    }
});

// open_draft_v1 ----------------------------------------------------------------

test('D08 a draft starts from nothing only where nothing is published', () => {
  const opening = (
    sourceRevisionId: unknown,
    expectedPublishedRevisionId: unknown,
  ) =>
    faults(openDraftRequestSchema, {
      ...starting,
      sourceRevisionId,
      expectedPublishedRevisionId,
    });
  // An empty draft of a place that was never published.
  expect(opening(null, null)).toStrictEqual([]);
  // A copy of the published revision, or of a rejected one that started from
  // it. Which of them a source is, only the server knows.
  expect(opening(publishedId, publishedId)).toStrictEqual([]);
  expect(opening(rejectedId, publishedId)).toStrictEqual([]);
  // A place that was never published may start from its own rejected first
  // revision.
  expect(opening(rejectedId, null)).toStrictEqual([]);
  // A published place never starts from nothing. It is the one rule that
  // ties two keys together: one fault, at the key the server names when it
  // answers {"sourceRevisionId": "required"} (007 lines 407 to 411).
  expect(opening(null, publishedId)).toStrictEqual(['sourceRevisionId']);
});

test('D08 the rule of an opening is silent beside another fault, as the server reports the first it meets', () => {
  // The server checks the keys and the form of every field (007 lines 373 to
  // 393) before it asks where the draft starts from (lines 407 to 411). Each
  // of these has no source and expects a published revision, and each has one
  // fault, which is not that rule.
  const beside = [
    // An expected revision that is no ID. The server answers
    // {"expectedPublishedRevisionId": "format"}.
    { ...starting, expectedPublishedRevisionId: '206' },
    // The body of line 1420 with a key nobody knows. The server answers
    // {"authorId": "unknown"}.
    { ...tests.open(104, null, 206), authorId: tests.id(1) },
  ];
  expect(
    beside.map((body) => faults(openDraftRequestSchema, body)),
  ).toStrictEqual([['expectedPublishedRevisionId'], ['authorId']]);
});

test('D08 an opening sends its source and the published revision it expects, even as null', () => {
  const openings = [
    starting,
    copying,
    { ...copying, sourceRevisionId: rejectedId },
    { ...copying, expectedPublishedRevisionId: null },
  ];
  for (const request of openings) {
    expect(faults(openDraftRequestSchema, request)).toStrictEqual([]);
    for (const key of openUnknowns)
      expect(
        faults(openDraftRequestSchema, without(request, key)),
      ).toStrictEqual([key]);
  }
});

// The listing ------------------------------------------------------------------

test('D08 a save carries a whole listing, which the listing contract checks', () => {
  expect(saveDraftRequestSchema.parse(saving)).toStrictEqual(saving);
  const found = faults(saveDraftRequestSchema, {
    ...saving,
    content: without(blank, 'photos'),
  });
  expect(found).not.toStrictEqual([]);
  for (const path of found) expect(path).toMatch(/^content\./);
});

test('D08 a draft is read with its listing, checked as stored and kept without contact', () => {
  for (const listing of [empty, falls]) {
    // A fixture against itself, kept because the next expectation rests on
    // it: a listing is kept without contact only if it was sent with one.
    expect(asSent(listing).place.contact).toBeNull();
    expect(
      draftDataSchema.parse({ ...first, content: asSent(listing) }),
    ).toStrictEqual({ ...first, content: listing });
  }
  const found = faults(draftDataSchema, {
    ...first,
    content: without(asSent(falls), 'photos'),
  });
  expect(found).not.toStrictEqual([]);
  for (const path of found) expect(path).toMatch(/^content\./);
});

// Every answer -----------------------------------------------------------------

test('D08 each draft answer parses to exactly what the server wrote, a listing without its contact', () => {
  for (const [schema, sent, kept] of answers)
    expect(schema.parse(sent)).toStrictEqual(kept);
});

test('D08 a key the server adds later is dropped from a draft answer', () => {
  for (const [schema, sent, kept] of answers)
    expect(schema.parse({ ...sent, added: true })).toStrictEqual(kept);
});

test('D08 a draft answer states every key, and only an unknown may be null', () => {
  for (const [schema, sent, , unknowns] of answers)
    for (const key of Object.keys(sent)) {
      expect(faults(schema, without(sent, key))).toStrictEqual([key]);
      expect(faults(schema, { ...sent, [key]: null })).toStrictEqual(
        unknowns.includes(key) ? [] : [key],
      );
    }
});

test('D08 a moment in a draft answer is a UTC moment as the server writes it', () => {
  for (const [schema, value, keys] of moments)
    for (const key of keys) {
      expect(faults(schema, { ...value, [key]: later })).toStrictEqual([]);
      for (const moment of [
        '2026-12-01T12:05:06+08:00',
        '2026-12-01 04:05:06Z',
        '2026-12-01',
        '',
        1798000000000,
      ])
        expect(faults(schema, { ...value, [key]: moment })).toStrictEqual([
          key,
        ]);
    }
});

// get_draft_v1 -----------------------------------------------------------------

test('D08 a revision is read in any of its five states, at a whole version from 1', () => {
  const stated = (status: unknown) =>
    faults(draftDataSchema, { ...sentReview, status });
  for (const status of statuses) expect(stated(status)).toStrictEqual([]);
  for (const status of ['archived', 'discarded', 'Draft', '', 5])
    expect(stated(status)).toStrictEqual(['status']);

  const atVersion = (editVersion: unknown) =>
    faults(draftDataSchema, { ...sentReview, editVersion });
  for (const editVersion of [1, 2, 2_147_483_647])
    expect(atVersion(editVersion)).toStrictEqual([]);
  for (const editVersion of [0, 2_147_483_648, 1.5, '1'])
    expect(atVersion(editVersion)).toStrictEqual(['editVersion']);
});

test('D08 nothing ties the state of a revision to its feedback or to its two times', () => {
  // The table has no CHECK across those columns, so the contract has no rule
  // across the keys: every state reads with all of them known and with none.
  for (const status of statuses)
    for (const state of [rejected, first])
      expect(
        faults(draftDataSchema, {
          ...state,
          status,
          content: asSent(empty),
        }),
      ).toStrictEqual([]);
});

test('D08 feedback on a revision is 1 to 2000 characters as the server counts them, kept as it was sent', () => {
  expect(emoji).toHaveLength(2);
  const feedback = (ownerFeedback: unknown) =>
    faults(draftDataSchema, { ...sentReview, ownerFeedback });
  for (const text of ['a', 'a'.repeat(2000), emoji.repeat(2000)])
    expect(feedback(text)).toStrictEqual([]);
  for (const text of ['', 'a'.repeat(2001), emoji.repeat(2001), 5])
    expect(feedback(text)).toStrictEqual(['ownerFeedback']);
  // Never trimmed: a space at its end and its line breaks stay.
  const untidy = ' Example feedback.\r\n\tAdd the entrance fee. ';
  expect(
    draftDataSchema.parse({ ...sentReview, ownerFeedback: untidy }),
  ).toStrictEqual({ ...review, ownerFeedback: untidy });
});

// open_draft_v1, save_draft_v1, discard_draft_v1 and submit_revision_v1 ---------

test('D08 a new draft is at version 1', () => {
  const atVersion = (editVersion: unknown) =>
    faults(openDraftDataSchema, { ...opened, editVersion });
  expect(atVersion(1)).toStrictEqual([]);
  for (const editVersion of [2, 0, 1.5, '1'])
    expect(atVersion(editVersion)).toStrictEqual(['editVersion']);
});

test('D08 a save answers with the version after the one it expected, so from 2', () => {
  const atVersion = (editVersion: unknown) =>
    faults(saveDraftDataSchema, { ...saved, editVersion });
  for (const editVersion of [2, 3, 2_147_483_647])
    expect(atVersion(editVersion)).toStrictEqual([]);
  for (const editVersion of [1, 0, 2_147_483_648, 2.5, '2'])
    expect(atVersion(editVersion)).toStrictEqual(['editVersion']);
});

test('D08 a discarded draft is discarded and nothing else', () => {
  const stated = (status: unknown) =>
    faults(discardDraftDataSchema, { ...discarded, status });
  expect(stated('discarded')).toStrictEqual([]);
  for (const status of ['draft', 'submitted', 'Discarded', '', true])
    expect(stated(status)).toStrictEqual(['status']);
});

test('D08 a submitted revision is submitted, at the version it was sent at and with its time', () => {
  const stated = (status: unknown) =>
    faults(submitRevisionDataSchema, { ...submitted, status });
  expect(stated('submitted')).toStrictEqual([]);
  for (const status of ['draft', 'discarded', 'published', '', true])
    expect(stated(status)).toStrictEqual(['status']);

  // The version the sender expected, unchanged: from 1.
  const atVersion = (editVersion: unknown) =>
    faults(submitRevisionDataSchema, { ...submitted, editVersion });
  for (const editVersion of [1, 2, 2_147_483_647])
    expect(atVersion(editVersion)).toStrictEqual([]);
  for (const editVersion of [0, 2_147_483_648, 1.5, '2'])
    expect(atVersion(editVersion)).toStrictEqual(['editVersion']);

  expect(
    accepts(submitRevisionDataSchema, { ...submitted, submittedAt: later }),
  ).toBe(true);
  expect(
    accepts(submitRevisionDataSchema, { ...submitted, submittedAt: null }),
  ).toBe(false);
});

// The size of a save -----------------------------------------------------------
//
// The server refuses a save whose request is over 524,288 bytes in the text
// Postgres prints for it (007 lines 808 to 811). By the Postgres
// documentation jsonb prints one space after every colon and every comma
// between keys, values and items, and orders the keys of an object its own
// way, which changes no length while no key stands twice in an object:
// JSON.stringify writes none twice. An empty object and an empty list are
// counted as {} and []. None of the SQL has run on this PC. The contract
// counts that text. So do the sizes below, each counted by hand from the text
// JSON.stringify writes. A number the server prints longer than
// JSON.stringify does is counted as JSON.stringify writes it, here and in the
// contract: one test below holds such a number.

type Route = SaveDraftRequest['content']['routes'][number];
type Leg = Route['legs'][number];

const limit = 524_288;

// The compact JSON text of a request in UTF-8, measured by Node and not by
// the contract.
const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value));

// The colons and commas the server writes a space after. The contract finds
// them in the text. This walks the value: an object of n keys has n colons
// and n - 1 commas, a list of n items has n - 1 commas, and what they hold is
// added. A text has none, whatever is written in it.
const separators = (value: unknown): number => {
  if (typeof value !== 'object' || value === null) return 0;
  const held: unknown[] = Object.values(value);
  const own = Array.isArray(value) ? held.length - 1 : 2 * held.length - 1;
  return held.reduce<number>(
    (sum, item) => sum + separators(item),
    Math.max(own, 0),
  );
};

// A request as the server measures it, and in both measures: compact, then
// the server's. This is the tests' own count. It checks a fixture against the
// number worked out for it by hand, and never says what the contract should
// answer.
const atServer = (value: unknown) => bytes(value) + separators(value);
const measured = (value: unknown) => [bytes(value), atServer(value)];

// The faults of a save as Zod states them: the kind of each, its place, and
// the mark the contract gave it, if any.
const issuesOf = (value: unknown) => {
  const result = saveDraftRequestSchema.safeParse(value);
  return (result.error?.issues ?? []).map((issue) => ({
    code: issue.code,
    path: issue.path,
    params: issue.code === 'custom' ? issue.params : undefined,
  }));
};

// The one fault of a save that is too large: at the request itself, as the
// server's TOO_LARGE names no field, and marked with the server's code.
const tooLarge = { code: 'custom', path: [], params: { code: 'TOO_LARGE' } };

const series = <T>(count: number, make: (n: number) => T) =>
  Array.from({ length: count }, (_, index) => make(index + 1));
const copies = <T>(count: number, item: T) => series(count, () => item);

// A note holds 2,000 characters at most.
const letters = (count: number, letter = 'a') => letter.repeat(count);
const full = letters(2000);

// A leg with nothing known but its two notes, and a route with nothing known
// but its legs.
const leg = (
  operatingNotes: string | null,
  transferNotes: string | null,
): Leg => ({
  mode: 'walk',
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
  operatingNotes,
  transferNotes,
});
const route = (n: number, legs: Leg[]): Route => ({
  routeId: tests.id(800 + n),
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
  legs,
});
// The smallest save, and these routes.
const savingRoutes = (routes: Route[]): SaveDraftRequest => ({
  ...saving,
  content: { ...blank, routes },
});
// Routes of twenty legs, the most a route has, with both notes of every leg
// full.
const fullRoutes = (count: number) =>
  series(count, (n) => route(n, copies(20, leg(full, full))));

// Counted by hand, and pinned by the tests below.
//
// The smallest save, `saving`, is 500 bytes of compact text:
//   182  the request around its content: five keys, two IDs of 36
//        characters, a moment of 24 and the version 1
//    58  content around its place: five keys and four empty lists
//   131  the place around its area: nine keys, eight of them null
//   129  the area: six keys, all null
// It has 46 colons and commas outside its text: 5 and 4 in the request, 5 and
// 4 in content, 9 and 8 in the place, 6 and 5 in the area. So the server
// measures it at 546.
//
// A leg is 277 bytes around its two notes, with 32 colons and commas: 13 and
// 12 of its own, 4 and 3 in its fare. A note of 2,000 letters is 2,002 bytes
// in its quotes, so a leg with both notes full is 4,281 bytes.
//
// A route is 324 bytes around its legs, with 31 colons and commas: 13 and 12
// of its own, 2 and 1 in each of its two ends. Twenty full legs stand in a
// list of 2 brackets and 19 commas, so a full route is
// 324 + 2 + 20 x 4,281 + 19 = 85,965 bytes, with 31 + 20 x 32 + 19 = 690
// colons and commas.
//
// k full routes take the place of the empty list, with k - 1 commas between
// them: a save of 500 + 85,965k + (k - 1) bytes, with 46 + 690k + (k - 1)
// colons and commas.

// A save that lands on a byte: six full routes and a seventh of one leg,
// whose notes are the given text and this many letters. By hand, for a text
// that JSON writes in s bytes between its quotes, and f letters: the seventh
// route is 324 + 2 + 277 + (s + 2) + (f + 2) = 607 + s + f bytes, with
// 31 + 32 = 63 colons and commas, and the seven have 6 commas between them.
// So the save is 500 + 6 x 85,965 + 607 + s + f + 6 = 516,903 + s + f bytes,
// with 46 + 6 x 690 + 63 + 6 = 4,255 colons and commas: 521,158 + s + f as
// the server measures it. A text of 1,200 bytes and 1,930 letters land on the
// limit: 520,033 bytes, and 524,288 at the server.
const landing = (sample: string, fill: number) =>
  savingRoutes([...fullRoutes(6), route(7, [leg(sample, letters(fill))])]);

// 1,200 bytes of text each, in characters of one, two, three and four bytes:
// a letter, ñ, the peso sign and an emoji. Then the edges of each length in
// UTF-8: U+0080 and U+07FF are the first and the last code point of two
// bytes, U+0800 and U+FFFF of three, and U+10000 is the first of four.
// U+007F, the last of one, is no sample: a note may not hold it.
const samples: [string, string][] = [
  ['letters', letters(1200)],
  ['U+00F1', letters(600, 'ñ')],
  ['U+20B1', letters(400, '₱')],
  ['U+1F600', letters(300, emoji)],
  ['U+0080', letters(600, '\u0080')],
  ['U+07FF', letters(600, '\u07FF')],
  ['U+0800', letters(400, '\u0800')],
  ['U+FFFF', letters(400, '\uFFFF')],
  ['U+10000', letters(300, '\u{10000}')],
];

test('D08 the size limit of a save is the 512 KiB of the server', () => {
  // 512 x 1,024, the number at 007 line 809.
  expect(maxSaveBytes).toBe(524_288);
});

test("D08 the tests' own count agrees with the count by hand on the smallest save: 500 bytes of compact text, and 546 with a byte more for each colon and comma", () => {
  // The count by hand above against the count of these tests. Every size
  // below rests on the two agreeing.
  expect(measured(saving)).toStrictEqual([500, 546]);
});

test('D08 a save of exactly 524,288 bytes as the server measures it is taken, and one byte more is refused', () => {
  for (const [label, sample] of samples) {
    const exact = landing(sample, 1930);
    const over = landing(sample, 1931);
    // The two fixtures against their count by hand: the answers below rest
    // on it.
    expect([label, measured(exact), measured(over)]).toStrictEqual([
      label,
      [520_033, 524_288],
      [520_034, 524_289],
    ]);
    expect([label, issuesOf(exact)]).toStrictEqual([label, []]);
    expect(saveDraftRequestSchema.parse(exact)).toStrictEqual(exact);
    expect([label, issuesOf(over)]).toStrictEqual([label, [tooLarge]]);
  }
});

test('D08 a save that fits the limit as compact text and not as the server measures it is refused', () => {
  // The largest save the compact text lets through: six full routes and a
  // seventh of two legs, one full and one with notes of 1,200 and 1,903
  // letters. Its bytes: 516,295 for the save of six, a comma, 324 + 2 around
  // the two legs, 4,281, a comma and 277 + 1,202 + 1,905 make 524,288. Its
  // colons and commas: 4,191 for the save of six, 1, 31, 1 and 2 x 32 make
  // 4,288. So the server measures 528,576 and answers TOO_LARGE.
  const fitting = savingRoutes([
    ...fullRoutes(6),
    route(7, [leg(full, full), leg(letters(1200), letters(1903))]),
  ]);
  expect(measured(fitting)).toStrictEqual([524_288, 528_576]);
  expect(issuesOf(fitting)).toStrictEqual([tooLarge]);
});

test('D08 inside a text nothing counts twice: its colons, commas, quotes and backslashes add their bytes alone', () => {
  // A quote, a colon, a comma and a backslash, 200 times. JSON writes a
  // backslash before a quote and before a backslash, so the 800 characters
  // are 200 x 6 = 1,200 bytes, and the note ends in a backslash, which does
  // not escape the quote that closes it. The server writes no space inside a
  // text, so this is the save counted above: 1,930 letters land on the limit.
  const marks = '":,\\'.repeat(200);
  const exact = landing(marks, 1930);
  expect(measured(exact)).toStrictEqual([520_033, 524_288]);
  expect(issuesOf(exact)).toStrictEqual([]);
  expect(saveDraftRequestSchema.parse(exact)).toStrictEqual(exact);
  const over = landing(marks, 1931);
  expect(measured(over)).toStrictEqual([520_034, 524_289]);
  expect(issuesOf(over)).toStrictEqual([tooLarge]);
});

test('D08 outside a text only colons and commas count twice: the digits, the point and the minus sign of a number, true and false add their bytes alone', () => {
  // The save that lands on a byte, 516,903 + s + f bytes with 4,255 colons
  // and commas, with values where it had nulls: outside its texts it now
  // holds a minus sign, a decimal point, every digit, true and false. Each
  // value by hand, as the text JSON.stringify writes.
  //
  // In the one leg of the seventh route, a free walk. A point is 26 bytes
  // around its two numbers, with 3 colons and commas: two braces, its keys
  // in their quotes, 10 and 11, two colons and a comma.
  //    34  fromPoint: a point of -0.25 and 0.5, 5 and 3 bytes
  //    34  toPoint: a point of 0.75 and -0.5, 4 and 4 bytes
  //     4  meters: 3460
  //     2  travelMinutes: 89
  //     1  waitMinutes: 0
  //     1  effort: 2
  //     2  the two ends of the fare: 0 and 0
  //     8  the basis of the fare: "person"
  // That is 86 bytes where nine nulls were 36, so 50 more, with the 6 colons
  // and commas of the two points.
  //
  // In the place, its hours: six days open and the seventh closed.
  //    36  around the days: two braces, the keys in their quotes, 10 and 6,
  //        "Asia/Manila", 13, two colons, a comma and two brackets
  //     6  the commas between the seven days
  //   348  six open days of 58 each. 31 around the span: two braces, the
  //        keys, 8 and 11, false, two colons, a comma and two brackets. 27
  //        for the span: two braces, the keys, 7 and 8, 480 and 1020, two
  //        colons and a comma
  //    30  the closed day: as an open one around its span, with true for
  //        false
  // That is 420 bytes where a null was, so 416 more, with 48 colons and
  // commas: 3 around the days, 6 between them, 6 in each open day and 3 in
  // the closed one.
  //
  // In the list of prices, which was empty, one price: a guide, optional, at
  // a fee nobody knows.
  //     2  its braces
  //   118  its eleven keys in their quotes: 9, 9, 6, 7, 19, 19, 7, 14, 10,
  //        11 and 7
  //    21  eleven colons and ten commas
  //    84  an ID of 36 characters in its quotes, "guide" and "Guide", 7
  //        each, true, and seven nulls
  // That is 225 bytes more, with 21 colons and commas.
  //
  // So the save is 516,903 + 50 + 416 + 225 + s + f = 517,594 + s + f bytes,
  // with 4,255 + 6 + 48 + 21 = 4,330 colons and commas: 521,924 + s + f as
  // the server measures it. A text of 1,200 bytes and 1,164 letters land on
  // the limit: 519,958 bytes, and 524,288 at the server.
  const counted = (fill: number): SaveDraftRequest => ({
    ...saving,
    content: {
      ...blank,
      place: {
        ...blank.place,
        hours: {
          timezone: 'Asia/Manila',
          days: [
            ...copies(6, {
              closed: false,
              intervals: [{ opens: 480, closes: 1020 }],
            }),
            { closed: true, intervals: [] },
          ],
        },
      },
      routes: [
        ...fullRoutes(6),
        route(7, [
          {
            ...leg(letters(1200), letters(fill)),
            fromPoint: { latitude: -0.25, longitude: 0.5 },
            toPoint: { latitude: 0.75, longitude: -0.5 },
            meters: 3460,
            travelMinutes: 89,
            waitMinutes: 0,
            effort: 2,
            fare: {
              minCentavos: 0,
              maxCentavos: 0,
              basis: 'person',
              coversPeople: null,
            },
          },
        ]),
      ],
      prices: [
        {
          priceId: tests.id(401),
          routeId: null,
          kind: 'guide',
          label: 'Guide',
          amountMinCentavos: null,
          amountMaxCentavos: null,
          basis: null,
          coversPeople: null,
          optional: true,
          unitLabel: null,
          notes: null,
        },
      ],
    },
  });
  const exact = counted(1164);
  expect(measured(exact)).toStrictEqual([519_958, 524_288]);
  expect(issuesOf(exact)).toStrictEqual([]);
  expect(saveDraftRequestSchema.parse(exact)).toStrictEqual(exact);
  // One letter more in a note, and it is one byte over the limit.
  const over = counted(1165);
  expect(measured(over)).toStrictEqual([519_959, 524_289]);
  expect(issuesOf(over)).toStrictEqual([tooLarge]);
});

test('D08 a listing within every count and every length can still be too large, and is refused', () => {
  // Six routes of twenty legs, every note at its 2,000 letters:
  // 500 + 6 x 85,965 + 5 = 516,295 bytes, with 46 + 6 x 690 + 5 = 4,191
  // colons and commas.
  const heavy = savingRoutes(fullRoutes(6));
  expect(measured(heavy)).toStrictEqual([516_295, 520_486]);
  expect(issuesOf(heavy)).toStrictEqual([]);
  // The eight routes a listing may have, as full: no list is too long and no
  // text, and the whole is. 500 + 8 x 85,965 + 7 = 688,227 bytes, with
  // 46 + 8 x 690 + 7 = 5,573 colons and commas.
  const heaviest = savingRoutes(fullRoutes(8));
  expect(measured(heaviest)).toStrictEqual([688_227, 693_800]);
  expect(issuesOf(heaviest)).toStrictEqual([tooLarge]);
});

test('D08 the size of a save is counted in bytes: notes of emoji are too large where as many letters are not', () => {
  expect(emoji).toHaveLength(2);
  expect(Buffer.byteLength(emoji)).toBe(4);
  // Eighty notes of 2,000 characters each, in two routes of twenty legs. Of
  // letters: 500 + 2 x 85,965 + 1 = 172,431 bytes, with
  // 46 + 2 x 690 + 1 = 1,427 colons and commas.
  const noted = (note: string) =>
    savingRoutes(series(2, (n) => route(n, copies(20, leg(note, note)))));
  const plain = noted(letters(2000));
  expect(measured(plain)).toStrictEqual([172_431, 173_858]);
  expect(issuesOf(plain)).toStrictEqual([]);

  // Of emoji: three bytes more for each of the 160,000, so 480,000 more.
  const smiling = noted(letters(2000, emoji));
  expect(measured(smiling)).toStrictEqual([652_431, 653_858]);
  // Counted one byte short for each emoji, the same save would be 493,858 and
  // pass.
  expect(issuesOf(smiling)).toStrictEqual([tooLarge]);
});

test('D08 a save that is too large is told apart from every other fault of a save', () => {
  // The other rule on a whole part of a save: a fee names a route of the same
  // listing. A toll of a route the listing does not have is one fault of the
  // listing, at content or inside it: where exactly is for
  // draft-content.test.ts to check.
  const stray: SaveDraftRequest = {
    ...saving,
    content: {
      ...blank,
      prices: [
        {
          priceId: tests.id(401),
          routeId: tests.id(301),
          kind: 'toll',
          label: 'Toll',
          amountMinCentavos: null,
          amountMaxCentavos: null,
          basis: null,
          coversPeople: null,
          optional: false,
          unitLabel: null,
          notes: null,
        },
      ],
    },
  };
  expect(issuesOf(stray).map((issue) => issue.path[0])).toStrictEqual([
    'content',
  ]);
  // A save that is too large is reported at the request itself, as the
  // server's TOO_LARGE names no field, and it carries the server's code.
  expect(issuesOf(savingRoutes(fullRoutes(8)))).toStrictEqual([
    { code: 'custom', path: [], params: { code: 'TOO_LARGE' } },
  ]);
  // Two other faults stand at the request itself: a key nobody knows, and a
  // body that is no object. Neither is a rule of the contract's own, and
  // neither carries a code.
  expect(issuesOf({ ...saving, force: true })).toStrictEqual([
    { code: 'unrecognized_keys', path: [], params: undefined },
  ]);
  expect(issuesOf(null)).toStrictEqual([
    { code: 'invalid_type', path: [], params: undefined },
  ]);
});

test('D08 a save that is too large and has a fault of its own reports that fault alone', () => {
  // The server answers the first five with TOO_LARGE: it checks unknown keys,
  // then the size, then the fields (007 lines 806 to 827). The contract names
  // the field. The key nobody knows is named by both.
  const heaviest = savingRoutes(fullRoutes(8));
  const faulty: [Record<string, unknown>, string][] = [
    [without(heaviest, 'revisionId'), 'revisionId'],
    [{ ...heaviest, revisionId: '203' }, 'revisionId'],
    [{ ...heaviest, expectedEditVersion: '1' }, 'expectedEditVersion'],
    [{ ...heaviest, expectedEditVersion: 0 }, 'expectedEditVersion'],
    [{ ...heaviest, issuedAt: '2026-12-22' }, 'issuedAt'],
    [{ ...heaviest, force: true }, 'force'],
  ];
  for (const [request, fault] of faulty) {
    // A fixture against the limit, kept because the next expectation rests on
    // it: a fault reported alone shows nothing unless the save, fault and
    // all, is still too large.
    expect(atServer(request)).toBeGreaterThan(limit);
    expect(faults(saveDraftRequestSchema, request)).toStrictEqual([fault]);
  }

  // A fault inside the listing is reported where it is, and no size beside
  // it. This fixture is held against the limit first, for the same reason.
  const broken = { ...heaviest, content: without(heaviest.content, 'photos') };
  expect(atServer(broken)).toBeGreaterThan(limit);
  const found = faults(saveDraftRequestSchema, broken);
  expect(found).not.toStrictEqual([]);
  for (const path of found) expect(path).toMatch(/^content\./);
});

test("D08 a description of 530,000 letters, as in the server's own test of a save too large, is refused for its length, and the size of the save is not asked", () => {
  // Line 299: a description of 530,000 letters, which the server answers with
  // TOO_LARGE before it reads the listing. Here the listing contract refuses
  // the description, and the size is not asked.
  const request = tests.save(
    203,
    { ...blank, place: { ...blank.place, description: letters(530_000, 'd') } },
    1,
  );
  // The smallest save with three more decimals in its send time and, where a
  // null was, 530,000 letters in their quotes: 500 + 3 + 530,002 - 4 =
  // 530,501 bytes, with the same 46 colons and commas. The listing the SQL
  // sends around the description is larger still.
  expect(measured(request)).toStrictEqual([530_501, 530_547]);
  const found = faults(saveDraftRequestSchema, request);
  expect(found).not.toStrictEqual([]);
  for (const path of found) expect(path).toMatch(/^content\./);
});

test('D08 a save is measured as it is kept, after its text is trimmed', () => {
  // The spaces a person left around a note are not part of what the contract
  // keeps. A caller sends on what parse returns: that is the text measured.
  // 250 spaces on each side of 1,200 letters are 500 bytes more as typed than
  // as kept, so the save that lands on the limit is typed at 524,788.
  const spaced = `${' '.repeat(250)}${letters(1200)}${' '.repeat(250)}`;
  const typed = landing(spaced, 1930);
  expect(measured(typed)).toStrictEqual([520_533, 524_788]);
  expect(issuesOf(typed)).toStrictEqual([]);
  const kept = saveDraftRequestSchema.parse(typed);
  expect(measured(kept)).toStrictEqual([520_033, 524_288]);

  // One letter more, and it is kept one byte over the limit.
  const longer = landing(spaced, 1931);
  expect(measured(longer)).toStrictEqual([520_534, 524_789]);
  expect(issuesOf(longer)).toStrictEqual([tooLarge]);
});

test('D08 the contract takes a save on the limit that holds a latitude of 1e-7, counted as it is written: the stated limit of the measure, not a rule', () => {
  // The save that lands on a byte, with a point where the place had no
  // location. {"latitude":1e-7,"longitude":0} is 31 bytes, with 3 colons and
  // commas: two braces, its keys in their quotes, 10 and 11, two colons, a
  // comma, 4 for 1e-7 and 1 for 0. It stands where a null of 4 bytes stood,
  // so the save is 516,903 + 27 + s + f = 516,930 + s + f bytes, with
  // 4,255 + 3 = 4,258 colons and commas: 521,188 + s + f as the contract and
  // these tests count it. A text of 1,200 bytes and 1,900 letters land on the
  // limit: 520,030 bytes, and 524,288 by that count.
  const pointed = (fill: number): SaveDraftRequest => {
    const plain = landing(letters(1200), fill);
    return {
      ...plain,
      content: {
        ...plain.content,
        place: {
          ...plain.content.place,
          location: { latitude: 1e-7, longitude: 0 },
        },
      },
    };
  };
  const exact = pointed(1900);
  expect(measured(exact)).toStrictEqual([520_030, 524_288]);
  // The server would count more. By the Postgres documentation jsonb prints
  // a number without the exponent it was entered with: 1e-7, 4 bytes here, is
  // 0.0000001 there, 9 bytes. So the server would measure 5 more, 524,293,
  // and answer TOO_LARGE. The contract takes the save. That is the limit the
  // contract states for its measure, and not a rule: a count that followed
  // the server for such a number would refuse this save, and this test would
  // change with it.
  expect(issuesOf(exact)).toStrictEqual([]);
  expect(saveDraftRequestSchema.parse(exact)).toStrictEqual(exact);
  // The number is counted at the 4 bytes it is written in, and no fewer: one
  // letter more in a note is refused.
  const over = pointed(1901);
  expect(measured(over)).toStrictEqual([520_031, 524_289]);
  expect(issuesOf(over)).toStrictEqual([tooLarge]);
});
