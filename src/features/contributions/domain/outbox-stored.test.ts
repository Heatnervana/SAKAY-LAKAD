import { apiErrorCodes } from '@contracts/api-envelope';

import {
  abandon,
  cancel,
  clearDone,
  enqueueSave,
  enqueueSubmit,
  markSending,
  maxRetries,
  nextToSend,
  recover,
  resume,
  settle,
  type Outbox,
  type OutboxEntry,
  type PauseReason,
  type SendProblem,
  type SendResult,
} from './outbox';
import {
  outboxFromText,
  outboxToText,
  storedOutboxVersion,
} from './outbox-stored';

const revisionA = '00000000-0000-4000-8000-0000000000a1';
const revisionB = '00000000-0000-4000-8000-0000000000a2';
const revisionC = '00000000-0000-4000-8000-0000000000a3';
const revisionD = '00000000-0000-4000-8000-0000000000a4';
const unknownRevision = '00000000-0000-4000-8000-0000000000a5';
const saveKeyA = '00000000-0000-4000-8000-0000000000b1';
const submitKeyA = '00000000-0000-4000-8000-0000000000b2';
const saveKeyB = '00000000-0000-4000-8000-0000000000b3';
const submitKeyB = '00000000-0000-4000-8000-0000000000b4';
const saveKeyC = '00000000-0000-4000-8000-0000000000b5';
const saveKeyD = '00000000-0000-4000-8000-0000000000b6';
const laterSaveKey = '00000000-0000-4000-8000-0000000000b7';
const issuedAt = '2026-12-22T01:30:00.000Z';
const submittedAt = '2026-12-22T01:30:07.412Z';
// 2026-12-22T01:30:00Z in epoch milliseconds, and eleven seconds after it.
const queuedAt = 1_797_903_000_000;
const retryAt = 1_797_903_011_000;

// Stands in for a listing. The outbox carries it and never reads inside it.
const listing = () => ({
  place: { name: 'Demo Falls' },
  legs: ['ride', 'walk'],
});

// A save and a submit as they are queued, written out by hand. `changes`
// names what has happened to the command since.
const save = (
  revisionId: string,
  idempotencyKey: string,
  changes: Partial<OutboxEntry> = {},
): OutboxEntry => ({
  operation: 'save',
  revisionId,
  idempotencyKey,
  issuedAt,
  expectedEditVersion: 3,
  content: listing(),
  status: 'waiting',
  retries: 0,
  notBefore: null,
  uncertain: false,
  pause: null,
  problem: null,
  receipt: null,
  ...changes,
});

const submit = (
  revisionId: string,
  idempotencyKey: string,
  changes: Partial<OutboxEntry> = {},
): OutboxEntry => ({
  operation: 'submit',
  revisionId,
  idempotencyKey,
  issuedAt,
  expectedEditVersion: null,
  content: null,
  status: 'blocked',
  retries: 0,
  notBefore: null,
  uncertain: false,
  pause: null,
  problem: null,
  receipt: null,
  ...changes,
});

// The base fixture: one outbox that holds every status at once and that the
// rules could have produced. Revision A was saved as version 4 and its submit
// now waits to leave. B's save went unanswered once, and its submit is still
// blocked behind it. C's save was refused as a conflict. D's save is being
// sent.
const base = (): OutboxEntry[] => [
  save(revisionA, saveKeyA, {
    status: 'done',
    receipt: { editVersion: 4, submittedAt: null },
  }),
  submit(revisionA, submitKeyA, { status: 'waiting', expectedEditVersion: 4 }),
  save(revisionB, saveKeyB, {
    expectedEditVersion: 7,
    retries: 1,
    notBefore: retryAt,
    uncertain: true,
    problem: { code: 'NO_ANSWER', fieldErrors: null },
  }),
  submit(revisionB, submitKeyB),
  save(revisionC, saveKeyC, {
    expectedEditVersion: 2,
    status: 'paused',
    pause: 'conflict',
    problem: {
      code: 'CONFLICT',
      fieldErrors: { 'content.place.name': 'changed' },
    },
  }),
  save(revisionD, saveKeyD, { expectedEditVersion: 1, status: 'sending' }),
];

const entryKeys = [
  'operation',
  'revisionId',
  'idempotencyKey',
  'issuedAt',
  'expectedEditVersion',
  'content',
  'status',
  'retries',
  'notBefore',
  'uncertain',
  'pause',
  'problem',
  'receipt',
] as const satisfies readonly (keyof OutboxEntry)[];

const pauseReasons: PauseReason[] = [
  'sign-in',
  'quota',
  'conflict',
  'denied',
  'rejected',
  'expired',
  'failed',
];

// What storage may hand back: any keys, any values.
type Loose = Record<string, unknown>;

// The base fixture as it is stored, after `change` has been made to its
// entries. `top` replaces or adds keys beside them. JSON leaves out a key
// whose value is undefined, which is how a row removes one.
function stored(change?: (entries: Loose[]) => void, top: Loose = {}): string {
  const entries: Loose[] = base().map((entry) => ({ ...entry }));
  change?.(entries);
  return JSON.stringify({ schemaVersion: 1, entries, ...top });
}

const withTop = (top: Loose) => stored(undefined, top);

const withEntry = (index: number, changes: Loose) =>
  stored((entries) => {
    entries[index] = { ...entries[index], ...changes };
  });

const withoutKey = (index: number, key: keyof OutboxEntry) =>
  withEntry(index, { [key]: undefined });

// The text of an outbox that holds one save and nothing else. It is written
// by hand, because outboxToText writes no outbox that would not read back.
const storedSave = (changes: Partial<OutboxEntry>) =>
  JSON.stringify({
    schemaVersion: 1,
    entries: [save(revisionA, saveKeyA, changes)],
  });

// Where a stored text does not fit, or 'ready' when it does.
const problemsOf = (text: string) => {
  const answer = outboxFromText(text);
  return answer.kind === 'ready' ? 'ready' : answer.problems;
};

// The sentence that every error of outboxToText starts with. The places
// follow it.
const notWritten = 'An outbox that would not read back is not written:';

// What stops an outbox from being written: the message of the TypeError, or
// 'written' when nothing does. An error of another kind is answered as it is,
// and so equals no message.
const refusalOf = (outbox: Outbox): unknown => {
  try {
    outboxToText(outbox);
    return 'written';
  } catch (error) {
    return error instanceof TypeError ? error.message : error;
  }
};

// What was done to the base fixture, the text that leaves, and the problems
// expected, each worked out by hand from the rules.
type Row = [what: string, text: string, problems: readonly string[] | 'ready'];

// The whole table is compared at once and each row carries its label, so a
// failure names every row that is wrong.
const expectRows = (rows: readonly Row[]) =>
  expect(rows.map(([what, text]) => [what, problemsOf(text)])).toStrictEqual(
    rows.map(([what, , problems]) => [what, problems]),
  );

// Freezes a value and everything inside it, so that any write throws.
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

// Every object and list inside a value, the value itself included.
function objectsIn(value: unknown, found = new Set<object>()): Set<object> {
  if (typeof value === 'object' && value !== null && !found.has(value)) {
    found.add(value);
    Object.values(value).forEach((inner) => objectsIn(inner, found));
  }
  return found;
}

