import {
  abandon,
  backoffMs,
  cancel,
  clearDone,
  enqueueSave,
  enqueueSubmit,
  markSending,
  maxRetries,
  maxWaitSeconds,
  nextToSend,
  recover,
  requestOf,
  resume,
  sameId,
  settle,
  type Outbox,
  type OutboxEntry,
  type PauseReason,
  type SendProblem,
  type SendResult,
} from './outbox';

const zero = () => 0;
const half = () => 0.5;
const nearlyOne = () => 0.999;

const revisionId = '00000000-0000-4000-8000-0000000000a1';
const otherRevisionId = '00000000-0000-4000-8000-0000000000a2';
const saveKey = '00000000-0000-4000-8000-0000000000b1';
const submitKey = '00000000-0000-4000-8000-0000000000b2';
const otherSaveKey = '00000000-0000-4000-8000-0000000000b3';
const otherSubmitKey = '00000000-0000-4000-8000-0000000000b4';
const laterSaveKey = '00000000-0000-4000-8000-0000000000b5';
const laterSubmitKey = '00000000-0000-4000-8000-0000000000b6';
const issuedAt = '2026-12-22T01:30:00.000Z';
const submittedAt = '2026-12-22T01:30:07.412Z';

// Stands in for a listing. The outbox carries it and never reads inside it.
const listing = () => ({
  place: { name: 'Demo Falls' },
  legs: ['ride', 'walk'],
});

const saveIntent = () => ({
  revisionId,
  expectedEditVersion: 3,
  content: listing(),
  idempotencyKey: saveKey,
  issuedAt,
});

const submitIntent = () => ({
  revisionId,
  expectedEditVersion: 3,
  content: listing(),
  saveKey,
  submitKey,
  issuedAt,
});

// The save and the submit that the two intents above queue, written out by
// hand. `changes` names what a test expects to differ.
const save = (changes: Partial<OutboxEntry> = {}): OutboxEntry => ({
  operation: 'save',
  revisionId,
  idempotencyKey: saveKey,
  issuedAt,
  expectedEditVersion: 3,
  content: { place: { name: 'Demo Falls' }, legs: ['ride', 'walk'] },
  status: 'waiting',
  retries: 0,
  notBefore: null,
  uncertain: false,
  pause: null,
  problem: null,
  receipt: null,
  ...changes,
});