test('D07 nothing stored yet reads as an empty outbox, and so does the text of one', () => {
  expect(outboxFromText(null)).toStrictEqual({ kind: 'ready', outbox: [] });
  expect(outboxToText([])).toBe('{"schemaVersion":1,"entries":[]}');
  expect(outboxFromText(outboxToText([]))).toStrictEqual({
    kind: 'ready',
    outbox: [],
  });
  expect(storedOutboxVersion).toBe(1);
});

test('D07 an outbox is stored as its entries, unchanged, under schema version 1', () => {
  const text = outboxToText(base());
  expect(JSON.parse(text)).toStrictEqual({ schemaVersion: 1, entries: base() });
  expect(text).toBe(JSON.stringify({ schemaVersion: 1, entries: base() }));
  // The rows below damage exactly the text that would be stored.
  expect(stored()).toBe(text);
});

test('D07 an outbox in every status reads back as it was stored, except that the command being sent waits again in doubt', () => {
  expect(base().map((entry) => entry.status)).toStrictEqual([
    'done',
    'waiting',
    'waiting',
    'blocked',
    'paused',
    'sending',
  ]);

  const recovered = base();
  recovered[5] = {
    ...recovered[5],
    status: 'waiting',
    uncertain: true,
    notBefore: null,
  };
  expect(outboxFromText(outboxToText(base()))).toEqual({
    kind: 'ready',
    outbox: recovered,
  });
});

test('D07 a listing is read back exactly as it was stored, whatever plain JSON it holds', () => {
  const listings: unknown[] = [
    null,
    0,
    '',
    false,
    [],
    {},
    [[null, 1.5, -2], 'walk'],
    // Keys of an entry mean nothing inside a listing.
    { status: 'queued', retries: -1, extra: { schemaVersion: 2 } },
    JSON.parse('{"__proto__":{"place":"Demo Falls"},"legs":[]}'),
  ];
  for (const content of listings) {
    const outbox = [save(revisionA, saveKeyA, { content })];
    expect(outboxFromText(outboxToText(outbox))).toEqual({
      kind: 'ready',
      outbox,
    });
  }
});

test('D07 a listing that JSON does not hold exactly is unreadable at the listing, and is not written', () => {
  // JSON reads 1e999 as a number past every number. Sent, it would leave as
  // null, which the server reads as unknown, and it would be written back as
  // null.
  const past = (content: string) =>
    storedSave({ content: 'here' }).replace('"content":"here"', content);
  const shallow = past('"content":{"fees":[1e999]}');
  const deep = past('"content":{"place":{"fees":[{"amount":-1e999}]}}');
  expect(shallow).toContain('"content":{"fees":[1e999]}');
  expect(deep).toContain('"content":{"place":{"fees":[{"amount":-1e999}]}}');
  // Built by hand: no step of the outbox queues such a listing.
  const notANumber = [
    save(revisionA, saveKeyA, { content: { fees: [Number.NaN] } }),
  ];

  // The place is the listing, never a place inside it. Reading and writing
  // stand in one comparison, so that a failure names each that let it by.
  expect({
    'read, a fee past every number': problemsOf(shallow),
    'read, the same deep inside a listing': problemsOf(deep),
    'written, a fee that is not a number': refusalOf(notANumber),
  }).toStrictEqual({
    'read, a fee past every number': ['entries.0.content'],
    'read, the same deep inside a listing': ['entries.0.content'],
    'written, a fee that is not a number': `${notWritten} entries.0.content`,
  });
});

test('D07 a listing that JSON cannot write at all is not written either, and the error names the listing', () => {
  // Built by hand: a command is frozen with a copy that JSON wrote, so no
  // step of the outbox leaves such a listing. It is refused before JSON is
  // asked to write it, in the same sentence as any other fault. JSON's own
  // error for a listing that holds itself would quote a key of the listing.
  const loop: Record<string, unknown> = { place: { name: 'Demo Falls' } };
  loop.self = loop;
  const behindASoundSave = (content: unknown) => [
    save(revisionA, saveKeyA),
    save(revisionB, saveKeyB, { content }),
  ];
  // The check of a listing reads its members, and on two listings that only
  // a program can build the reading itself throws: a member that throws when
  // it is read, and a proxy that has been revoked. The error is the writer's
  // all the same, and never the one that was thrown.
  const unread = {
    get fare(): number {
      throw new Error('This member is not read.');
    },
  };
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  expect({
    'a listing that holds itself': refusalOf(behindASoundSave(loop)),
    'a listing with a number JSON has no form for': refusalOf(
      behindASoundSave({ fare: BigInt(2000) }),
    ),
    'a listing with a member that throws when it is read': refusalOf(
      behindASoundSave(unread),
    ),
    'a listing that is a revoked proxy': refusalOf(
      behindASoundSave(revoked.proxy),
    ),
  }).toStrictEqual({
    'a listing that holds itself': `${notWritten} entries.1.content`,
    'a listing with a number JSON has no form for': `${notWritten} entries.1.content`,
    'a listing with a member that throws when it is read': `${notWritten} entries.1.content`,
    'a listing that is a revoked proxy': `${notWritten} entries.1.content`,
  });
});

test('D07 a listing nested too deep to walk is unreadable at the listing, and reading does not throw', () => {
  // A hundred thousand lists inside one another are far more than the check
  // of a listing walks. It stops at its bound, where it once ran out of
  // stack, and reading answers all the same.
  const lists = 100_000;
  const text = storedSave({ content: 'here' }).replace(
    '"content":"here"',
    `"content":${'['.repeat(lists)}${']'.repeat(lists)}`,
  );
  expect(text).toContain('"content":[[[');
  expect(problemsOf(text)).toStrictEqual(['entries.0.content']);
});

test('D07 a listing of 64 lists inside one another is written and read back, and one of 65 is unreadable at the listing and is not written', () => {
  const lists = (count: number) => `${'['.repeat(count)}${']'.repeat(count)}`;
  const deepest: unknown = JSON.parse(lists(64));
  const deeper: unknown = JSON.parse(lists(65));

  // Through the steps, behind a sound save: 64 is the most a command is
  // frozen with, the listing itself counted.
  const outbox = enqueueSave([save(revisionA, saveKeyA)], {
    revisionId: revisionB,
    expectedEditVersion: 7,
    content: deepest,
    idempotencyKey: saveKeyB,
    issuedAt,
  });
  const text = outboxToText(outbox);
  expect(text).toContain(`"content":${lists(64)},`);
  expect(outboxFromText(text)).toEqual({ kind: 'ready', outbox });

  // One list more, in the same text and in an outbox built by hand. The
  // bound is a count of lists, so the answer does not depend on how much
  // stack is left when it is asked.
  const stored65 = text.replace(lists(64), lists(65));
  expect(stored65).toContain(`"content":${lists(65)},`);
  expect({
    read: problemsOf(stored65),
    written: refusalOf([
      save(revisionA, saveKeyA),
      save(revisionB, saveKeyB, { content: deeper }),
    ]),
  }).toStrictEqual({
    read: ['entries.1.content'],
    written: `${notWritten} entries.1.content`,
  });
});

test('D07 an outbox that would not read back is not written, and the error names every place and no value', () => {
  // A sound save that waits, and behind it a second command from a caller
  // that checks nothing. Each fault goes in through the steps of the outbox.
  const sound = enqueueSave([], {
    revisionId: revisionA,
    expectedEditVersion: 3,
    content: listing(),
    idempotencyKey: saveKeyA,
    issuedAt,
  });
  const second = {
    revisionId: revisionB,
    expectedEditVersion: 7,
    content: listing(),
    idempotencyKey: saveKeyB,
    issuedAt,
  };
  const queued = (changes: Partial<typeof second> = {}) =>
    enqueueSave(sound, { ...second, ...changes });
  // The second command after one send and its answer.
  const answered = (result: SendResult, now = queuedAt) =>
    settle(markSending(queued(), saveKeyB), saveKeyB, result, now, () => 0);

  // What the steps reach from sound arguments is written as it always was.
  expect(queued().map((entry) => entry.status)).toStrictEqual([
    'waiting',
    'waiting',
  ]);
  expect(outboxToText(queued())).toBe(
    JSON.stringify({ schemaVersion: 1, entries: queued() }),
  );
  expect(refusalOf(answered({ kind: 'ok', editVersion: 8 }))).toBe('written');
  expect(refusalOf(answered({ kind: 'no-answer' }))).toBe('written');

  // Every row stands in one comparison, so that a failure names each outbox
  // that was written after all.
  const rows: [what: string, outbox: Outbox, refusal: string][] = [
    [
      'a revision that is no ID',
      queued({ revisionId: 'r1' }),
      `${notWritten} entries.1.revisionId`,
    ],
    [
      'a time with an offset in place of Z',
      queued({ issuedAt: '2026-12-22T09:30:00.000+08:00' }),
      `${notWritten} entries.1.issuedAt`,
    ],
    [
      'version 0',
      queued({ expectedEditVersion: 0 }),
      `${notWritten} entries.1.expectedEditVersion`,
    ],
    [
      // JSON would write this version as null.
      'a version that is not a number',
      queued({ expectedEditVersion: Number.NaN }),
      `${notWritten} entries.1.expectedEditVersion`,
    ],
    [
      'an answer that names version 0',
      answered({ kind: 'ok', editVersion: 0 }),
      `${notWritten} entries.1.receipt.editVersion`,
    ],
    [
      'an answer that names a version past what the server holds',
      answered({ kind: 'ok', editVersion: 2_147_483_648 }),
      `${notWritten} entries.1.receipt.editVersion`,
    ],
    [
      'an answer whose submit time is empty',
      answered({ kind: 'ok', editVersion: 8, submittedAt: '' }),
      `${notWritten} entries.1.receipt.submittedAt`,
    ],
    [
      // JSON would write this time as null, and the text would read as a
      // command that waits for nothing.
      'an answer settled at a time that is not a number',
      answered({ kind: 'no-answer' }, Number.NaN),
      `${notWritten} entries.1.notBefore`,
    ],
    [
      // The places stand as the reader reports them: each once, in plain
      // string order.
      'two faults in one command',
      queued({ revisionId: 'r1', issuedAt: 'yesterday' }),
      `${notWritten} entries.1.issuedAt, entries.1.revisionId`,
    ],
    [
      // Right in its form, and no outbox the rules could have produced. No
      // step queues a key twice, so this one is put together by hand.
      'a key held twice',
      [...sound, save(revisionB, saveKeyA)],
      `${notWritten} entries.1.idempotencyKey`,
    ],
  ];
  expect(rows.map(([what, outbox]) => [what, refusalOf(outbox)])).toStrictEqual(
    rows.map(([what, , refusal]) => [what, refusal]),
  );
});

test('D07 the outbox that is written is the one that was checked: a list of entries that answers JSON with another list loses no command', () => {
  const entries = [save(revisionA, saveKeyA), save(revisionB, saveKeyB)];
  // Built by hand: no step leaves a list of entries with a member of its
  // own. JSON asks a member named toJSON what to write in place of the list.
  const outbox: Outbox = Object.assign([...entries], { toJSON: () => [] });
  expect(JSON.stringify(outbox)).toBe('[]');

  expect(outboxFromText(outboxToText(outbox))).toEqual({
    kind: 'ready',
    outbox: entries,
  });
});

test('D07 the outbox that is written is the one that was checked: an entry that takes a key from its prototype is written with that key', () => {
  // Built by hand: no step leaves an entry whose receipt is not its own. The
  // check reads the key wherever it is held, and JSON writes own keys only.
  const { receipt, ...own } = save(revisionA, saveKeyA);
  const entry: OutboxEntry = Object.assign(Object.create({ receipt }), own);
  expect(entry.receipt).toBeNull();
  expect(Object.keys(entry)).not.toContain('receipt');
  expect(JSON.stringify(entry)).not.toContain('receipt');

  expect(outboxFromText(outboxToText([entry]))).toEqual({
    kind: 'ready',
    outbox: [save(revisionA, saveKeyA)],
  });
});

test('D07 field errors that are no plain object are not written, and the error names the field errors', () => {
  const paused = (fieldErrors: unknown) => {
    const problem: SendProblem = {
      code: 'VALIDATION_FAILED',
      fieldErrors: null,
    };
    // Past the type, which lets field errors be an object of text and no
    // other thing: this stands for a caller that checks nothing.
    Reflect.set(problem, 'fieldErrors', fieldErrors);
    return [
      save(revisionA, saveKeyA, {
        status: 'paused',
        pause: 'rejected',
        problem,
      }),
    ];
  };

  // JSON writes a Date as text, and field errors that are text do not read
  // back. A Map it writes as {}: every member lost.
  expect({
    'a Date': refusalOf(paused(new Date(0))),
    'a Map': refusalOf(paused(new Map([['content.place.name', 'required']]))),
  }).toStrictEqual({
    'a Date': `${notWritten} entries.0.problem.fieldErrors`,
    'a Map': `${notWritten} entries.0.problem.fieldErrors`,
  });

  // An object with no prototype is as plain as one with the usual one: JSON
  // writes its members.
  const bare: unknown = Object.assign(Object.create(null), {
    'content.place.name': 'required',
  });
  expect(Object.getPrototypeOf(bare)).toBeNull();
  expect(outboxFromText(outboxToText(paused(bare)))).toEqual({
    kind: 'ready',
    outbox: paused({ 'content.place.name': 'required' }),
  });
});

test('D07 field errors are read back under every key they were stored with', () => {
  // A record schema leaves out a key named __proto__ without reporting it,
  // which would be a silent repair.
  const fieldErrors: unknown = JSON.parse(
    '{"__proto__":"required","content.place.name":"changed","constructor":"kept"}',
  );
  const text = withEntry(4, { problem: { code: 'CONFLICT', fieldErrors } });
  expect(text).toContain('"fieldErrors":{"__proto__":"required",');

  const read = outboxFromText(text);
  const problem = read.kind === 'ready' ? read.outbox[4].problem : null;
  expect(problem).toEqual({ code: 'CONFLICT', fieldErrors });
  expect(Object.keys(problem?.fieldErrors ?? {})).toStrictEqual([
    '__proto__',
    'content.place.name',
    'constructor',
  ]);

  // A value under that key is held to the form like any other. The form
  // names no key of the field errors, so the place is written with `?`.
  const number: unknown = JSON.parse('{"__proto__":5,"toString":"kept"}');
  expectRows([
    [
      'a field error named __proto__ that is a number',
      withEntry(4, { problem: { code: 'CONFLICT', fieldErrors: number } }),
      ['entries.4.problem.fieldErrors.?'],
    ],
  ]);
});