const submit = (changes: Partial<OutboxEntry> = {}): OutboxEntry => ({
  operation: 'submit',
  revisionId,
  idempotencyKey: submitKey,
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

const saveRequest = {
  idempotencyKey: saveKey,
  issuedAt,
  revisionId,
  expectedEditVersion: 3,
  content: { place: { name: 'Demo Falls' }, legs: ['ride', 'walk'] },
};

// The save answers with version 4, which is the version the submit names.
const submitRequest = {
  idempotencyKey: submitKey,
  issuedAt,
  revisionId,
  expectedEditVersion: 4,
};

const noAnswer: SendResult = { kind: 'no-answer' };
const saved: SendResult = { kind: 'ok', editVersion: 4 };
const unanswered: SendProblem = { code: 'NO_ANSWER', fieldErrors: null };

// One send and its answer.
const send = (
  outbox: Outbox,
  key: string,
  result: SendResult,
  now = 0,
  random = zero,
) => settle(markSending(outbox, key), key, result, now, random);

// Writes to every object and list inside a value, as a careless caller might.
function scribble(value: unknown): void {
  if (typeof value !== 'object' || value === null) return;
  Object.values(value).forEach(scribble);
  if (Array.isArray(value)) value.push('scribbled');
  else Reflect.set(value, 'scribbled', true);
}

// The one sentence that content which is no plain JSON is refused with.
const notPlain = 'A queued command holds only plain JSON.';

// What stops a command from being queued: the message of the TypeError, or
// 'queued' when nothing does. An error of another kind is answered as it is,
// and so equals no message.
const refusalOf = (queue: () => unknown): unknown => {
  try {
    queue();
    return 'queued';
  } catch (error) {
    return error instanceof TypeError ? error.message : error;
  }
};

// `count` lists or objects inside one another around `core`: `wrap` puts
// each around what the one before it made.
function nest(
  count: number,
  wrap: (inner: unknown) => unknown,
  core: unknown,
): unknown {
  let value = core;
  for (let made = 0; made < count; made += 1) value = wrap(value);
  return value;
}
const inList = (inner: unknown): unknown => [inner];
const inObject = (inner: unknown): unknown => ({ inside: inner });

test('D07 backoff waits 1, 2, 4, 8 and 16 seconds, and jitter adds less than a quarter', () => {
  const waits = (random: () => number) =>
    [1, 2, 3, 4, 5].map((retry) => backoffMs(retry, random));
  expect(waits(zero)).toEqual([1000, 2000, 4000, 8000, 16000]);
  expect(waits(half)).toEqual([1125, 2250, 4500, 9000, 18000]);

  const longest = waits(nearlyOne);
  [1000, 2000, 4000, 8000, 16000].forEach((documented, index) => {
    expect(longest[index]).toBeGreaterThanOrEqual(documented);
    expect(longest[index]).toBeLessThan(documented * 1.25);
  });
});

test('D07 Save online queues one waiting save that holds its own copy of the listing', () => {
  const draft = listing();
  const empty: Outbox = [];
  const queued = enqueueSave(empty, { ...saveIntent(), content: draft });
  expect(empty).toEqual([]);
  expect(queued).toStrictEqual([save()]);

  // Edits made after the tap must not reach the queued command.
  draft.place.name = 'Edited later';
  draft.legs.push('ride');
  expect(queued).toStrictEqual([save()]);
  expect(requestOf(queued[0])).toStrictEqual(saveRequest);

  // The body handed out for sending is a copy as well. Writing to it cannot
  // change the command, which must be the same on every send.
  scribble(requestOf(queued[0]));
  expect(queued).toStrictEqual([save()]);
  expect(requestOf(queued[0])).toStrictEqual(saveRequest);
});

test('D07 a command holds only what JSON holds exactly, so content that JSON would change is refused', () => {
  const queueing = (content: unknown) => () =>
    enqueueSave([], { ...saveIntent(), content });
  const gap: unknown[] = [];
  gap[1] = 'walk';
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  const ring: unknown[] = [];
  ring.push(ring);

  // Each is refused in the module's own sentence and never in the engine's:
  // its error for content that holds itself quotes keys of that content. All
  // stand in one comparison, so that a failure shows each that was not.
  const refused = [
    // JSON writes these numbers as null, which the server reads as unknown.
    { fare: Number.NaN },
    { fares: [Number.POSITIVE_INFINITY] },
    // JSON drops these members, and the server wants every key.
    { fare: undefined },
    { fare: () => 2000 },
    // JSON writes these as something else.
    { at: new Date(0) },
    { stops: new Set(['pier']) },
    gap,
    // JSON cannot write these at all.
    undefined,
    { fare: BigInt(2000) },
    loop,
    ring,
  ];
  expect(refused.map((content) => refusalOf(queueing(content)))).toStrictEqual(
    refused.map(() => notPlain),
  );

  // The save behind a submit is held to the same rule, in the same sentence.
  for (const content of [{ fare: Number.NaN }, loop])
    expect(
      refusalOf(() => enqueueSubmit([], { ...submitIntent(), content })),
    ).toBe(notPlain);

  // Text, finite numbers, true, false, null, lists and plain objects are kept
  // as given, in a copy.
  const plain = {
    name: 'Demo Falls',
    fare: 0,
    hours: 1.5,
    open: false,
    note: null,
    legs: [],
    stops: [1, 'walk', null, { covered: true }],
  };
  const [queued] = enqueueSave([], { ...saveIntent(), content: plain });
  expect(queued.content).toStrictEqual(plain);
  expect(queued.content).not.toBe(plain);
});

test('D07 a listing nests at most 64 lists and objects inside one another, the listing itself counted', () => {
  const queueing = (content: unknown) => () =>
    enqueueSave([], { ...saveIntent(), content });
  const inBoth = (inner: unknown): unknown => [{ inside: inner }];

  // A fare in the innermost is neither a list nor an object and is not
  // counted, and two nests side by side do not add up.
  const deepest = [
    nest(64, inList, 2000),
    nest(64, inObject, 2000),
    nest(32, inBoth, 2000),
    [nest(63, inList, 2000), nest(63, inObject, 2000)],
  ];
  for (const content of deepest) {
    const [queued] = enqueueSave([], { ...saveIntent(), content });
    expect(queued.content).toStrictEqual(content);
    expect(queued.content).not.toBe(content);
  }

  // One more is refused, whatever it is and wherever it stands. Every row
  // stands in one comparison, so that a failure names each listing that was
  // taken after all.
  expect({
    '65 lists': refusalOf(queueing(nest(65, inList, 2000))),
    '65 objects': refusalOf(queueing(nest(65, inObject, 2000))),
    '65 of the two in turn': refusalOf(queueing([nest(32, inBoth, 2000)])),
    '64 lists around an empty object': refusalOf(
      queueing(nest(64, inList, {})),
    ),
    '64 objects around an empty list': refusalOf(
      queueing(nest(64, inObject, [])),
    ),
    '64 lists inside a listing, beside a fare': refusalOf(
      queueing({ fare: 2000, legs: nest(64, inList, 'walk') }),
    ),
    'the save behind a submit, 65 lists': refusalOf(() =>
      enqueueSubmit([], {
        ...submitIntent(),
        content: nest(65, inList, 2000),
      }),
    ),
  }).toStrictEqual({
    '65 lists': notPlain,
    '65 objects': notPlain,
    '65 of the two in turn': notPlain,
    '64 lists around an empty object': notPlain,
    '64 objects around an empty list': notPlain,
    '64 lists inside a listing, beside a fare': notPlain,
    'the save behind a submit, 65 lists': notPlain,
  });
});

test('D07 a list with a gap or a named member is refused, and a long list of gaps is not built out to be refused', () => {
  const queueing = (content: unknown) => () =>
    enqueueSave([], { ...saveIntent(), content });

  // JSON writes the indexes of a list and drops `via`.
  const named: unknown[] = ['ride', 'walk'];
  Reflect.set(named, 'via', 'pier');
  // As many keys as its length, and they are not its indexes.
  const gapAndName: unknown[] = [];
  gapAndName[1] = 'walk';
  Reflect.set(gapAndName, 'via', 'pier');
  expect(Object.keys(gapAndName)).toStrictEqual(['1', 'via']);
  expect(gapAndName).toHaveLength(2);
  // A length set past the last member: the keys are indexes, each in its
  // place, and there are too few of them. JSON writes null for the rest.
  const short: unknown[] = ['ride'];
  short.length = 2;
  expect(Object.keys(short)).toStrictEqual(['0']);
  expect(JSON.stringify(short)).toBe('["ride",null]');

  // Ten million gaps and one member. Building such a list out reads every
  // index, so the reads are counted here: past a hundred of them the list
  // stops whoever reads it with an error of its own, which is no TypeError.
  const sparse: unknown[] = [];
  sparse[10_000_000] = 'walk';
  expect(sparse.length).toBe(10_000_001);
  let reads = 0;
  const counted = new Proxy(sparse, {
    get(list, key, receiver) {
      if (typeof key === 'string' && /^[0-9]+$/.test(key)) {
        reads += 1;
        if (reads > 100) throw new Error('The list was read index by index.');
      }
      const member: unknown = Reflect.get(list, key, receiver);
      return member;
    },
  });

  expect({
    'a named member': refusalOf(queueing(named)),
    'a gap and a named member': refusalOf(queueing(gapAndName)),
    'a gap at the end': refusalOf(queueing(short)),
    'ten million gaps, the reads counted': refusalOf(queueing(counted)),
  }).toStrictEqual({
    'a named member': notPlain,
    'a gap and a named member': notPlain,
    'a gap at the end': notPlain,
    'ten million gaps, the reads counted': notPlain,
  });
  expect(reads).toBe(0);
  // The list itself, with nothing counting, is refused the same way.
  expect(refusalOf(queueing(sparse))).toBe(notPlain);
});

test('D07 a listing that holds -0 is taken, and the command is frozen with 0', () => {
  // JSON writes -0 as 0, which is the same number to the server. So it is
  // let by and not refused: this test is here for the record.
  const [queued] = enqueueSave([], { ...saveIntent(), content: { fee: -0 } });
  // toStrictEqual compares numbers as Object.is does, so it tells the two
  // apart.
  expect(queued.content).toStrictEqual({ fee: 0 });
  expect(queued.content).not.toStrictEqual({ fee: -0 });
});

test('D07 an object with no prototype is plain JSON, and is frozen as a plain object', () => {
  const place: Record<string, unknown> = Object.create(null);
  place.name = 'Demo Falls';
  const content: Record<string, unknown> = Object.create(null);
  content.place = place;
  content.legs = ['ride', 'walk'];
  expect(Object.getPrototypeOf(content)).toBeNull();
  expect(Object.getPrototypeOf(content.place)).toBeNull();

  expect(enqueueSave([], { ...saveIntent(), content })).toStrictEqual([save()]);
});

test('D07 Submit queues the save first and a submit that is blocked behind it', () => {
  const draft = listing();
  const queued = enqueueSubmit([], { ...submitIntent(), content: draft });
  expect(queued).toStrictEqual([save(), submit()]);

  draft.place.name = 'Edited later';
  expect(queued).toStrictEqual([save(), submit()]);
});

test('D07 a second tap queues nothing while the revision has unfinished work', () => {
  const again = { ...saveIntent(), idempotencyKey: laterSaveKey };
  const submitAgain = {
    ...submitIntent(),
    saveKey: laterSaveKey,
    submitKey: laterSubmitKey,
  };

  const saving = enqueueSave([], saveIntent());
  expect(saving).toHaveLength(1);
  expect(enqueueSave(saving, again)).toBe(saving);
  expect(enqueueSubmit(saving, submitAgain)).toBe(saving);

  const submitting = enqueueSubmit([], submitIntent());
  expect(submitting).toHaveLength(2);
  expect(enqueueSave(submitting, again)).toBe(submitting);
  expect(enqueueSubmit(submitting, submitAgain)).toBe(submitting);

  // Unfinished is anything but done, whatever stopped it.
  const done = {
    status: 'done',
    receipt: { editVersion: 4, submittedAt: null },
  } as const;
  const unfinished: Outbox[] = [
    [save({ status: 'sending', uncertain: true })],
    [
      save({
        retries: 1,
        notBefore: 11_000,
        uncertain: true,
        problem: unanswered,
      }),
    ],
    [
      save({
        status: 'paused',
        pause: 'failed',
        retries: 5,
        uncertain: true,
        problem: unanswered,
      }),
    ],
    [save(done), submit({ status: 'waiting', expectedEditVersion: 4 })],
  ];
  for (const outbox of unfinished) {
    expect(enqueueSave(outbox, again)).toBe(outbox);
    expect(enqueueSubmit(outbox, submitAgain)).toBe(outbox);
  }
});

test('D07 a revision whose commands are done can be queued again, and revisions queue independently', () => {
  const finished = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
  ];
  const later = '2026-12-22T02:45:00.000Z';
  expect(
    enqueueSave(finished, {
      revisionId,
      expectedEditVersion: 4,
      content: listing(),
      idempotencyKey: laterSaveKey,
      issuedAt: later,
    }),
  ).toStrictEqual([
    finished[0],
    save({
      idempotencyKey: laterSaveKey,
      issuedAt: later,
      expectedEditVersion: 4,
    }),
  ]);
  expect(
    enqueueSubmit(finished, {
      revisionId,
      expectedEditVersion: 4,
      content: listing(),
      saveKey: laterSaveKey,
      submitKey: laterSubmitKey,
      issuedAt: later,
    }),
  ).toStrictEqual([
    finished[0],
    save({
      idempotencyKey: laterSaveKey,
      issuedAt: later,
      expectedEditVersion: 4,
    }),
    submit({ idempotencyKey: laterSubmitKey, issuedAt: later }),
  ]);

  const one = enqueueSave([], saveIntent());
  const both = enqueueSubmit(one, {
    ...submitIntent(),
    revisionId: otherRevisionId,
    saveKey: otherSaveKey,
    submitKey: otherSubmitKey,
  });
  expect(both).toStrictEqual([
    save(),
    save({ revisionId: otherRevisionId, idempotencyKey: otherSaveKey }),
    submit({ revisionId: otherRevisionId, idempotencyKey: otherSubmitKey }),
  ]);
});

test('D07 a queued command keeps its key, time and body through five retries, a restart and a resume', () => {
  let outbox = enqueueSave([], saveIntent());
  expect(requestOf(outbox[0])).toStrictEqual(saveRequest);

  for (let retry = 1; retry <= 5; retry += 1) {
    outbox = markSending(outbox, saveKey);
    expect(requestOf(outbox[0])).toStrictEqual(saveRequest);
    outbox = settle(outbox, saveKey, noAnswer, 10_000, half);
    expect(outbox[0].retries).toBe(retry);
    expect(requestOf(outbox[0])).toStrictEqual(saveRequest);
  }

  // The app is killed during the sixth send and started again.
  outbox = recover(markSending(outbox, saveKey));
  expect(outbox[0].status).toBe('waiting');
  expect(requestOf(outbox[0])).toStrictEqual(saveRequest);

  // The sixth send gets no answer either, and the person tries again.
  outbox = send(outbox, saveKey, noAnswer, 10_000, half);
  expect(outbox[0].status).toBe('paused');
  outbox = resume(outbox, saveKey);
  expect(outbox[0].status).toBe('waiting');
  expect(requestOf(outbox[0])).toStrictEqual(saveRequest);
});

test('D07 a save sends exactly five fields, a submit four, and a blocked submit has no request', () => {
  const queued = enqueueSubmit([], submitIntent());
  expect(Object.keys(requestOf(queued[0]) ?? {})).toEqual([
    'idempotencyKey',
    'issuedAt',
    'revisionId',
    'expectedEditVersion',
    'content',
  ]);
  expect(requestOf(queued[1])).toBeNull();

  const savedOnline = send(queued, saveKey, saved);
  expect(Object.keys(requestOf(savedOnline[1]) ?? {})).toEqual([
    'idempotencyKey',
    'issuedAt',
    'revisionId',
    'expectedEditVersion',
  ]);
  expect(requestOf(savedOnline[1])).toStrictEqual(submitRequest);
});

test('D07 a submit is never sent before its save is done, and then names the version the save produced', () => {
  const queued = enqueueSubmit([], submitIntent());
  expect(nextToSend(queued, 0)).toBe(queued[0]);

  const sending = markSending(queued, saveKey);
  expect(sending.map((entry) => entry.status)).toEqual(['sending', 'blocked']);
  expect(nextToSend(sending, 0)).toBeNull();

  const retrying = settle(sending, saveKey, noAnswer, 10_000, zero);
  expect(retrying.map((entry) => entry.status)).toEqual(['waiting', 'blocked']);
  expect(nextToSend(retrying, 10_500)).toBeNull();

  const paused = settle(
    sending,
    saveKey,
    { kind: 'refused', code: 'CONFLICT' },
    0,
    zero,
  );
  expect(paused.map((entry) => entry.status)).toEqual(['paused', 'blocked']);
  expect(nextToSend(paused, 0)).toBeNull();
  // The submit cannot be pushed ahead by its key either.
  expect(markSending(paused, submitKey)).toBe(paused);

  const savedOnline = settle(sending, saveKey, saved, 0, zero);
  expect(savedOnline).toStrictEqual([
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    submit({ status: 'waiting', expectedEditVersion: 4 }),
  ]);
  expect(nextToSend(savedOnline, 0)).toBe(savedOnline[1]);
  expect(requestOf(savedOnline[1])).toStrictEqual(submitRequest);

  const submitted = send(savedOnline, submitKey, {
    kind: 'ok',
    editVersion: 4,
    submittedAt,
  });
  expect(submitted[1]).toStrictEqual(
    submit({
      status: 'done',
      expectedEditVersion: 4,
      receipt: { editVersion: 4, submittedAt },
    }),
  );
});

test('D07 a finished save releases only the submit of its own revision', () => {
  const queued = enqueueSubmit(enqueueSubmit([], submitIntent()), {
    ...submitIntent(),
    revisionId: otherRevisionId,
    expectedEditVersion: 7,
    saveKey: otherSaveKey,
    submitKey: otherSubmitKey,
  });
  const versions = (outbox: Outbox) =>
    outbox.map((entry) => [entry.status, entry.expectedEditVersion]);
  expect(versions(queued)).toEqual([
    ['waiting', 3],
    ['blocked', null],
    ['waiting', 7],
    ['blocked', null],
  ]);

  const first = send(queued, saveKey, saved);
  expect(versions(first)).toEqual([
    ['done', 3],
    ['waiting', 4],
    ['waiting', 7],
    ['blocked', null],
  ]);

  const second = send(first, otherSaveKey, { kind: 'ok', editVersion: 8 });
  expect(versions(second)).toEqual([
    ['done', 3],
    ['waiting', 4],
    ['done', 7],
    ['waiting', 8],
  ]);
});

test('D07 only one command is sent at a time', () => {
  const second = save({
    revisionId: otherRevisionId,
    idempotencyKey: otherSaveKey,
  });
  const queued: Outbox = [save(), second];
  expect(nextToSend(queued, 0)).toBe(queued[0]);

  const sending = markSending(queued, saveKey);
  // A first send raises no doubt until it goes unanswered.
  expect(sending).toStrictEqual([save({ status: 'sending' }), second]);
  expect(nextToSend(sending, 0)).toBeNull();
  expect(markSending(sending, otherSaveKey)).toBe(sending);
  expect(markSending(sending, saveKey)).toBe(sending);

  const answered = settle(sending, saveKey, saved, 0, zero);
  expect(nextToSend(answered, 0)).toBe(answered[1]);
});

test('D07 only a waiting command is sent', () => {
  const paused = [
    save({
      status: 'paused',
      pause: 'conflict',
      problem: { code: 'CONFLICT', fieldErrors: null },
    }),
  ];
  expect(markSending(paused, saveKey)).toBe(paused);

  const done = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
  ];
  expect(markSending(done, saveKey)).toBe(done);

  // A submit behind its save, and a key the outbox does not hold.
  const queued: Outbox = [save(), submit()];
  expect(markSending(queued, submitKey)).toBe(queued);
  expect(markSending(queued, otherSaveKey)).toBe(queued);
});