test('D07 a text that is not JSON, or holds no object, is unreadable as a whole', () => {
  const cutOff = stored().slice(0, -1);
  for (const text of ['', '{', 'null', '[]', '7', '"text"', 'true', cutOff])
    expect([text, outboxFromText(text)]).toStrictEqual([
      text,
      { kind: 'unreadable', problems: ['$'] },
    ]);
});

test('D07 the stored form holds a schema version of 1, a list of entries and nothing else', () => {
  expectRows([
    [
      'no schema version',
      withTop({ schemaVersion: undefined }),
      ['schemaVersion'],
    ],
    [
      'a later schema version',
      withTop({ schemaVersion: 2 }),
      ['schemaVersion'],
    ],
    [
      'a schema version as text',
      withTop({ schemaVersion: '1' }),
      ['schemaVersion'],
    ],
    ['no entries', withTop({ entries: undefined }), ['entries']],
    ['entries that are null', withTop({ entries: null }), ['entries']],
    ['entries that are an object', withTop({ entries: {} }), ['entries']],
    // A key the form does not name is written as `?`, whatever it is called.
    ['a key that should not be there', withTop({ extra: [] }), ['?']],
    [
      'two keys that should not be there',
      withTop({ extra: [], other: 1 }),
      ['?'],
    ],
    [
      // JSON reads __proto__ as a key like any other. It is no key of the
      // stored form, and what it holds stands in for no key that is missing.
      'entries held only under a key named __proto__',
      '{"schemaVersion":1,"__proto__":{"entries":[]}}',
      ['?', 'entries'],
    ],
    ['neither key', '{}', ['entries', 'schemaVersion']],
    ['an entry that is null', withTop({ entries: [null] }), ['entries.0']],
    ['an entry that is a list', withTop({ entries: [[]] }), ['entries.0']],
  ]);
});

test('D07 an entry holds exactly its thirteen keys, each in its own form', () => {
  expect(Object.keys(base()[0])).toStrictEqual([...entryKeys]);
  expect(entryKeys).toHaveLength(13);

  const conflict = { code: 'CONFLICT', fieldErrors: null };
  const receipt = { editVersion: 4, submittedAt: null };
  expectRows([
    ...entryKeys.map((key): Row => [
      `no ${key}`,
      withoutKey(2, key),
      [`entries.2.${key}`],
    ]),
    [
      'a key that should not be there',
      withEntry(2, { extra: 1 }),
      ['entries.2.?'],
    ],
    [
      'two keys that should not be there',
      withEntry(2, { extra: 1, other: 'kept' }),
      ['entries.2.?'],
    ],
    [
      'an operation that does not exist',
      withEntry(0, { operation: 'delete' }),
      ['entries.0.operation'],
    ],
    [
      'a revision with a letter outside hexadecimal',
      withEntry(0, { revisionId: '00000000-0000-4000-8000-0000000000g1' }),
      ['entries.0.revisionId'],
    ],
    [
      'a key with a letter outside hexadecimal',
      withEntry(0, { idempotencyKey: '00000000-0000-4000-8000-0000000000g1' }),
      ['entries.0.idempotencyKey'],
    ],
    [
      'a key that is too short',
      withEntry(0, { idempotencyKey: '00000000-0000-4000-8000-0000000000b' }),
      ['entries.0.idempotencyKey'],
    ],
    [
      'a time with an offset in place of Z',
      withEntry(0, { issuedAt: '2026-12-22T09:30:00.000+08:00' }),
      ['entries.0.issuedAt'],
    ],
    [
      'a time on a day the month does not have',
      withEntry(0, { issuedAt: '2026-02-30T01:30:00.000Z' }),
      ['entries.0.issuedAt'],
    ],
    [
      'a time that is a number',
      withEntry(0, { issuedAt: queuedAt }),
      ['entries.0.issuedAt'],
    ],
    [
      'version 0',
      withEntry(0, { expectedEditVersion: 0 }),
      ['entries.0.expectedEditVersion'],
    ],
    [
      'version 1.5',
      withEntry(0, { expectedEditVersion: 1.5 }),
      ['entries.0.expectedEditVersion'],
    ],
    [
      'a version as text',
      withEntry(0, { expectedEditVersion: '3' }),
      ['entries.0.expectedEditVersion'],
    ],
    [
      'a version past what the server holds',
      withEntry(0, { expectedEditVersion: 2_147_483_648 }),
      ['entries.0.expectedEditVersion'],
    ],
    [
      'a status that does not exist',
      withEntry(0, { status: 'queued' }),
      ['entries.0.status'],
    ],
    [
      'retries below none',
      withEntry(2, { retries: -1 }),
      ['entries.2.retries'],
    ],
    [
      'more retries than there are',
      withEntry(2, { retries: maxRetries + 1 }),
      ['entries.2.retries'],
    ],
    ['half a retry', withEntry(2, { retries: 1.5 }), ['entries.2.retries']],
    [
      'a time to wait for as text',
      withEntry(2, { notBefore: 'soon' }),
      ['entries.2.notBefore'],
    ],
    [
      'doubt as text',
      withEntry(2, { uncertain: 'no' }),
      ['entries.2.uncertain'],
    ],
    [
      'a pause reason that does not exist',
      withEntry(4, { pause: 'offline' }),
      ['entries.4.pause'],
    ],
    [
      'a failure that is text',
      withEntry(4, { problem: 'CONFLICT' }),
      ['entries.4.problem'],
    ],
    [
      'a failure with a code no build knows',
      withEntry(4, { problem: { ...conflict, code: 'TEAPOT' } }),
      ['entries.4.problem.code'],
    ],
    [
      'a failure without field errors',
      withEntry(4, { problem: { code: 'CONFLICT' } }),
      ['entries.4.problem.fieldErrors'],
    ],
    [
      'a failure with a key that should not be there',
      withEntry(4, { problem: { ...conflict, extra: 1 } }),
      ['entries.4.problem.?'],
    ],
    [
      'a field error that is a number',
      withEntry(4, {
        problem: { ...conflict, fieldErrors: { 'content.place.name': 5 } },
      }),
      ['entries.4.problem.fieldErrors.?'],
    ],
    [
      'two field errors that are numbers beside one that is text',
      withEntry(4, {
        problem: {
          ...conflict,
          fieldErrors: { first: 1, second: 2, third: 'kept' },
        },
      }),
      ['entries.4.problem.fieldErrors.?'],
    ],
    [
      'field errors that are a list',
      withEntry(4, { problem: { ...conflict, fieldErrors: ['required'] } }),
      ['entries.4.problem.fieldErrors'],
    ],
    [
      'a receipt that is a number',
      withEntry(0, { receipt: 4 }),
      ['entries.0.receipt'],
    ],
    [
      'a receipt for version 0',
      withEntry(0, { receipt: { ...receipt, editVersion: 0 } }),
      ['entries.0.receipt.editVersion'],
    ],
    [
      'a receipt without a submit time',
      withEntry(0, { receipt: { editVersion: 4 } }),
      ['entries.0.receipt.submittedAt'],
    ],
    [
      'a receipt with a key that should not be there',
      withEntry(0, { receipt: { ...receipt, extra: 1 } }),
      ['entries.0.receipt.?'],
    ],
    [
      'a receipt whose submit time is no moment',
      withEntry(0, { receipt: { ...receipt, submittedAt: 'yesterday' } }),
      ['entries.0.receipt.submittedAt'],
    ],
    [
      'a failure without a code',
      withEntry(4, { problem: { fieldErrors: null } }),
      ['entries.4.problem.code'],
    ],
    [
      'a receipt without a version',
      withEntry(0, { receipt: { submittedAt: null } }),
      ['entries.0.receipt.editVersion'],
    ],
    [
      // JSON reads this number as Infinity, which no outbox was written with.
      'a time to wait for that is past every number',
      stored().replace(`"notBefore":${retryAt}`, '"notBefore":1e999'),
      ['entries.2.notBefore'],
    ],
    [
      // JSON reads __proto__ as a key like any other. It is reported like any
      // key that should not be there, and lends the entry no key it lacks.
      'a key named __proto__',
      stored().replace('"retries":1,', '"retries":1,"__proto__":{"extra":1},'),
      ['entries.2.?'],
    ],
    [
      'retries held only under a key named __proto__',
      stored().replace('"retries":1,', '"__proto__":{"retries":1},'),
      ['entries.2.?', 'entries.2.retries'],
    ],
    [
      // The rules are checked only once the form is right.
      'a fault in the form beside a broken rule',
      withEntry(3, { retries: 1.5, uncertain: true }),
      ['entries.3.retries'],
    ],
  ]);
});

test('D07 every fault in the form is reported, each path once and in plain string order', () => {
  const text = stored((entries) => {
    // Eleven entries, so that entry 10 sorts ahead of entry 2.
    for (const n of [1, 2, 3, 4, 5])
      entries.push({
        ...save(
          `00000000-0000-4000-8000-0000000000c${n}`,
          `00000000-0000-4000-8000-0000000000d${n}`,
        ),
      });
    entries[10].retries = -1;
    entries[2].retries = 9;
    // No moment by its pattern and by the calendar: still one path.
    entries[2].issuedAt = 'yesterday';
    entries[2].extra = 1;
    entries[4].problem = {
      code: 'TEAPOT',
      fieldErrors: { first: 1, second: 2, third: 'kept' },
      extra: 1,
    };
  });
  // The two field errors that are numbers stand at one place, as two keys
  // that should not be there would.
  expect(outboxFromText(text)).toStrictEqual({
    kind: 'unreadable',
    problems: [
      'entries.10.retries',
      'entries.2.?',
      'entries.2.issuedAt',
      'entries.2.retries',
      'entries.4.problem.?',
      'entries.4.problem.code',
      'entries.4.problem.fieldErrors.?',
    ],
  });
});

test('D07 an entry that no step of the outbox could have left is unreadable at the key that gives it away', () => {
  const unanswered = { code: 'NO_ANSWER', fieldErrors: null };
  const conflict = { code: 'CONFLICT', fieldErrors: null };
  expectRows([
    // 1. A version is missing exactly while a submit is blocked.
    [
      'a waiting submit that names no version',
      withEntry(1, { expectedEditVersion: null }),
      ['entries.1.expectedEditVersion'],
    ],
    [
      'a save that names no version',
      withEntry(5, { expectedEditVersion: null }),
      ['entries.5.expectedEditVersion'],
    ],
    [
      'a blocked submit that names a version',
      withEntry(3, { expectedEditVersion: 8 }),
      ['entries.3.expectedEditVersion'],
    ],
    // 2. Only a submit is ever blocked.
    [
      'a blocked save',
      withEntry(5, { status: 'blocked' }),
      ['entries.5.expectedEditVersion', 'entries.5.status'],
    ],
    [
      'a blocked save that names no version',
      withEntry(5, { status: 'blocked', expectedEditVersion: null }),
      ['entries.5.status'],
    ],
    // 3. A submit carries no listing.
    [
      'a submit with a listing',
      withEntry(1, { content: listing() }),
      ['entries.1.content'],
    ],
    [
      'a submit whose content is not null',
      withEntry(3, { content: 0 }),
      ['entries.3.content'],
    ],
    // 4. A reason is held exactly while the command is paused.
    [
      'a waiting command with a pause reason',
      withEntry(2, { pause: 'failed' }),
      ['entries.2.pause'],
    ],
    [
      'a command being sent with a pause reason',
      withEntry(5, { pause: 'failed' }),
      ['entries.5.pause'],
    ],
    [
      'a blocked submit with a pause reason',
      withEntry(3, { pause: 'failed' }),
      ['entries.3.pause'],
    ],
    [
      'a finished command with a pause reason',
      withEntry(0, { pause: 'failed' }),
      ['entries.0.pause'],
    ],
    [
      'a paused command with no reason',
      withEntry(4, { pause: null }),
      ['entries.4.pause'],
    ],
    // 5. A receipt is held exactly once the command is done.
    [
      'a waiting command with a receipt',
      withEntry(1, { receipt: { editVersion: 4, submittedAt } }),
      ['entries.1.receipt'],
    ],
    [
      'a paused command with a receipt',
      withEntry(4, { receipt: { editVersion: 3, submittedAt: null } }),
      ['entries.4.receipt'],
    ],
    [
      'a command being sent with a receipt',
      withEntry(5, { receipt: { editVersion: 2, submittedAt: null } }),
      ['entries.5.receipt'],
    ],
    [
      'a blocked submit with a receipt',
      withEntry(3, { receipt: { editVersion: 8, submittedAt } }),
      ['entries.3.receipt'],
    ],
    [
      'a finished command with no receipt',
      withEntry(0, { receipt: null }),
      ['entries.0.receipt'],
    ],
    // 6. A pause has a failure behind it; a command that was never sent, or is
    // done, has none.
    [
      'a paused command with no failure',
      withEntry(4, { problem: null }),
      ['entries.4.problem'],
    ],
    [
      'a blocked submit with a failure',
      withEntry(3, { problem: conflict }),
      ['entries.3.problem'],
    ],
    [
      'a finished command with a failure',
      withEntry(0, { problem: conflict }),
      ['entries.0.problem'],
    ],
    // A failure that leaves doubt fits such a command at neither key. Stored
    // without the doubt it breaks rule 15, and stored in doubt it breaks
    // rule 7.
    [
      'a blocked submit with a send that went unanswered',
      withEntry(3, { problem: unanswered }),
      ['entries.3.problem', 'entries.3.uncertain'],
    ],
    [
      'a finished command with a send that went unanswered',
      withEntry(0, { problem: unanswered }),
      ['entries.0.problem', 'entries.0.uncertain'],
    ],
    [
      'the same finished command, in doubt',
      withEntry(0, { uncertain: true, problem: unanswered }),
      ['entries.0.problem', 'entries.0.uncertain'],
    ],
    // 7. Nothing is in doubt about a command never sent, or one that is done.
    [
      'a blocked submit in doubt',
      withEntry(3, { uncertain: true }),
      ['entries.3.uncertain'],
    ],
    [
      'a finished command in doubt',
      withEntry(0, { uncertain: true }),
      ['entries.0.uncertain'],
    ],
    // 8. Only a waiting or paused command holds a time.
    [
      'a blocked submit with a time',
      withEntry(3, { notBefore: retryAt }),
      ['entries.3.notBefore'],
    ],
    [
      'a command being sent with a time',
      withEntry(5, { notBefore: retryAt }),
      ['entries.5.notBefore'],
    ],
    [
      'a finished command with a time',
      withEntry(0, { notBefore: retryAt }),
      ['entries.0.notBefore'],
    ],
    // 9. A command never sent has used no retry.
    [
      'a blocked submit with a retry',
      withEntry(3, { retries: 1 }),
      ['entries.3.retries'],
    ],
  ]);
});