test('D07 an unanswered send is retried after the backoff and not before', () => {
  const retrying = send([save()], saveKey, noAnswer, 10_000);
  expect(retrying).toStrictEqual([
    save({
      retries: 1,
      notBefore: 11_000,
      uncertain: true,
      problem: unanswered,
    }),
  ]);
  expect(nextToSend(retrying, 10_999)).toBeNull();
  expect(nextToSend(retrying, 11_000)).toBe(retrying[0]);

  // The wait is over once the resend starts.
  expect(markSending(retrying, saveKey)).toStrictEqual([
    save({
      status: 'sending',
      retries: 1,
      uncertain: true,
      problem: unanswered,
    }),
  ]);
});

test('D07 a command waiting out its backoff does not hold up another revision', () => {
  const backingOff = save({
    retries: 1,
    notBefore: 11_000,
    uncertain: true,
    problem: unanswered,
  });
  const ready = save({
    revisionId: otherRevisionId,
    idempotencyKey: otherSaveKey,
  });
  const queued: Outbox = [backingOff, ready];
  expect(nextToSend(queued, 10_999)).toBe(ready);
  expect(nextToSend(queued, 11_000)).toBe(backingOff);
});

test('D07 a longer Retry-After replaces the backoff and a shorter one does not', () => {
  const limited = (retryAfterSeconds: number): SendResult => ({
    kind: 'refused',
    code: 'RATE_LIMITED',
    retryAfterSeconds,
  });
  const rateLimited: SendProblem = { code: 'RATE_LIMITED', fieldErrors: null };
  expect(send([save()], saveKey, limited(30), 10_000)).toStrictEqual([
    save({ retries: 1, notBefore: 40_000, problem: rateLimited }),
  ]);

  // The fifth retry backs off 16 seconds, which a wait of one cannot shorten.
  const fourUsed = [save({ status: 'sending', retries: 4 })];
  expect(settle(fourUsed, saveKey, limited(1), 10_000, zero)).toStrictEqual([
    save({ retries: 5, notBefore: 26_000, problem: rateLimited }),
  ]);

  // The server's wait is compared with the backoff as jittered.
  expect(send([save()], saveKey, limited(1), 10_000, half)).toStrictEqual([
    save({ retries: 1, notBefore: 11_125, problem: rateLimited }),
  ]);

  const busy: SendProblem = { code: 'UNAVAILABLE', fieldErrors: null };
  expect(
    send([save()], saveKey, { kind: 'refused', code: 'UNAVAILABLE' }, 10_000),
  ).toStrictEqual([save({ retries: 1, notBefore: 11_000, problem: busy })]);
  expect(
    send(
      [save()],
      saveKey,
      { kind: 'refused', code: 'UNAVAILABLE', retryAfterSeconds: 30 },
      10_000,
    ),
  ).toStrictEqual([save({ retries: 1, notBefore: 40_000, problem: busy })]);

  // A gateway's 503 is no envelope, yet it can name a wait.
  expect(
    send(
      [save()],
      saveKey,
      { kind: 'no-answer', retryAfterSeconds: 30 },
      10_000,
    ),
  ).toStrictEqual([
    save({
      retries: 1,
      notBefore: 40_000,
      uncertain: true,
      problem: unanswered,
    }),
  ]);
});