test('D07 a failure that leaves a command in doubt, stored on a command that is not in doubt, is unreadable at the doubt', () => {
  const unanswered = { code: 'NO_ANSWER', fieldErrors: null } as const;
  const internal = { code: 'INTERNAL', fieldErrors: null } as const;
  const waiting = { retries: 1, notBefore: retryAt, problem: unanswered };
  const gaveUp = {
    status: 'paused',
    pause: 'failed',
    retries: 5,
    problem: unanswered,
  } as const;
  const failed = {
    status: 'paused',
    pause: 'failed',
    problem: internal,
  } as const;
  expectRows([
    // 15. A failure after which the send itself may have taken effect leaves
    // the command in doubt, and no step ends that doubt while the failure is
    // the last one. Read as ready, each of these could be cancelled as if it
    // had never been sent.
    [
      'a waiting command after no answer, not in doubt',
      storedSave(waiting),
      ['entries.0.uncertain'],
    ],
    [
      'a paused command after no answer, not in doubt',
      storedSave(gaveUp),
      ['entries.0.uncertain'],
    ],
    [
      'a paused command after INTERNAL, not in doubt',
      storedSave(failed),
      ['entries.0.uncertain'],
    ],
    [
      'a command being sent again after no answer, not in doubt',
      storedSave({ status: 'sending', retries: 1, problem: unanswered }),
      ['entries.0.uncertain'],
    ],
    // In doubt, the same four are what the steps leave.
    [
      'the waiting command, in doubt',
      storedSave({ ...waiting, uncertain: true }),
      'ready',
    ],
    [
      'the command paused after no answer, in doubt',
      storedSave({ ...gaveUp, uncertain: true }),
      'ready',
    ],
    [
      'the command paused after INTERNAL, in doubt',
      storedSave({ ...failed, uncertain: true }),
      'ready',
    ],
    [
      'the command being sent again, in doubt',
      storedSave({
        status: 'sending',
        retries: 1,
        uncertain: true,
        problem: unanswered,
      }),
      'ready',
    ],
    // A refusal that says no send took effect leaves no doubt to store.
    [
      'a paused command after a conflict, not in doubt',
      storedSave({
        status: 'paused',
        pause: 'conflict',
        problem: { code: 'CONFLICT', fieldErrors: null },
      }),
      'ready',
    ],
    // resume leaves the failure where it was, and the doubt with it. So a
    // resumed command is held to the rule as a paused one is.
    [
      'a command resumed after INTERNAL, not in doubt',
      storedSave({ problem: internal }),
      ['entries.0.uncertain'],
    ],
  ]);
});

test('D07 commands that could not stand in one outbox together are unreadable: at the later of two that clash, and at the submit that does not fit its save', () => {
  const signedOut = { code: 'UNAUTHENTICATED', fieldErrors: null };
  expectRows([
    // 10. A key is held once.
    [
      'a key held twice',
      withEntry(5, { idempotencyKey: saveKeyA }),
      ['entries.5.idempotencyKey'],
    ],
    [
      'a key held three times',
      stored((entries) => {
        entries[4].idempotencyKey = saveKeyA;
        entries[5].idempotencyKey = saveKeyA;
      }),
      ['entries.4.idempotencyKey', 'entries.5.idempotencyKey'],
    ],
    [
      'a submit under the key of its save',
      withEntry(3, { idempotencyKey: saveKeyB }),
      ['entries.3.idempotencyKey'],
    ],
    // 11. One command is sent at a time.
    [
      'two commands being sent',
      withEntry(1, { status: 'sending' }),
      ['entries.5.status'],
    ],
    [
      'three commands being sent',
      stored((entries) => {
        entries[1].status = 'sending';
        entries[4].status = 'sending';
        entries[4].pause = null;
      }),
      ['entries.4.status', 'entries.5.status'],
    ],
    // 12. A revision has one unfinished save at most, and one unfinished
    // submit.
    [
      'two unfinished saves of one revision',
      withEntry(5, { revisionId: revisionC }),
      ['entries.5.revisionId'],
    ],
    [
      'two unfinished submits of one revision',
      withEntry(3, {
        revisionId: revisionA,
        status: 'waiting',
        expectedEditVersion: 4,
      }),
      ['entries.3.revisionId'],
    ],
    [
      'a second submit beside an unfinished save',
      withEntry(1, { revisionId: revisionB }),
      ['entries.1.status', 'entries.3.revisionId'],
    ],
    // 13. A blocked submit stands behind the unfinished save of its revision.
    [
      'a blocked submit of a revision with no save',
      withEntry(3, { revisionId: unknownRevision }),
      ['entries.3.status'],
    ],
    [
      'a blocked submit ahead of its save',
      stored((entries) => entries.splice(2, 2, entries[3], entries[2])),
      ['entries.2.status'],
    ],
    [
      'a blocked submit whose save is done',
      withEntry(3, { revisionId: revisionA }),
      ['entries.3.revisionId', 'entries.3.status'],
    ],
    // 14. Beside an unfinished save of its revision, a submit is blocked.
    [
      'a submit released before its save is done',
      withEntry(3, { status: 'waiting', expectedEditVersion: 8 }),
      ['entries.3.status'],
    ],
    [
      'a released submit that names no version',
      withEntry(3, { status: 'waiting' }),
      ['entries.3.expectedEditVersion', 'entries.3.status'],
    ],
    [
      'a paused submit beside its unfinished save',
      withEntry(3, {
        status: 'paused',
        expectedEditVersion: 8,
        pause: 'sign-in',
        problem: signedOut,
      }),
      ['entries.3.status'],
    ],
    [
      'an unfinished save behind a waiting submit',
      withEntry(2, { revisionId: revisionA }),
      ['entries.1.status', 'entries.3.status'],
    ],
  ]);
});

test('D07 an ID in another letter case is the same ID, as the server compares them', () => {
  const capitalB = revisionB.toUpperCase();
  expectRows([
    [
      'a key held twice',
      withEntry(5, { idempotencyKey: saveKeyA.toUpperCase() }),
      ['entries.5.idempotencyKey'],
    ],
    [
      'two unfinished saves of one revision',
      withEntry(5, { revisionId: revisionC.toUpperCase() }),
      ['entries.5.revisionId'],
    ],
    [
      'a second submit beside an unfinished save',
      withEntry(1, { revisionId: capitalB }),
      ['entries.1.status', 'entries.3.revisionId'],
    ],
    [
      'a blocked submit behind its save',
      withEntry(3, { revisionId: capitalB }),
      'ready',
    ],
    [
      'a submit released before its save is done',
      withEntry(3, {
        revisionId: capitalB,
        status: 'waiting',
        expectedEditVersion: 8,
      }),
      ['entries.3.status'],
    ],
  ]);

  // An ID is read back in the letter case it was stored in.
  const read = outboxFromText(withEntry(3, { revisionId: capitalB }));
  expect(read.kind === 'ready' && read.outbox[3].revisionId).toBe(capitalB);
});

test('D07 what the rules can leave behind fits, however much it looks like damage', () => {
  expectRows([
    ['the base fixture', stored(), 'ready'],
    [
      'a rate limit that stopped after every retry and kept its time',
      withEntry(4, {
        retries: maxRetries,
        notBefore: retryAt,
        pause: 'quota',
        problem: { code: 'RATE_LIMITED', fieldErrors: null },
      }),
      'ready',
    ],
    [
      'a refused command that was resumed',
      withEntry(4, { status: 'waiting', pause: null }),
      'ready',
    ],
    [
      'a command that was being sent when the app died',
      withEntry(5, { status: 'waiting', uncertain: true }),
      'ready',
    ],
    [
      'a blocked submit behind a save that failed after one retry',
      withEntry(2, {
        status: 'paused',
        notBefore: null,
        pause: 'failed',
        problem: { code: 'INTERNAL', fieldErrors: null },
      }),
      'ready',
    ],
    ['a save of no listing', withEntry(5, { content: null }), 'ready'],
    [
      'a refusal with no field errors in its list',
      withEntry(4, { problem: { code: 'CONFLICT', fieldErrors: {} } }),
      'ready',
    ],
    [
      'a time to wait for that is no whole number',
      withEntry(2, { notBefore: 0.5 }),
      'ready',
    ],
    [
      'the largest version the server holds',
      withEntry(5, { expectedEditVersion: 2_147_483_647 }),
      'ready',
    ],
    [
      'a finished submit beside a later save of its revision',
      stored((entries) => {
        entries[1] = {
          ...entries[1],
          status: 'done',
          receipt: { editVersion: 4, submittedAt },
        };
        entries.push({ ...save(revisionA, laterSaveKey) });
      }),
      'ready',
    ],
    [
      'IDs in capital letters',
      stored((entries) => {
        entries[2].revisionId = revisionB.toUpperCase();
        entries[2].idempotencyKey = saveKeyB.toUpperCase();
        entries[3].revisionId = revisionB.toUpperCase();
        entries[3].idempotencyKey = submitKeyB.toUpperCase();
      }),
      'ready',
    ],
  ]);
});

test('D07 every failure code and every pause reason is read, whichever stand together', () => {
  const codes: SendProblem['code'][] = [...apiErrorCodes, 'NO_ANSWER'];
  // The two failures that leave a command in doubt are stored in doubt, as
  // rule 15 has it. The other eleven are stored without.
  const leavesDoubt: SendProblem['code'][] = ['INTERNAL', 'NO_ANSWER'];
  const rows = codes.flatMap((code) =>
    pauseReasons.map((pause): Row => [
      `${code} paused as ${pause}`,
      withEntry(4, {
        pause,
        uncertain: leavesDoubt.includes(code),
        problem: { code, fieldErrors: null },
      }),
      'ready',
    ]),
  );
  expect(rows).toHaveLength(13 * 7);
  expectRows(rows);
});

test('D07 a command reads back after each of its retries and after the stop that follows them', () => {
  let outbox = enqueueSave([], {
    revisionId: revisionA,
    expectedEditVersion: 3,
    content: listing(),
    idempotencyKey: saveKeyA,
    issuedAt,
  });
  const seen: [OutboxEntry['status'], number][] = [];
  for (let sends = 0; sends <= maxRetries; sends += 1) {
    outbox = settle(
      markSending(outbox, saveKeyA),
      saveKeyA,
      { kind: 'no-answer' },
      queuedAt,
      () => 0,
    );
    expect(outboxFromText(outboxToText(outbox))).toEqual({
      kind: 'ready',
      outbox,
    });
    seen.push([outbox[0].status, outbox[0].retries]);
  }
  expect(seen).toStrictEqual([
    ['waiting', 1],
    ['waiting', 2],
    ['waiting', 3],
    ['waiting', 4],
    ['waiting', 5],
    ['paused', 5],
  ]);
});

test('D07 a problem names a place in the stored outbox and never what is found there', () => {
  const marker = 'Marker Falls 7c1e';
  // A listing may hold any key, so the marker as a key there is no fault.
  const mark = (entries: Loose[]) => {
    for (const entry of entries)
      if (entry.content !== null)
        entry.content = {
          place: { name: marker },
          legs: [marker],
          [marker]: marker,
        };
  };

  // The marker stands in values, and as a key wherever the stored form has an
  // object: at the top, in an entry, in a receipt, in a failure and among its
  // field errors. A key the form does not name is written as `?`.
  const badForm = outboxFromText(
    stored(
      (entries) => {
        mark(entries);
        entries[0].status = marker;
        entries[0].receipt = {
          editVersion: 4,
          submittedAt: null,
          [marker]: marker,
        };
        entries[1][marker] = marker;
        entries[2].notBefore = marker;
        entries[4].pause = marker;
        entries[4].problem = {
          code: marker,
          fieldErrors: { name: 7, note: marker, [marker]: 7 },
          [marker]: marker,
        };
      },
      { note: marker, [marker]: marker },
    ),
  );
  // The error for an outbox that is not written names its places the same
  // way. Both stand in one comparison, so that a failure shows each.
  const unwritten = refusalOf([
    Object.assign(save(revisionA, saveKeyA, { issuedAt: marker }), {
      [marker]: marker,
    }),
  ]);
  expect({ read: badForm, unwritten }).toStrictEqual({
    read: {
      kind: 'unreadable',
      problems: [
        '?',
        'entries.0.receipt.?',
        'entries.0.status',
        'entries.1.?',
        'entries.2.notBefore',
        'entries.4.pause',
        'entries.4.problem.?',
        'entries.4.problem.code',
        'entries.4.problem.fieldErrors.?',
      ],
    },
    unwritten: `${notWritten} entries.0.?, entries.0.issuedAt`,
  });

  // Entry 3 breaks two rules at one key: it is the second command being sent,
  // and a submit that left before its save was done.
  const badRules = outboxFromText(
    stored((entries) => {
      mark(entries);
      entries[1].status = 'sending';
      entries[1].content = { place: { name: marker } };
      entries[3].status = 'sending';
      entries[3].expectedEditVersion = 8;
    }),
  );
  expect(badRules).toStrictEqual({
    kind: 'unreadable',
    problems: ['entries.1.content', 'entries.3.status', 'entries.5.status'],
  });

  const cutOff = outboxFromText(stored(mark).slice(0, -40));
  expect(cutOff).toStrictEqual({ kind: 'unreadable', problems: ['$'] });

  for (const answer of [badForm, badRules, cutOff]) {
    expect(JSON.stringify(answer)).not.toContain(marker);
    const problems = answer.kind === 'unreadable' ? answer.problems : [];
    expect(problems).toStrictEqual([...new Set(problems)].sort());
  }
  expect(unwritten).not.toContain(marker);
});

test('D07 writing an outbox changes nothing in it, and two readings of one text share nothing', () => {
  const outbox = frozen<Outbox>(base());
  const text = outboxToText(outbox);
  expect(outbox).toStrictEqual(base());
  expect(outboxFromText(text).kind).toBe('ready');

  const damaged = withEntry(2, { retries: -1 });
  expect(outboxFromText(damaged).kind).toBe('unreadable');

  for (const each of [text, damaged, '{', null]) {
    const first = outboxFromText(each);
    const second = outboxFromText(each);
    expect(second).toStrictEqual(first);
    const inFirst = objectsIn(first);
    expect(
      [...objectsIn(second)].filter((object) => inFirst.has(object)),
    ).toStrictEqual([]);
  }
});