test('D07 a wait counts only from zero to 86,400 seconds, and anything else counts as none', () => {
  const rateLimited: SendProblem = { code: 'RATE_LIMITED', fieldErrors: null };
  const busy: SendProblem = { code: 'UNAVAILABLE', fieldErrors: null };
  const refused = (code: string, retryAfterSeconds: number) =>
    send(
      [save()],
      saveKey,
      { kind: 'refused', code, retryAfterSeconds },
      10_000,
    );

  // A day is the longest wait the server's contract names. 1e306 seconds is a
  // finite number that is finite no longer once it is counted in milliseconds.
  expect(maxWaitSeconds).toBe(86_400);
  const none = [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    -30,
    -1,
    -0.001,
    86_400.5,
    86_401,
    1e306,
  ];
  for (const wait of none) {
    // A rate limit that names no wait cannot be waited out.
    expect(refused('RATE_LIMITED', wait)).toStrictEqual([
      save({ status: 'paused', pause: 'quota', problem: rateLimited }),
    ]);
    // The backoff alone decides.
    expect(refused('UNAVAILABLE', wait)).toStrictEqual([
      save({ retries: 1, notBefore: 11_000, problem: busy }),
    ]);
  }

  // Zero is a wait: try again, after the backoff.
  expect(refused('RATE_LIMITED', 0)).toStrictEqual([
    save({ retries: 1, notBefore: 11_000, problem: rateLimited }),
  ]);

  // So is half a second: the rate limit is retried, not paused. The backoff
  // of one second is the longer wait of the two.
  expect(refused('RATE_LIMITED', 0.5)).toStrictEqual([
    save({ retries: 1, notBefore: 11_000, problem: rateLimited }),
  ]);
  // Once the retries are used up, the half second is kept as it was named.
  expect(
    settle(
      [save({ status: 'sending', retries: 5 })],
      saveKey,
      { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 0.5 },
      10_000,
      zero,
    ),
  ).toStrictEqual([
    save({
      status: 'paused',
      pause: 'quota',
      retries: 5,
      notBefore: 10_500,
      problem: rateLimited,
    }),
  ]);

  // A day is honored to the second.
  expect(refused('RATE_LIMITED', 86_400)).toStrictEqual([
    save({ retries: 1, notBefore: 86_410_000, problem: rateLimited }),
  ]);

  // A wait named outside an envelope is held to the same bound: a second
  // past the day, two days and a number past every wait leave the backoff
  // alone to decide.
  const silent = (retryAfterSeconds: number) =>
    send([save()], saveKey, { kind: 'no-answer', retryAfterSeconds }, 10_000);
  for (const wait of [86_401, 172_800, 1e306])
    expect([wait, silent(wait)]).toStrictEqual([
      wait,
      [
        save({
          retries: 1,
          notBefore: 11_000,
          uncertain: true,
          problem: unanswered,
        }),
      ],
    ]);
  // The day itself is waited out.
  expect(silent(86_400)).toStrictEqual([
    save({
      retries: 1,
      notBefore: 86_410_000,
      uncertain: true,
      problem: unanswered,
    }),
  ]);
});

test('D07 a wait that is not a number counts as none', () => {
  const rateLimited: SendProblem = { code: 'RATE_LIMITED', fieldErrors: null };
  const conflict: SendProblem = { code: 'CONFLICT', fieldErrors: null };
  // The type lets a wait be a number and nothing else, but an answer comes
  // off the network. The cast is deliberate: it stands for a caller that
  // passes on whatever the answer held.
  const refused = (code: string, wait: unknown) =>
    send(
      [save()],
      saveKey,
      { kind: 'refused', code, retryAfterSeconds: wait as number },
      10_000,
    );

  // A rate limit that names no wait cannot be waited out, so it stops for the
  // person and keeps no time.
  const stopped = [
    save({ status: 'paused', pause: 'quota', problem: rateLimited }),
  ];
  // Every row stands in one comparison, so that a failure names each value
  // that was taken for a wait.
  expect({
    null: refused('RATE_LIMITED', null),
    'the text 30': refused('RATE_LIMITED', '30'),
    true: refused('RATE_LIMITED', true),
    'empty text': refused('RATE_LIMITED', ''),
    'an empty list': refused('RATE_LIMITED', []),
    // A conflict pauses either way. What it must not do is keep a time.
    'null on a conflict': refused('CONFLICT', null),
  }).toStrictEqual({
    null: stopped,
    'the text 30': stopped,
    true: stopped,
    'empty text': stopped,
    'an empty list': stopped,
    'null on a conflict': [
      save({ status: 'paused', pause: 'conflict', problem: conflict }),
    ],
  });
});

test('D07 the sixth failure in a row stops and waits for the person', () => {
  expect(maxRetries).toBe(5);

  const sixTimes = (result: SendResult) => {
    const waits: (number | null)[] = [];
    let outbox: Outbox = [save()];
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      outbox = send(outbox, saveKey, result);
      waits.push(outbox[0].notBefore);
    }
    return { waits, outbox };
  };

  const silent = sixTimes(noAnswer);
  expect(silent.waits).toEqual([1000, 2000, 4000, 8000, 16000, null]);
  expect(silent.outbox).toStrictEqual([
    save({
      status: 'paused',
      pause: 'failed',
      retries: 5,
      uncertain: true,
      problem: unanswered,
    }),
  ]);

  const busy = sixTimes({ kind: 'refused', code: 'UNAVAILABLE' });
  expect(busy.waits).toEqual([1000, 2000, 4000, 8000, 16000, null]);
  expect(busy.outbox).toStrictEqual([
    save({
      status: 'paused',
      pause: 'failed',
      retries: 5,
      problem: { code: 'UNAVAILABLE', fieldErrors: null },
    }),
  ]);

  const limited = sixTimes({
    kind: 'refused',
    code: 'RATE_LIMITED',
    retryAfterSeconds: 3,
  });
  // The last time is not a wait any more: it is kept for the screen.
  expect(limited.waits).toEqual([3000, 3000, 4000, 8000, 16000, 3000]);
  expect(limited.outbox).toStrictEqual([
    save({
      status: 'paused',
      pause: 'quota',
      retries: 5,
      notBefore: 3000,
      problem: { code: 'RATE_LIMITED', fieldErrors: null },
    }),
  ]);
});

test('D07 a command that stops after a rate limit keeps the time the server named', () => {
  const rateLimited: SendProblem = { code: 'RATE_LIMITED', fieldErrors: null };
  const fiveUsed = [save({ status: 'sending', retries: 5 })];
  // Jitter belongs to the backoff, not to the server's time.
  const stopped = settle(
    fiveUsed,
    saveKey,
    { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 90 },
    10_000,
    half,
  );
  expect(stopped).toStrictEqual([
    save({
      status: 'paused',
      pause: 'quota',
      retries: 5,
      notBefore: 100_000,
      problem: rateLimited,
    }),
  ]);

  // The time is for the screen. Nothing is sent until the person tries
  // again, and that is theirs to do at once.
  expect(nextToSend(stopped, 100_000)).toBeNull();
  expect(resume(stopped, saveKey)).toStrictEqual([
    save({ problem: rateLimited }),
  ]);
});

test('D07 a refusal that waiting cannot fix pauses at once, each for its own reason', () => {
  const stopped = (code: string) =>
    send([save()], saveKey, { kind: 'refused', code }, 10_000)[0];
  const paused = (
    pause: PauseReason,
    code: SendProblem['code'],
    uncertain = false,
  ) =>
    save({
      status: 'paused',
      pause,
      uncertain,
      problem: { code, fieldErrors: null },
    });

  expect(stopped('RATE_LIMITED')).toStrictEqual(
    paused('quota', 'RATE_LIMITED'),
  );
  expect(stopped('UNAUTHENTICATED')).toStrictEqual(
    paused('sign-in', 'UNAUTHENTICATED'),
  );
  expect(stopped('CONFLICT')).toStrictEqual(paused('conflict', 'CONFLICT'));
  expect(stopped('FORBIDDEN')).toStrictEqual(paused('denied', 'FORBIDDEN'));
  expect(stopped('NOT_FOUND')).toStrictEqual(paused('denied', 'NOT_FOUND'));
  expect(stopped('VALIDATION_FAILED')).toStrictEqual(
    paused('rejected', 'VALIDATION_FAILED'),
  );
  expect(stopped('BAD_REQUEST')).toStrictEqual(
    paused('rejected', 'BAD_REQUEST'),
  );
  expect(stopped('TOO_LARGE')).toStrictEqual(paused('rejected', 'TOO_LARGE'));
  expect(stopped('KEY_REUSE')).toStrictEqual(paused('rejected', 'KEY_REUSE'));
  expect(stopped('REQUEST_EXPIRED')).toStrictEqual(
    paused('expired', 'REQUEST_EXPIRED'),
  );
  // Nothing promises that these undid the command's work.
  expect(stopped('INTERNAL')).toStrictEqual(paused('failed', 'INTERNAL', true));
  expect(stopped('TEAPOT')).toStrictEqual(paused('failed', 'INTERNAL', true));
});

test('D07 the field errors of a refusal are kept, and a later success clears the failure', () => {
  const fieldErrors = { 'content.place.name': 'required' };
  const rejected = send(
    [save()],
    saveKey,
    { kind: 'refused', code: 'VALIDATION_FAILED', fieldErrors },
    10_000,
  );
  // The entry holds its own copy, as it does of the listing.
  fieldErrors['content.place.name'] = 'changed later';
  expect(rejected).toStrictEqual([
    save({
      status: 'paused',
      pause: 'rejected',
      problem: {
        code: 'VALIDATION_FAILED',
        fieldErrors: { 'content.place.name': 'required' },
      },
    }),
  ]);

  const retrying = send([save()], saveKey, noAnswer, 10_000);
  expect(retrying[0].problem).toStrictEqual(unanswered);
  expect(send(retrying, saveKey, saved, 11_000)).toStrictEqual([
    save({
      status: 'done',
      retries: 1,
      receipt: { editVersion: 4, submittedAt: null },
    }),
  ]);
});

// What the server answers when a command is sent again after a send that got
// no answer.
const resent = (result: SendResult) =>
  send(send([save()], saveKey, noAnswer, 10_000), saveKey, result, 11_000);

// Answers the server gives before it looks for the command's receipt, or in
// more than one place. They say nothing about an earlier send.
const saysNothing: Record<string, SendResult> = {
  UNAUTHENTICATED: { kind: 'refused', code: 'UNAUTHENTICATED' },
  'RATE_LIMITED with a wait': {
    kind: 'refused',
    code: 'RATE_LIMITED',
    retryAfterSeconds: 30,
  },
  'RATE_LIMITED without one': { kind: 'refused', code: 'RATE_LIMITED' },
  FORBIDDEN: { kind: 'refused', code: 'FORBIDDEN' },
  NOT_FOUND: { kind: 'refused', code: 'NOT_FOUND' },
  UNAVAILABLE: { kind: 'refused', code: 'UNAVAILABLE' },
  KEY_REUSE: { kind: 'refused', code: 'KEY_REUSE' },
  REQUEST_EXPIRED: { kind: 'refused', code: 'REQUEST_EXPIRED' },
};

// Answers the server gives only once it has found no receipt, or for a fault
// in the body, which is the same in every send.
const provesUnsent: Record<string, SendResult> = {
  CONFLICT: { kind: 'refused', code: 'CONFLICT' },
  VALIDATION_FAILED: { kind: 'refused', code: 'VALIDATION_FAILED' },
  BAD_REQUEST: { kind: 'refused', code: 'BAD_REQUEST' },
  TOO_LARGE: { kind: 'refused', code: 'TOO_LARGE' },
};