// mulberry32, a small seeded generator: a walk that fails fails again.
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// The steps of a walk. A step that is listed more often is taken more often.
const walkSteps = [
  'save',
  'save',
  'submit',
  'submit',
  'send next',
  'send next',
  'send next',
  'send next',
  'send next',
  'send any',
  'settle',
  'settle',
  'settle',
  'settle',
  'settle',
  'settle',
  'cancel',
  'abandon',
  'resume',
  'resume',
  'recover',
  'clear',
] as const;

const walkRevisions = [revisionA, revisionB, revisionC, revisionD];
const walkListings: (() => unknown)[] = [
  listing,
  () => null,
  () => ({}),
  () => ['walk', 2, true, null],
  () => 'a listing in one line',
  () => ({ place: { name: 'Demo Falls', fees: [0, 0.5, -3] }, note: '' }),
];
// Every code the server sends, and one that no build knows.
const walkCodes = [...apiErrorCodes, 'TEAPOT'];

// Three walks of two thousand steps each. What is expected after every step
// that changed the outbox is a round trip: the outbox that is read is held
// against the outbox that was written, and the steps under test made both.
// So the walk shows that the rules and the stored form agree on the outboxes
// it visits, and not that either is right. The expectations written out by
// hand are in the tests above.
test('D07 each outbox that three seeded walks through the rules visit reads back as it was stored and recovered', () => {
  for (const seed of [14, 1222, 2026]) {
    const random = seeded(seed);
    const below = (limit: number) => Math.floor(random() * limit);
    const pick = <T>(items: readonly T[]): T => items[below(items.length)];

    let outbox: Outbox = [];
    let now = queuedAt;
    let keys = 0;
    // A valid ID that no command before it had.
    const freshKey = () => {
      keys += 1;
      return `00000000-0000-4000-9000-${keys.toString(16).padStart(12, '0')}`;
    };
    // An ID as a caller may hand it over: in either letter case, whichever
    // case the outbox holds it in.
    const eitherCase = (id: string) =>
      below(2) === 0 ? id.toLowerCase() : id.toUpperCase();
    // Mostly the key of a command in the outbox, at times one it never held.
    const anyKey = () =>
      outbox.length > 0 && below(10) > 0
        ? eitherCase(pick(outbox).idempotencyKey)
        : eitherCase(freshKey());
    const intent = () => ({
      revisionId: eitherCase(pick(walkRevisions)),
      expectedEditVersion: 1 + below(40),
      content: pick(walkListings)(),
      issuedAt: new Date(now).toISOString(),
    });
    const answer = (sent: OutboxEntry): SendResult => {
      // Trouble comes in runs. Two times in three, a command that is being
      // retried fails once more in a way that waiting can fix. That is how a
      // command uses up its five retries and stops.
      if (sent.retries > 0 && below(3) > 0)
        return below(2) === 0
          ? { kind: 'no-answer' }
          : { kind: 'refused', code: 'UNAVAILABLE' };
      const roll = below(10);
      if (roll < 4) {
        const version = sent.expectedEditVersion;
        if (version === null)
          throw new Error('A command that is being sent names a version.');
        return sent.operation === 'save'
          ? { kind: 'ok', editVersion: version + 1 }
          : {
              kind: 'ok',
              editVersion: version,
              submittedAt: new Date(now).toISOString(),
            };
      }
      const wait = below(2) === 0 ? {} : { retryAfterSeconds: 1 + below(90) };
      if (roll < 6) return { kind: 'no-answer', ...wait };
      const fieldErrors =
        below(2) === 0
          ? {}
          : { fieldErrors: { 'content.place.name': 'required' } };
      return {
        kind: 'refused',
        code: pick(walkCodes),
        ...fieldErrors,
        ...wait,
      };
    };

    const statuses = new Set<OutboxEntry['status']>();
    const pauses = new Set<PauseReason>();
    let uncertain = false;
    let blockedSubmit = false;
    let fifthRetry = false;
    let ranOut = false;

    for (let step = 1; step <= 2000; step += 1) {
      now += 1 + below(20_000);
      const taken = pick(walkSteps);
      const before = outbox;
      if (taken === 'save')
        outbox = enqueueSave(outbox, {
          ...intent(),
          idempotencyKey: eitherCase(freshKey()),
        });
      else if (taken === 'submit')
        outbox = enqueueSubmit(outbox, {
          ...intent(),
          saveKey: eitherCase(freshKey()),
          submitKey: eitherCase(freshKey()),
        });
      else if (taken === 'send next') {
        const next = nextToSend(outbox, now);
        if (next) outbox = markSending(outbox, eitherCase(next.idempotencyKey));
      } else if (taken === 'send any') outbox = markSending(outbox, anyKey());
      else if (taken === 'settle') {
        const sent = outbox.find((entry) => entry.status === 'sending');
        outbox = sent
          ? settle(
              outbox,
              eitherCase(sent.idempotencyKey),
              answer(sent),
              now,
              random,
            )
          : settle(outbox, anyKey(), { kind: 'no-answer' }, now, random);
      } else if (taken === 'cancel') outbox = cancel(outbox, anyKey());
      else if (taken === 'abandon') outbox = abandon(outbox, anyKey());
      else if (taken === 'resume') outbox = resume(outbox, anyKey());
      else if (taken === 'recover') outbox = recover(outbox);
      else outbox = clearDone(outbox);

      // A step that changes nothing answers the very outbox it was given.
      // That outbox was read back after the step that made it, and the empty
      // one a walk starts from is read back in the first test of this file.
      if (outbox === before) continue;

      // The seed, the step and what it did stand on both sides, so that a
      // failure says where the walk was.
      expect({
        seed,
        step,
        taken,
        read: outboxFromText(outboxToText(outbox)),
      }).toEqual({
        seed,
        step,
        taken,
        read: { kind: 'ready', outbox: recover(outbox) },
      });

      for (const entry of outbox) {
        statuses.add(entry.status);
        if (entry.pause !== null) pauses.add(entry.pause);
        if (entry.uncertain) uncertain = true;
        if (entry.operation === 'submit' && entry.status === 'blocked')
          blockedSubmit = true;
        // On its fifth retry: waiting for it, or being sent.
        if (
          entry.retries === 5 &&
          (entry.status === 'waiting' || entry.status === 'sending')
        )
          fifthRetry = true;
        // Stopped with every retry used, by a failure that is retried for as
        // long as one is left.
        if (
          entry.retries === 5 &&
          entry.status === 'paused' &&
          (entry.problem?.code === 'NO_ANSWER' ||
            entry.problem?.code === 'UNAVAILABLE')
        )
          ranOut = true;
      }
    }

    // A walk that never leaves its first state proves nothing.
    expect({
      seed,
      statuses: [...statuses].sort(),
      pauses: [...pauses].sort(),
      uncertain,
      blockedSubmit,
      fifthRetry,
      ranOut,
    }).toStrictEqual({
      seed,
      statuses: ['blocked', 'done', 'paused', 'sending', 'waiting'],
      pauses: [...pauseReasons].sort(),
      uncertain: true,
      blockedSubmit: true,
      fifthRetry: true,
      ranOut: true,
    });
  }
});