test('D07 a refusal that says nothing about an earlier send leaves its doubt', () => {
  const silent = send([save()], saveKey, noAnswer, 10_000);
  expect(silent[0].uncertain).toBe(true);
  expect(cancel(silent, saveKey)).toBe(silent);

  for (const [answer, result] of Object.entries(saysNothing)) {
    const refused = resent(result);
    expect([answer, refused[0].uncertain]).toEqual([answer, true]);
    // What may have arrived is never cancelled as if it had not been sent.
    expect([answer, cancel(refused, saveKey) === refused]).toEqual([
      answer,
      true,
    ]);
    expect([answer, abandon(refused, saveKey)]).toEqual([answer, []]);
  }
});

test('D07 the same refusal of a first send leaves no doubt, so the command can be cancelled', () => {
  for (const [answer, result] of Object.entries(saysNothing)) {
    const refused = send([save()], saveKey, result, 10_000);
    expect([answer, refused[0].uncertain]).toEqual([answer, false]);
    expect([answer, cancel(refused, saveKey)]).toEqual([answer, []]);
    expect([answer, abandon(refused, saveKey) === refused]).toEqual([
      answer,
      true,
    ]);
  }
});

test('D07 a refusal given only when no send took effect ends the doubt', () => {
  for (const [answer, result] of Object.entries(provesUnsent)) {
    const refused = resent(result);
    expect([answer, refused[0].status, refused[0].uncertain]).toEqual([
      answer,
      'paused',
      false,
    ]);
    expect([answer, cancel(refused, saveKey)]).toEqual([answer, []]);
    expect([answer, abandon(refused, saveKey) === refused]).toEqual([
      answer,
      true,
    ]);
  }
});

test('D07 a command can be cancelled before it is sent and after the server refused it', () => {
  expect(cancel([save()], saveKey)).toEqual([]);

  const refused = send([save()], saveKey, {
    kind: 'refused',
    code: 'CONFLICT',
  });
  expect(refused[0]).toMatchObject({ status: 'paused', uncertain: false });
  expect(cancel(refused, saveKey)).toEqual([]);

  // A refusal that will be retried is just as certain.
  const busy = send([save()], saveKey, {
    kind: 'refused',
    code: 'UNAVAILABLE',
  });
  expect(busy[0]).toMatchObject({ status: 'waiting', uncertain: false });
  expect(cancel(busy, saveKey)).toEqual([]);
});

test('D07 a command that may have arrived, or is done, cannot be cancelled', () => {
  const sending = markSending([save()], saveKey);
  expect(sending[0].status).toBe('sending');
  expect(cancel(sending, saveKey)).toBe(sending);

  const retrying = settle(sending, saveKey, noAnswer, 0, zero);
  expect(retrying[0]).toMatchObject({ status: 'waiting', uncertain: true });
  expect(cancel(retrying, saveKey)).toBe(retrying);

  const gaveUp = [
    save({
      status: 'paused',
      pause: 'failed',
      retries: 5,
      uncertain: true,
      problem: unanswered,
    }),
  ];
  expect(cancel(gaveUp, saveKey)).toBe(gaveUp);

  const done = settle(sending, saveKey, saved, 0, zero);
  expect(done[0].status).toBe('done');
  expect(cancel(done, saveKey)).toBe(done);

  // A key the outbox does not hold.
  expect(cancel(gaveUp, submitKey)).toBe(gaveUp);
});

test('D07 cancelling a save also cancels the submit that waits for it, and nothing else', () => {
  const queued: Outbox = [
    save(),
    submit(),
    save({ revisionId: otherRevisionId, idempotencyKey: otherSaveKey }),
    submit({ revisionId: otherRevisionId, idempotencyKey: otherSubmitKey }),
  ];
  expect(cancel(queued, saveKey)).toStrictEqual([queued[2], queued[3]]);

  // Cancelling only the submit leaves its save to finish as a plain save.
  expect(cancel(queued, submitKey)).toStrictEqual([
    queued[0],
    queued[2],
    queued[3],
  ]);
});

test('D07 a later save leaves the finished submit of its revision alone', () => {
  const finished: Outbox = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    submit({
      status: 'done',
      expectedEditVersion: 4,
      receipt: { editVersion: 4, submittedAt },
    }),
  ];
  const later = save({ idempotencyKey: laterSaveKey, expectedEditVersion: 4 });

  // Removing the later save takes only a submit that still waits for a save.
  expect(cancel([...finished, later], laterSaveKey)).toStrictEqual(finished);
  const inDoubt = save({
    idempotencyKey: laterSaveKey,
    expectedEditVersion: 4,
    retries: 1,
    notBefore: 11_000,
    uncertain: true,
    problem: unanswered,
  });
  expect(abandon([...finished, inDoubt], laterSaveKey)).toStrictEqual(finished);

  // Its answer releases no submit either: the finished one keeps its receipt
  // and is not sent again.
  expect(
    send([...finished, later], laterSaveKey, { kind: 'ok', editVersion: 5 }),
  ).toStrictEqual([
    ...finished,
    save({
      idempotencyKey: laterSaveKey,
      expectedEditVersion: 4,
      status: 'done',
      receipt: { editVersion: 5, submittedAt: null },
    }),
  ]);
});

test('D07 a command whose outcome is unknown can be abandoned, and no other', () => {
  const gaveUp = [
    save({
      status: 'paused',
      pause: 'failed',
      retries: 5,
      uncertain: true,
      problem: unanswered,
    }),
  ];
  expect(abandon(gaveUp, saveKey)).toEqual([]);

  const retrying = [
    save({
      retries: 1,
      notBefore: 11_000,
      uncertain: true,
      problem: unanswered,
    }),
  ];
  expect(abandon(retrying, saveKey)).toEqual([]);

  // Not while it is being sent again: that answer is still to come.
  const resending = markSending(retrying, saveKey);
  expect(resending[0]).toMatchObject({ status: 'sending', uncertain: true });
  expect(abandon(resending, saveKey)).toBe(resending);

  // Never sent, refused outright or finished: nothing about it is unknown.
  const known: Outbox[] = [
    [save()],
    [
      save({
        status: 'paused',
        pause: 'conflict',
        problem: { code: 'CONFLICT', fieldErrors: null },
      }),
    ],
    [save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } })],
  ];
  for (const outbox of known) expect(abandon(outbox, saveKey)).toBe(outbox);

  // A submit that still waits for its save was never sent, and a key the
  // outbox does not hold names nothing.
  const queued: Outbox = [save(), submit()];
  expect(abandon(queued, submitKey)).toBe(queued);
  expect(abandon(gaveUp, submitKey)).toBe(gaveUp);
});

test('D07 abandoning a save takes the submit that waits for it along and frees the revision', () => {
  const again = { ...saveIntent(), idempotencyKey: laterSaveKey };
  const queued: Outbox = [
    save({
      retries: 1,
      notBefore: 11_000,
      uncertain: true,
      problem: unanswered,
    }),
    submit(),
    save({ revisionId: otherRevisionId, idempotencyKey: otherSaveKey }),
    submit({ revisionId: otherRevisionId, idempotencyKey: otherSubmitKey }),
  ];
  expect(enqueueSave(queued, again)).toBe(queued);

  const abandoned = abandon(queued, saveKey);
  expect(abandoned).toStrictEqual([queued[2], queued[3]]);
  expect(enqueueSave(abandoned, again)).toStrictEqual([
    queued[2],
    queued[3],
    save({ idempotencyKey: laterSaveKey }),
  ]);

  // An abandoned submit leaves its finished save where it is.
  const submitting: Outbox = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    submit({
      status: 'paused',
      expectedEditVersion: 4,
      pause: 'failed',
      retries: 5,
      uncertain: true,
      problem: unanswered,
    }),
  ];
  expect(abandon(submitting, submitKey)).toStrictEqual([submitting[0]]);
});

test('D07 exactly one of cancel and abandon removes an idle command, and neither one that is being sent or done', () => {
  const statuses = ['blocked', 'waiting', 'sending', 'paused', 'done'] as const;
  const removedBy: Record<string, string[]> = {};
  for (const status of statuses)
    for (const uncertain of [false, true]) {
      const outbox = [save({ status, uncertain })];
      removedBy[`${status}${uncertain ? ', in doubt' : ''}`] = [
        ...(cancel(outbox, saveKey) === outbox ? [] : ['cancel']),
        ...(abandon(outbox, saveKey) === outbox ? [] : ['abandon']),
      ];
    }
  expect(removedBy).toEqual({
    blocked: ['cancel'],
    'blocked, in doubt': ['abandon'],
    waiting: ['cancel'],
    'waiting, in doubt': ['abandon'],
    sending: [],
    'sending, in doubt': [],
    paused: ['cancel'],
    'paused, in doubt': ['abandon'],
    done: [],
    'done, in doubt': [],
  });
});

test('D07 a key is used once, so a command whose key the outbox holds is not queued', () => {
  const finished = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
  ];
  const elsewhere = { ...submitIntent(), revisionId: otherRevisionId };

  // The revision is free again, but the key is not.
  expect(enqueueSave(finished, saveIntent())).toBe(finished);
  // Nor is it free for another revision, as either key of a submit.
  expect(
    enqueueSave(finished, { ...saveIntent(), revisionId: otherRevisionId }),
  ).toBe(finished);
  expect(
    enqueueSubmit(finished, { ...elsewhere, submitKey: laterSubmitKey }),
  ).toBe(finished);
  expect(
    enqueueSubmit(finished, {
      ...elsewhere,
      saveKey: laterSaveKey,
      submitKey: saveKey,
    }),
  ).toBe(finished);

  // One key cannot name both commands of a submit.
  const empty: Outbox = [];
  expect(enqueueSubmit(empty, { ...submitIntent(), submitKey: saveKey })).toBe(
    empty,
  );
});

test('D07 an ID in another letter case is the same ID, as the server compares them', () => {
  const upper = (id: string) => id.toUpperCase();
  for (const id of [revisionId, saveKey, submitKey]) {
    expect(upper(id)).not.toBe(id);
    expect(sameId(upper(id), id)).toBe(true);
    expect(sameId(id, upper(id))).toBe(true);
  }
  expect(sameId(saveKey, otherSaveKey)).toBe(false);

  // A second tap that names the revision in capitals queues nothing.
  const queued = enqueueSave([], saveIntent());
  expect(
    enqueueSave(queued, {
      ...saveIntent(),
      revisionId: upper(revisionId),
      idempotencyKey: otherSaveKey,
    }),
  ).toBe(queued);
  expect(
    enqueueSubmit(queued, {
      ...submitIntent(),
      revisionId: upper(revisionId),
      saveKey: otherSaveKey,
      submitKey: otherSubmitKey,
    }),
  ).toBe(queued);

  // A key the outbox holds is held in capitals too, for any revision.
  expect(
    enqueueSave(queued, {
      ...saveIntent(),
      revisionId: otherRevisionId,
      idempotencyKey: upper(saveKey),
    }),
  ).toBe(queued);
  expect(
    enqueueSubmit(queued, {
      ...submitIntent(),
      revisionId: otherRevisionId,
      saveKey: otherSaveKey,
      submitKey: upper(saveKey),
    }),
  ).toBe(queued);
  // And one key in two cases cannot name both commands of a submit.
  const empty: Outbox = [];
  expect(
    enqueueSubmit(empty, { ...submitIntent(), submitKey: upper(saveKey) }),
  ).toBe(empty);

  // Every step finds a command by its key in either case. The IDs stay as
  // they were queued: a command is sent exactly as it was frozen.
  const pair = enqueueSubmit([], submitIntent());
  const sending = markSending(pair, upper(saveKey));
  expect(sending).toStrictEqual([save({ status: 'sending' }), submit()]);
  expect(settle(sending, upper(saveKey), saved, 0, zero)).toStrictEqual([
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    submit({ status: 'waiting', expectedEditVersion: 4 }),
  ]);
  expect(cancel(pair, upper(saveKey))).toStrictEqual([]);
  expect(cancel(pair, upper(submitKey))).toStrictEqual([save()]);

  const conflict: SendProblem = { code: 'CONFLICT', fieldErrors: null };
  const paused = [
    save({ status: 'paused', pause: 'conflict', problem: conflict }),
  ];
  expect(resume(paused, upper(saveKey))).toStrictEqual([
    save({ problem: conflict }),
  ]);
  const inDoubt = [save({ uncertain: true, problem: unanswered })];
  expect(abandon(inDoubt, upper(saveKey))).toStrictEqual([]);

  // A save releases the submit of its revision, and takes it along when it
  // is cancelled, in whichever case each of the two names the revision.
  const capitals = submit({ revisionId: upper(revisionId) });
  expect(
    settle([save({ status: 'sending' }), capitals], saveKey, saved, 0, zero),
  ).toStrictEqual([
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    { ...capitals, status: 'waiting', expectedEditVersion: 4 },
  ]);
  expect(cancel([save(), capitals], saveKey)).toStrictEqual([]);

  // A command queued with its IDs in capitals holds them in capitals, and
  // its request names them so. The three are written out, not made here.
  const capitalRevision = '00000000-0000-4000-8000-0000000000A1';
  const capitalSaveKey = '00000000-0000-4000-8000-0000000000B1';
  const capitalSubmitKey = '00000000-0000-4000-8000-0000000000B2';
  const capitalSave = save({
    revisionId: capitalRevision,
    idempotencyKey: capitalSaveKey,
  });
  const capitalSaveRequest = {
    idempotencyKey: capitalSaveKey,
    issuedAt,
    revisionId: capitalRevision,
    expectedEditVersion: 3,
    content: { place: { name: 'Demo Falls' }, legs: ['ride', 'walk'] },
  };

  const alone = enqueueSave([], {
    ...saveIntent(),
    revisionId: capitalRevision,
    idempotencyKey: capitalSaveKey,
  });
  expect(alone).toStrictEqual([capitalSave]);
  expect(requestOf(alone[0])).toStrictEqual(capitalSaveRequest);

  const together = enqueueSubmit([], {
    ...submitIntent(),
    revisionId: capitalRevision,
    saveKey: capitalSaveKey,
    submitKey: capitalSubmitKey,
  });
  expect(together).toStrictEqual([
    capitalSave,
    submit({ revisionId: capitalRevision, idempotencyKey: capitalSubmitKey }),
  ]);
  expect(requestOf(together[0])).toStrictEqual(capitalSaveRequest);
  // The save is answered under its key in small letters, and the submit it
  // releases still names its IDs in capitals.
  const released = send(together, saveKey, saved);
  expect(requestOf(released[1])).toStrictEqual({
    idempotencyKey: capitalSubmitKey,
    issuedAt,
    revisionId: capitalRevision,
    expectedEditVersion: 4,
  });
});

test('D07 try again resends a paused command unchanged with its retries counted afresh', () => {
  const gaveUp = [
    save({
      status: 'paused',
      pause: 'failed',
      retries: 5,
      uncertain: true,
      problem: unanswered,
    }),
  ];
  const resumed = resume(gaveUp, saveKey);
  expect(resumed).toStrictEqual([
    save({ uncertain: true, problem: unanswered }),
  ]);
  expect(requestOf(resumed[0])).toStrictEqual(saveRequest);

  // The step after signing in again.
  const signedOut: SendProblem = { code: 'UNAUTHENTICATED', fieldErrors: null };
  const stopped = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    submit({
      status: 'paused',
      expectedEditVersion: 4,
      pause: 'sign-in',
      retries: 2,
      problem: signedOut,
    }),
  ];
  expect(resume(stopped, submitKey)).toStrictEqual([
    stopped[0],
    submit({ status: 'waiting', expectedEditVersion: 4, problem: signedOut }),
  ]);

  // Only a paused command can be resumed.
  expect(resume(resumed, saveKey)).toBe(resumed);
  expect(resume(gaveUp, submitKey)).toBe(gaveUp);
});

test('D07 after a restart a command that was being sent waits again and may have arrived', () => {
  const backingOff = save({
    revisionId: otherRevisionId,
    idempotencyKey: otherSaveKey,
    retries: 2,
    notBefore: 14_000,
    uncertain: true,
    problem: unanswered,
  });
  const killed: Outbox = [save({ status: 'sending' }), submit(), backingOff];
  const recovered = recover(killed);
  expect(recovered).toStrictEqual([
    save({ uncertain: true }),
    submit(),
    backingOff,
  ]);
  expect(nextToSend(recovered, 0)).toBe(recovered[0]);

  // Nothing is being sent any more.
  expect(recover(recovered)).toBe(recovered);
  expect(cancel(recovered, saveKey)).toBe(recovered);

  // Signed out before the resend. The server says so before it looks for
  // the receipt, so what the lost send did is still unknown.
  const signedOut = send(recovered, saveKey, {
    kind: 'refused',
    code: 'UNAUTHENTICATED',
  });
  expect(signedOut[0]).toStrictEqual(
    save({
      status: 'paused',
      pause: 'sign-in',
      uncertain: true,
      problem: { code: 'UNAUTHENTICATED', fieldErrors: null },
    }),
  );
  expect(cancel(signedOut, saveKey)).toBe(signedOut);
});

test('D07 finished commands leave only when cleared, and the rest keep their order', () => {
  const savedOnline = send(enqueueSubmit([], submitIntent()), saveKey, saved);
  expect(savedOnline.map((entry) => entry.status)).toEqual(['done', 'waiting']);

  // The submit already carries the version its save produced.
  const cleared = clearDone(savedOnline);
  expect(cleared).toStrictEqual([
    submit({ status: 'waiting', expectedEditVersion: 4 }),
  ]);
  expect(requestOf(cleared[0])).toStrictEqual(submitRequest);
  expect(nextToSend(cleared, 0)).toBe(cleared[0]);

  const mixed: Outbox = [
    save({ status: 'done', receipt: { editVersion: 4, submittedAt: null } }),
    save({
      revisionId: otherRevisionId,
      idempotencyKey: otherSaveKey,
      status: 'paused',
      pause: 'conflict',
      problem: { code: 'CONFLICT', fieldErrors: null },
    }),
    submit({
      status: 'done',
      expectedEditVersion: 4,
      receipt: { editVersion: 4, submittedAt },
    }),
    submit({ revisionId: otherRevisionId, idempotencyKey: otherSubmitKey }),
  ];
  expect(clearDone(mixed)).toStrictEqual([mixed[1], mixed[3]]);

  // Nothing is finished.
  expect(clearDone(cleared)).toBe(cleared);
});

test('D07 an answer for a command that is not being sent changes nothing', () => {
  const queued: Outbox = [save(), submit()];
  expect(settle(queued, saveKey, saved, 0, zero)).toBe(queued);
  expect(settle(queued, submitKey, saved, 0, zero)).toBe(queued);
  expect(settle(queued, otherSaveKey, saved, 0, zero)).toBe(queued);

  // The answer counts once, while the command is being sent.
  const done = settle(markSending(queued, saveKey), saveKey, saved, 0, zero);
  expect(done.map((entry) => entry.status)).toEqual(['done', 'waiting']);
  expect(settle(done, saveKey, noAnswer, 0, zero)).toBe(done);
  expect(settle(done, saveKey, { kind: 'ok', editVersion: 9 }, 0, zero)).toBe(
    done,
  );

  const paused = [
    save({
      status: 'paused',
      pause: 'conflict',
      problem: { code: 'CONFLICT', fieldErrors: null },
    }),
  ];
  expect(settle(paused, saveKey, saved, 0, zero)).toBe(paused);
});

// Freezes a value and everything inside it, so that any write throws.
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

test('D07 no step writes to the outbox, the entries or the intent it was given', () => {
  const step = (outbox: Outbox, key: string, result: SendResult) =>
    frozen(settle(frozen(markSending(outbox, key)), key, result, 10_000, zero));

  const queued = frozen(
    enqueueSubmit(frozen<Outbox>([]), frozen(submitIntent())),
  );
  const retrying = step(queued, saveKey, noAnswer);
  const restarted = frozen(recover(frozen(markSending(retrying, saveKey))));
  const savedOnline = step(restarted, saveKey, saved);
  const signedOut = step(savedOnline, submitKey, {
    kind: 'refused',
    code: 'UNAUTHENTICATED',
  });
  const resumed = frozen(resume(signedOut, submitKey));
  const submitted = step(resumed, submitKey, {
    kind: 'ok',
    editVersion: 4,
    submittedAt,
  });

  expect(submitted).toStrictEqual([
    save({
      status: 'done',
      retries: 1,
      receipt: { editVersion: 4, submittedAt: null },
    }),
    submit({
      status: 'done',
      expectedEditVersion: 4,
      receipt: { editVersion: 4, submittedAt },
    }),
  ]);
  expect(nextToSend(submitted, 10_000)).toBeNull();
  expect(requestOf(submitted[0])).toStrictEqual(saveRequest);
  expect(clearDone(submitted)).toEqual([]);
  expect(cancel(queued, saveKey)).toEqual([]);
  expect(abandon(retrying, saveKey)).toEqual([]);
  expect(
    enqueueSave(
      submitted,
      frozen({ ...saveIntent(), idempotencyKey: laterSaveKey }),
    ),
  ).toHaveLength(3);

  // What each step was given is still what it was.
  expect(queued).toStrictEqual([save(), submit()]);
  expect(retrying).toStrictEqual([
    save({
      retries: 1,
      notBefore: 11_000,
      uncertain: true,
      problem: unanswered,
    }),
    submit(),
  ]);
  expect(signedOut[1]).toStrictEqual(
    submit({
      status: 'paused',
      expectedEditVersion: 4,
      pause: 'sign-in',
      problem: { code: 'UNAUTHENTICATED', fieldErrors: null },
    }),
  );
});

test('D07 an entry in every status is stored as JSON and read back unchanged', () => {
  const queued = enqueueSubmit([], submitIntent());
  const sending = markSending(queued, saveKey);
  const retrying = settle(sending, saveKey, noAnswer, 10_000, half);
  const rejected = settle(
    sending,
    saveKey,
    {
      kind: 'refused',
      code: 'VALIDATION_FAILED',
      fieldErrors: { 'content.place.name': 'required' },
    },
    10_000,
    zero,
  );
  const savedOnline = settle(sending, saveKey, saved, 10_000, zero);
  const submitted = send(savedOnline, submitKey, {
    kind: 'ok',
    editVersion: 4,
    submittedAt,
  });

  const entries = [
    ...queued,
    ...sending,
    ...retrying,
    ...rejected,
    ...savedOnline,
    ...submitted,
  ];
  expect(entries.map((entry) => entry.status)).toEqual([
    'waiting',
    'blocked',
    'sending',
    'blocked',
    'waiting',
    'blocked',
    'paused',
    'blocked',
    'done',
    'waiting',
    'done',
    'done',
  ]);
  for (const entry of entries)
    expect(JSON.parse(JSON.stringify(entry))).toStrictEqual(entry);
});
