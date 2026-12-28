import { apiErrorCodes } from '@contracts/api-envelope';

import {
  enqueueSubmit,
  markSending,
  requestOf,
  settle,
  type OutboxEntry,
} from './outbox';
import {
  readAnswer,
  type AnswerRead,
  type HttpAnswer,
  type SentCommand,
} from './outbox-answer';

const zero = () => 0;

const placeId = '00000000-0000-4000-8000-0000000000c1';
const revisionId = '00000000-0000-4000-8000-0000000000a1';
const otherRevisionId = '00000000-0000-4000-8000-0000000000a2';
const saveKey = '00000000-0000-4000-8000-0000000000b1';
const submitKey = '00000000-0000-4000-8000-0000000000b2';
const requestId = '00000000-0000-4000-8000-0000000000d1';
const issuedAt = '2026-12-22T01:30:00.000Z';
// The server writes the time of a submission to the microsecond, and the time
// of its answer to the millisecond.
const submittedAt = '2026-12-22T01:30:07.412000Z';
const serverTime = '2026-12-22T01:30:07.431Z';

// The save of version 3, and the submit of the version that save produces.
const sentSave: SentCommand = {
  operation: 'save',
  revisionId,
  expectedEditVersion: 3,
};
const sentSubmit: SentCommand = {
  operation: 'submit',
  revisionId,
  expectedEditVersion: 4,
};

const meta = { requestId, serverTime, replayed: false };

// What the server answers when that save takes effect: 007_drafts.sql lines
// 834-835.
const saved = {
  ok: true,
  data: { placeId, revisionId, editVersion: 4 },
  meta,
};

// What it answers when that submit takes effect: lines 1039-1041.
const submitted = {
  ok: true,
  data: {
    placeId,
    revisionId,
    status: 'submitted',
    editVersion: 4,
    submittedAt,
  },
  meta,
};

// A refusal. Its message is fixed text that the app never reads: it
// translates by code.
const refused = (code: string, more: Record<string, unknown> = {}) => ({
  ok: false,
  error: { code, message: 'A message the app does not read.', ...more },
  meta,
});

// A full daily quota that names a wait of 25 hours, with the message that
// private.failure writes for its code. The contract's wait ends at a day,
// 86,400 seconds.
const quotaFull = {
  ok: false,
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many requests. Try again later.',
    fieldErrors: { quota: 'submissions_per_day' },
    retryAfterSeconds: 90_000,
  },
  meta,
};

// Successes that the contract accepts and that are not the answer to the
// command they came back for.
const strays: Record<string, [SentCommand, object]> = {
  'a save of another revision': [
    sentSave,
    { ...saved, data: { ...saved.data, revisionId: otherRevisionId } },
  ],
  'a save that left the version as it was': [
    sentSave,
    { ...saved, data: { ...saved.data, editVersion: 3 } },
  ],
  'a save that moved the version by two': [
    sentSave,
    { ...saved, data: { ...saved.data, editVersion: 5 } },
  ],
  'a submit of another revision': [
    sentSubmit,
    { ...submitted, data: { ...submitted.data, revisionId: otherRevisionId } },
  ],
  'a submit that moved the version by one': [
    sentSubmit,
    { ...submitted, data: { ...submitted.data, editVersion: 5 } },
  ],
  'a submit of the version before': [
    sentSubmit,
    { ...submitted, data: { ...submitted.data, editVersion: 3 } },
  ],
};

// The answer the adapter hands over for a body written as JSON: status 200
// and no Retry-After header, unless a test names them.
const json = (
  body: unknown,
  status = 200,
  retryAfter: string | null = null,
): HttpAnswer => ({ status, body: JSON.stringify(body), retryAfter });

// The same for a body that is handed over as the text it is.
const text = (
  body: string,
  status = 200,
  retryAfter: string | null = null,
): HttpAnswer => ({ status, body, retryAfter });

const page = '<html><body><h1>Bad Gateway</h1></body></html>';

const noAnswer: AnswerRead = { result: { kind: 'no-answer' }, replayed: false };
const noAnswerFor = (retryAfterSeconds: number): AnswerRead => ({
  result: { kind: 'no-answer', retryAfterSeconds },
  replayed: false,
});
const signInAgain: AnswerRead = {
  result: { kind: 'refused', code: 'UNAUTHENTICATED' },
  replayed: false,
};
// What the two answers above read as. A save has no time of submission, and
// so no such key.
const savedAs4: AnswerRead = {
  result: { kind: 'ok', editVersion: 4 },
  replayed: false,
};
const submittedAs4: AnswerRead = {
  result: { kind: 'ok', editVersion: 4, submittedAt },
  replayed: false,
};
// What the full quota reads as: the refusal it is, with the quota's name and
// without the wait.
const quotaFullAsRefused: AnswerRead = {
  result: {
    kind: 'refused',
    code: 'RATE_LIMITED',
    fieldErrors: { quota: 'submissions_per_day' },
  },
  replayed: false,
};

test('D07 nothing coming back is no answer', () => {
  expect(readAnswer(sentSave, null)).toStrictEqual(noAnswer);
  expect(readAnswer(sentSubmit, null)).toStrictEqual(noAnswer);
});

test('D07 the answer to a save gives the version the save produced, and says when it is a replay', () => {
  expect(readAnswer(sentSave, json(saved))).toStrictEqual({
    result: { kind: 'ok', editVersion: 4 },
    replayed: false,
  });

  // Sent again after its answer was lost, the command gets its first answer
  // back from the receipt, marked as a replay.
  const replay = { ...saved, meta: { ...meta, replayed: true } };
  expect(readAnswer(sentSave, json(replay))).toStrictEqual({
    result: { kind: 'ok', editVersion: 4 },
    replayed: true,
  });
});

test('D07 the answer to a submit gives the version it named and the time it was submitted', () => {
  expect(readAnswer(sentSubmit, json(submitted))).toStrictEqual({
    result: { kind: 'ok', editVersion: 4, submittedAt },
    replayed: false,
  });

  const replay = { ...submitted, meta: { ...meta, replayed: true } };
  expect(readAnswer(sentSubmit, json(replay))).toStrictEqual({
    result: { kind: 'ok', editVersion: 4, submittedAt },
    replayed: true,
  });
});

test('D07 the envelope decides, whatever HTTP status comes with it', () => {
  // The envelope says whether a success is a replay, and no status does.
  const savedAgain = { ...saved, meta: { ...meta, replayed: true } };
  const submittedAgain = { ...submitted, meta: { ...meta, replayed: true } };
  for (const status of [200, 201, 401, 404, 500, 503]) {
    expect([status, readAnswer(sentSave, json(saved, status))]).toStrictEqual([
      status,
      savedAs4,
    ]);
    expect([
      status,
      readAnswer(sentSubmit, json(submitted, status)),
    ]).toStrictEqual([status, submittedAs4]);
    expect([
      status,
      readAnswer(sentSave, json(savedAgain, status)),
    ]).toStrictEqual([status, { ...savedAs4, replayed: true }]);
    expect([
      status,
      readAnswer(sentSubmit, json(submittedAgain, status)),
    ]).toStrictEqual([status, { ...submittedAs4, replayed: true }]);
  }

  // A refusal is a refusal under a status that says all went well.
  expect(readAnswer(sentSave, json(refused('CONFLICT'), 200))).toStrictEqual({
    result: { kind: 'refused', code: 'CONFLICT' },
    replayed: false,
  });
  // A 401 that carries an envelope says what the envelope says.
  expect(readAnswer(sentSave, json(refused('FORBIDDEN'), 401))).toStrictEqual({
    result: { kind: 'refused', code: 'FORBIDDEN' },
    replayed: false,
  });
});

test('D07 a refusal comes back with its code as written, known to this build or not', () => {
  const known = [
    'BAD_REQUEST',
    'VALIDATION_FAILED',
    'UNAUTHENTICATED',
    'FORBIDDEN',
    'NOT_FOUND',
    'CONFLICT',
    'KEY_REUSE',
    'REQUEST_EXPIRED',
    'TOO_LARGE',
    'RATE_LIMITED',
    'UNAVAILABLE',
    'INTERNAL',
  ];
  // The twelve above are every code the contract lists.
  expect([...known].sort()).toStrictEqual([...apiErrorCodes].sort());

  // What a code means is the outbox's to decide, so one from a newer server
  // is not narrowed here, and no code is trimmed or put in another case.
  for (const code of [...known, 'TEAPOT', 'conflict', ' CONFLICT ']) {
    expect(readAnswer(sentSave, json(refused(code)))).toStrictEqual({
      result: { kind: 'refused', code },
      replayed: false,
    });
    expect(readAnswer(sentSubmit, json(refused(code)))).toStrictEqual({
      result: { kind: 'refused', code },
      replayed: false,
    });
  }
});

test('D07 a refusal carries its field errors and its wait, and has neither key without them', () => {
  expect(
    readAnswer(
      sentSave,
      json(
        refused('VALIDATION_FAILED', {
          fieldErrors: { 'content.place.name': 'required' },
        }),
      ),
    ),
  ).toStrictEqual({
    result: {
      kind: 'refused',
      code: 'VALIDATION_FAILED',
      fieldErrors: { 'content.place.name': 'required' },
    },
    replayed: false,
  });

  expect(
    readAnswer(
      sentSave,
      json(refused('RATE_LIMITED', { retryAfterSeconds: 42 })),
    ),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 42 },
    replayed: false,
  });

  // A wait is passed on whatever code it comes with: what it means beside
  // each code is the outbox's to decide.
  expect(
    readAnswer(
      sentSubmit,
      json(refused('UNAVAILABLE', { retryAfterSeconds: 5 })),
    ),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'UNAVAILABLE', retryAfterSeconds: 5 },
    replayed: false,
  });
  for (const code of [...apiErrorCodes, 'TEAPOT']) {
    expect(
      readAnswer(sentSave, json(refused(code, { retryAfterSeconds: 7 }))),
    ).toStrictEqual({
      result: { kind: 'refused', code, retryAfterSeconds: 7 },
      replayed: false,
    });
  }

  // A full quota names itself and the wait until it ends, here the longest
  // the contract allows.
  expect(
    readAnswer(
      sentSubmit,
      json(
        refused('RATE_LIMITED', {
          fieldErrors: { quota: 'submissions_per_day' },
          retryAfterSeconds: 86_400,
        }),
      ),
    ),
  ).toStrictEqual({
    result: {
      kind: 'refused',
      code: 'RATE_LIMITED',
      fieldErrors: { quota: 'submissions_per_day' },
      retryAfterSeconds: 86_400,
    },
    replayed: false,
  });

  // The shortest wait the server writes, one second (private.window_wait in
  // 006_accounts_claims.sql), is the shortest the contract takes.
  expect(
    readAnswer(
      sentSave,
      json(refused('RATE_LIMITED', { retryAfterSeconds: 1 })),
    ),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 1 },
    replayed: false,
  });

  // Field errors that list nothing are still what the envelope holds.
  expect(
    readAnswer(
      sentSave,
      json(refused('VALIDATION_FAILED', { fieldErrors: {} })),
    ),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'VALIDATION_FAILED', fieldErrors: {} },
    replayed: false,
  });

  expect(readAnswer(sentSubmit, json(refused('CONFLICT')))).toStrictEqual({
    result: { kind: 'refused', code: 'CONFLICT' },
    replayed: false,
  });

  // Only a success is a replay, whatever the meta of a refusal says.
  const odd = { ...refused('CONFLICT'), meta: { ...meta, replayed: true } };
  expect(readAnswer(sentSave, json(odd))).toStrictEqual({
    result: { kind: 'refused', code: 'CONFLICT' },
    replayed: false,
  });
});

test('D07 a full quota that names a wait of more than a day stays a refusal, without the wait', () => {
  expect(readAnswer(sentSubmit, json(quotaFull))).toStrictEqual(
    quotaFullAsRefused,
  );
  expect(readAnswer(sentSave, json(quotaFull))).toStrictEqual(
    quotaFullAsRefused,
  );

  // The envelope decides here too, whatever status comes with it.
  for (const status of [401, 429, 503]) {
    expect([
      status,
      readAnswer(sentSubmit, json(quotaFull, status)),
    ]).toStrictEqual([status, quotaFullAsRefused]);
  }

  // And only a success is a replay.
  const odd = { ...quotaFull, meta: { ...meta, replayed: true } };
  expect(readAnswer(sentSubmit, json(odd))).toStrictEqual(quotaFullAsRefused);
});

// Refusals in which a detail breaks the contract's rule for its key, each
// with the result it reads as. A wait is a whole number of seconds from 1 to
// 86,400, and field errors are an object whose values are all text. The
// detail that does not fit is left out whole: no wait is moved to the nearest
// bound, and no field error is dropped to save the others. The detail that
// fits is passed on. The contract's own exception, a field error under the
// key __proto__, has a test of its own below.
const brokenDetails: Record<string, [object, AnswerRead['result']]> = {
  'a wait of 0': [
    refused('RATE_LIMITED', { retryAfterSeconds: 0 }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
  'a wait below 0': [
    refused('RATE_LIMITED', { retryAfterSeconds: -5 }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
  'a wait of a day and one second': [
    refused('RATE_LIMITED', { retryAfterSeconds: 86_401 }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
  'a wait of a second and a half': [
    refused('UNAVAILABLE', { retryAfterSeconds: 1.5 }),
    { kind: 'refused', code: 'UNAVAILABLE' },
  ],
  'a wait written as text': [
    refused('RATE_LIMITED', { retryAfterSeconds: '30' }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
  // The server leaves an unset key out and never writes null.
  'a wait of null': [
    refused('RATE_LIMITED', { retryAfterSeconds: null }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
  'a wait of true': [
    refused('RATE_LIMITED', { retryAfterSeconds: true }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
  'field errors of null': [
    refused('VALIDATION_FAILED', { fieldErrors: null }),
    { kind: 'refused', code: 'VALIDATION_FAILED' },
  ],
  'field errors in a list': [
    refused('VALIDATION_FAILED', { fieldErrors: ['content.place.name'] }),
    { kind: 'refused', code: 'VALIDATION_FAILED' },
  ],
  // An empty list names nothing, as an empty object does, but it is a list.
  'field errors in an empty list': [
    refused('VALIDATION_FAILED', { fieldErrors: [] }),
    { kind: 'refused', code: 'VALIDATION_FAILED' },
  ],
  'a field error that is not text': [
    refused('VALIDATION_FAILED', {
      fieldErrors: { 'content.place.name': 'required', 'content.legs': 2 },
    }),
    { kind: 'refused', code: 'VALIDATION_FAILED' },
  ],
  'field errors that do not fit beside a wait that does': [
    refused('RATE_LIMITED', { fieldErrors: null, retryAfterSeconds: 60 }),
    { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 60 },
  ],
  'neither detail fitting': [
    refused('RATE_LIMITED', { fieldErrors: ['quota'], retryAfterSeconds: 0 }),
    { kind: 'refused', code: 'RATE_LIMITED' },
  ],
};

for (const [name, [body, result]] of Object.entries(brokenDetails)) {
  test(`D07 a refusal with ${name} stays a refusal, without what does not fit`, () => {
    const read: AnswerRead = { result, replayed: false };
    expect(readAnswer(sentSave, json(body))).toStrictEqual(read);
    expect(readAnswer(sentSubmit, json(body))).toStrictEqual(read);
    // Under a 401 as well: the envelope decides.
    expect(readAnswer(sentSave, json(body, 401))).toStrictEqual(read);
  });
}

test('D07 for the record, not a rule: a field error under the key __proto__ is dropped, and the others are kept', () => {
  // The contract's record leaves that key out without a fault, whatever is
  // under it, so these field errors fit the contract and one of them is
  // lost. The server builds every key of its field errors itself and writes
  // no such key. The body is written as text: in an object written here that
  // key would set the prototype.
  for (const value of ['5', '"required"']) {
    const body =
      '{"ok":false,"error":{"code":"VALIDATION_FAILED","message":"m",' +
      `"fieldErrors":{"__proto__":${value},"content.place.name":"required"}},` +
      `"meta":${JSON.stringify(meta)}}`;
    expect(readAnswer(sentSave, text(body))).toStrictEqual({
      result: {
        kind: 'refused',
        code: 'VALIDATION_FAILED',
        fieldErrors: { 'content.place.name': 'required' },
      },
      replayed: false,
    });
  }
});

test('D07 a Retry-After header beside an envelope is not read', () => {
  // A rate limit that names no wait cannot be waited out, and is not retried
  // on the word of something in front of the server.
  expect(
    readAnswer(sentSave, json(refused('RATE_LIMITED'), 429, '30')),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'RATE_LIMITED' },
    replayed: false,
  });

  // The wait a refusal names itself stands.
  expect(
    readAnswer(
      sentSave,
      json(refused('RATE_LIMITED', { retryAfterSeconds: 12 }), 429, '30'),
    ),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 12 },
    replayed: false,
  });

  // A wait that the contract refuses is left out, and the header does not
  // stand in for it.
  expect(readAnswer(sentSubmit, json(quotaFull, 429, '30'))).toStrictEqual(
    quotaFullAsRefused,
  );

  // The server's own "busy" gains no wait from a gateway either.
  expect(
    readAnswer(sentSubmit, json(refused('UNAVAILABLE'), 503, '30')),
  ).toStrictEqual({
    result: { kind: 'refused', code: 'UNAVAILABLE' },
    replayed: false,
  });

  expect(readAnswer(sentSave, json(saved, 200, '30'))).toStrictEqual(savedAs4);
  expect(readAnswer(sentSubmit, json(submitted, 200, '30'))).toStrictEqual(
    submittedAs4,
  );
});

// What a gateway might answer in place of the server once the session has
// run out: bodies of its own, none of them the envelope.
const signedOut = (retryAfter: string | null): Record<string, HttpAnswer> => ({
  'no body': text('', 401, retryAfter),
  'plain text': text('Unauthorized', 401, retryAfter),
  'a page': text(
    '<html><body><h1>Authorization Required</h1></body></html>',
    401,
    retryAfter,
  ),
  'JSON of its own': json(
    { code: 401, message: 'Session expired.' },
    401,
    retryAfter,
  ),
});

test('D07 a 401 from a gateway means signing in again, and nothing else', () => {
  for (const [body, answer] of Object.entries(signedOut(null))) {
    expect([body, readAnswer(sentSave, answer)]).toStrictEqual([
      body,
      signInAgain,
    ]);
    expect([body, readAnswer(sentSubmit, answer)]).toStrictEqual([
      body,
      signInAgain,
    ]);
  }

  // A header beside it adds no wait: signing in is what helps, not time.
  for (const [body, answer] of Object.entries(signedOut('30'))) {
    expect([body, readAnswer(sentSave, answer)]).toStrictEqual([
      body,
      signInAgain,
    ]);
  }

  // No other status has a meaning of its own: none from 100 to 599, whether
  // the body beside it is empty or a page.
  for (let status = 100; status <= 599; status += 1) {
    if (status !== 401) {
      expect([status, readAnswer(sentSave, text('', status))]).toStrictEqual([
        status,
        noAnswer,
      ]);
      expect([
        status,
        readAnswer(sentSubmit, text(page, status)),
      ]).toStrictEqual([status, noAnswer]);
    }
  }
});

test('D07 an answer without an envelope is no answer, and a count of seconds in Retry-After is its wait', () => {
  expect(readAnswer(sentSave, text(page, 502))).toStrictEqual(noAnswer);
  expect(readAnswer(sentSubmit, text(page, 502))).toStrictEqual(noAnswer);

  // Spaces at either end are not part of the count, and zero is a wait. A day
  // is the longest wait there is.
  const waits: [string, number][] = [
    ['30', 30],
    [' 30 ', 30],
    ['0', 0],
    ['0030', 30],
    ['86400', 86_400],
  ];
  for (const [retryAfter, seconds] of waits) {
    expect([
      retryAfter,
      readAnswer(sentSave, text(page, 503, retryAfter)),
    ]).toStrictEqual([retryAfter, noAnswerFor(seconds)]);
    expect([
      retryAfter,
      readAnswer(sentSubmit, text(page, 503, retryAfter)),
    ]).toStrictEqual([retryAfter, noAnswerFor(seconds)]);
  }

  // Anything else names no wait, and has no such key: a longer wait, a
  // fraction, a sign, an exponent, nothing, a date, a header that was sent
  // twice and arrives as its two values joined by a comma, the full-width
  // digits 3 and 0, a number of 30 digits, and other ways to write a number.
  const none = [
    '86401',
    '1.5',
    '-1',
    '+5',
    '1e3',
    '',
    '   ',
    'Wed, 21 Oct 2026 07:28:00 GMT',
    '30, 30',
    '30,30',
    '\uFF13\uFF10',
    '123456789012345678901234567890',
    '0x1E',
    '30s',
    '3 0',
    'Infinity',
    // Only the space is trimmed: a tab or a line end at an end is not.
    '\t30',
    '30\n',
  ];
  for (const retryAfter of none) {
    expect([
      retryAfter,
      readAnswer(sentSave, text(page, 503, retryAfter)),
    ]).toStrictEqual([retryAfter, noAnswer]);
  }

  // A success that answers another command is no answer too, so the header
  // beside it is read, under a 401 as under any status.
  for (const [name, [sent, body]] of Object.entries(strays)) {
    expect([name, readAnswer(sent, json(body, 200, '30'))]).toStrictEqual([
      name,
      noAnswerFor(30),
    ]);
    expect([name, readAnswer(sent, json(body, 401, '30'))]).toStrictEqual([
      name,
      noAnswerFor(30),
    ]);
  }
});

test('D07 a key this build does not know changes nothing', () => {
  // In the envelope, in its data and in its meta. A save's answer that gains
  // a time of submission still reads as a save's.
  const newerSave = {
    ...saved,
    data: { ...saved.data, status: 'draft', submittedAt, savedAt: serverTime },
    meta: { ...meta, region: 'demo' },
    warnings: [],
  };
  expect(readAnswer(sentSave, json(newerSave))).toStrictEqual(savedAs4);

  const newerSubmit = {
    ...submitted,
    data: { ...submitted.data, reviewDueAt: null },
    meta: { ...meta, region: 'demo' },
    warnings: [],
  };
  expect(readAnswer(sentSubmit, json(newerSubmit))).toStrictEqual(submittedAs4);

  // In a refusal as well, and in its error.
  const newerRefusal = {
    ...refused('CONFLICT', { hint: 'reload' }),
    meta: { ...meta, region: 'demo' },
    warnings: [],
  };
  expect(readAnswer(sentSave, json(newerRefusal))).toStrictEqual({
    result: { kind: 'refused', code: 'CONFLICT' },
    replayed: false,
  });
});

// Bodies that are not the server's envelope: none is what the contract
// describes, and none is a refusal that breaks the contract in a detail only.
const notEnvelopes: Record<string, HttpAnswer> = {
  'no body': text(''),
  'plain text': text('Service Unavailable'),
  'a page': text(page),
  // A success that lost its last character on the way.
  'JSON cut short': text(JSON.stringify(saved).slice(0, -1)),
  'the JSON value null': json(null),
  'a JSON list': json([]),
  'a JSON number': json(7),
  'a JSON text': json('ok'),
  'an empty object': json({}),
  'ok as the text true': json({ ...saved, ok: 'true' }),
  'ok as the number 1': json({ ...saved, ok: 1 }),
  'ok: true and nothing else': json({ ok: true }),
  'an ok one level down': json({ data: { ok: true } }),
  'an ok inside a list': json([{ ok: true }]),
  'a success without meta': json({ ok: true, data: saved.data }),
  'a success without data': json({ ok: true, meta }),
  'a success whose meta does not say whether it is a replay': json({
    ...saved,
    meta: { requestId, serverTime },
  }),
  'ok as the text false': json({ ...refused('CONFLICT'), ok: 'false' }),
  'a refusal without error': json({ ok: false, meta }),
  // A refusal is this server's envelope by its code, its message and its
  // meta. A body that lacks one of them, or holds it in a form the contract
  // refuses, is not read as a refusal.
  'a refusal without a code': json({
    ok: false,
    error: { message: 'A message the app does not read.' },
    meta,
  }),
  'a refusal whose code is not text': json(refused('CONFLICT', { code: 409 })),
  'a refusal with an empty code': json(refused('')),
  'a refusal without a message': json({
    ok: false,
    error: { code: 'CONFLICT' },
    meta,
  }),
  'a refusal whose message is not text': json(
    refused('CONFLICT', { message: 409 }),
  ),
  'a refusal without meta': json({
    ok: false,
    error: refused('CONFLICT').error,
  }),
  // The contract takes a time that ends in Z and no other.
  'a refusal whose meta holds a time the contract refuses': json({
    ...refused('CONFLICT'),
    meta: { ...meta, serverTime: '2026-12-22T09:30:07.431+08:00' },
  }),
  // The meta is held to the contract key by key: the ID of the request, the
  // server's time, and whether the answer is a replay.
  'a refusal whose meta is empty': json({ ...refused('CONFLICT'), meta: {} }),
  'a refusal whose meta names no request': json({
    ...refused('CONFLICT'),
    meta: { serverTime, replayed: false },
  }),
  'a refusal whose meta names its request by no ID': json({
    ...refused('CONFLICT'),
    meta: { ...meta, requestId: 'd1' },
  }),
  'a refusal whose meta holds no time': json({
    ...refused('CONFLICT'),
    meta: { requestId, replayed: false },
  }),
  'a refusal whose meta does not say whether it is a replay': json({
    ...refused('CONFLICT'),
    meta: { requestId, serverTime },
  }),
  'a refusal whose meta says so as text': json({
    ...refused('CONFLICT'),
    meta: { ...meta, replayed: 'false' },
  }),
};

test('D07 a body that is not the envelope is no answer', () => {
  for (const [body, answer] of Object.entries(notEnvelopes)) {
    expect([body, readAnswer(sentSave, answer)]).toStrictEqual([
      body,
      noAnswer,
    ]);
    expect([body, readAnswer(sentSubmit, answer)]).toStrictEqual([
      body,
      noAnswer,
    ]);
  }
});

// The bodies above that are JSON and say ok: true, at the top and as true.
const sayOk = [
  'ok: true and nothing else',
  'a success without meta',
  'a success without data',
  'a success whose meta does not say whether it is a replay',
];

test('D07 under a 401 a body that is not the envelope means signing in again, unless it says ok', () => {
  for (const [body, answer] of Object.entries(notEnvelopes)) {
    // Where something answered ok, something may have happened, and that is
    // no answer. Every other body is taken for the gateway's own.
    const read = sayOk.includes(body) ? noAnswer : signInAgain;
    expect([
      body,
      readAnswer(sentSave, { ...answer, status: 401 }),
    ]).toStrictEqual([body, read]);
    expect([
      body,
      readAnswer(sentSubmit, { ...answer, status: 401 }),
    ]).toStrictEqual([body, read]);
  }
});

test('D07 a body that holds both halves of an envelope is read by what its ok says', () => {
  const conflict: AnswerRead = {
    result: { kind: 'refused', code: 'CONFLICT' },
    replayed: false,
  };
  // A success that also holds an error is the success.
  const error = refused('CONFLICT').error;
  expect(readAnswer(sentSave, json({ ...saved, error }))).toStrictEqual(
    savedAs4,
  );
  expect(readAnswer(sentSubmit, json({ ...submitted, error }))).toStrictEqual(
    submittedAs4,
  );
  // A refusal that also holds data is the refusal, though the data would
  // answer the command.
  expect(
    readAnswer(sentSave, json({ ...refused('CONFLICT'), data: saved.data })),
  ).toStrictEqual(conflict);
  expect(
    readAnswer(
      sentSubmit,
      json({ ...refused('CONFLICT'), data: submitted.data }),
    ),
  ).toStrictEqual(conflict);
});

// Successes that the contract of the operation refuses, each with the command
// it came back for. The save of version 0 is there so that only the contract
// stands between its answer and a success: 0 and 1 are a version and the next.
const misfits: Record<string, [SentCommand, unknown]> = {
  'a save without a version': [
    sentSave,
    { ...saved, data: { placeId, revisionId } },
  ],
  'a save that produced version 1': [
    { ...sentSave, expectedEditVersion: 0 },
    { ...saved, data: { ...saved.data, editVersion: 1 } },
  ],
  'a submit without its time': [
    sentSubmit,
    {
      ...submitted,
      data: { placeId, revisionId, status: 'submitted', editVersion: 4 },
    },
  ],
  'a submit that left a draft': [
    sentSubmit,
    { ...submitted, data: { ...submitted.data, status: 'draft' } },
  ],
  'a submit with a status this build does not know': [
    sentSubmit,
    { ...submitted, data: { ...submitted.data, status: 'in_review' } },
  ],
  'the answer to a save, for a submit': [sentSubmit, saved],
};

test('D07 a success that does not fit its operation is no answer, under a 401 as well', () => {
  for (const [name, [sent, body]] of Object.entries(misfits)) {
    expect([name, readAnswer(sent, json(body))]).toStrictEqual([
      name,
      noAnswer,
    ]);
    // It says ok all the same. So under a 401 it is not taken for a session
    // that ran out: something answered ok, and something may have happened.
    expect([name, readAnswer(sent, json(body, 401))]).toStrictEqual([
      name,
      noAnswer,
    ]);
    // The header beside it is read, as beside any other body that is no
    // answer.
    expect([name, readAnswer(sent, json(body, 401, '30'))]).toStrictEqual([
      name,
      noAnswerFor(30),
    ]);
  }
});

test('D07 the answer to a submit, come back for its save, reads as the save done', () => {
  // The save's contract drops the keys it does not declare, here the status
  // and the time of submission. What is left names the save's revision and
  // the version the save leads to, so it reads as the save's success, and
  // nothing in it tells the two answers apart. No order of the queue brings
  // this about: the submit is not sent until its save is done.
  expect(readAnswer(sentSave, json(submitted))).toStrictEqual(savedAs4);
});

test('D07 a success counts only as the answer to the command that was sent', () => {
  for (const [name, [sent, body]] of Object.entries(strays)) {
    // Something answered ok, so something may have happened. That is an
    // unknown outcome, never a refusal.
    expect([name, readAnswer(sent, json(body))]).toStrictEqual([
      name,
      noAnswer,
    ]);
    // Under a 401 as well: there is an envelope, so no session ran out.
    expect([name, readAnswer(sent, json(body, 401))]).toStrictEqual([
      name,
      noAnswer,
    ]);
    // And it is no replay of this command, whatever its meta says.
    const replay = { ...body, meta: { ...meta, replayed: true } };
    expect([name, readAnswer(sent, json(replay))]).toStrictEqual([
      name,
      noAnswer,
    ]);
  }

  // The server writes an ID in lower case, whatever case it was sent in.
  const upperCase = '00000000-0000-4000-8000-0000000000A1';
  expect(
    readAnswer({ ...sentSave, revisionId: upperCase }, json(saved)),
  ).toStrictEqual(savedAs4);
  expect(
    readAnswer({ ...sentSubmit, revisionId: upperCase }, json(submitted)),
  ).toStrictEqual(submittedAs4);
  expect(
    readAnswer(
      sentSave,
      json({ ...saved, data: { ...saved.data, revisionId: upperCase } }),
    ),
  ).toStrictEqual(savedAs4);
});

// Stands in for a listing. The outbox carries it and never reads inside it.
const listing = () => ({
  place: { name: 'Demo Falls' },
  legs: ['ride', 'walk'],
});

// The save and the submit that Submit queues for version 3 of that listing,
// written out by hand.
const queuedSave: OutboxEntry = {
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
};
const queuedSubmit: OutboxEntry = {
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
};

// The part of a request that its answer is held against, taken from the body
// the outbox hands out for sending. A blocked submit has neither.
const sentOf = (entry: OutboxEntry): SentCommand | null => {
  const request = requestOf(entry);
  return (
    request && {
      operation: entry.operation,
      revisionId: request.revisionId,
      expectedEditVersion: request.expectedEditVersion,
    }
  );
};

test('D07 the outbox settles a command with what is read from its answer', () => {
  const queued = enqueueSubmit([], {
    revisionId,
    expectedEditVersion: 3,
    content: listing(),
    saveKey,
    submitKey,
    issuedAt,
  });
  expect(queued).toStrictEqual([queuedSave, queuedSubmit]);
  const sending = markSending(queued, saveKey);
  expect(sentOf(sending[0])).toStrictEqual(sentSave);
  expect(sentOf(sending[1])).toBeNull();

  // Each answer below settles that one send of the save, ten seconds into
  // the test's clock and with no jitter.
  const settled = (answer: HttpAnswer | null) =>
    settle(sending, saveKey, readAnswer(sentSave, answer).result, 10_000, zero);

  // A success: the save is done, and the submit names the version it produced.
  const savedOnline = settled(json(saved));
  expect(savedOnline).toStrictEqual([
    {
      ...queuedSave,
      status: 'done',
      receipt: { editVersion: 4, submittedAt: null },
    },
    { ...queuedSubmit, status: 'waiting', expectedEditVersion: 4 },
  ]);

  // The submit then goes the same way, and keeps the time it was submitted.
  const submitting = markSending(savedOnline, submitKey);
  expect(sentOf(submitting[1])).toStrictEqual(sentSubmit);
  expect(
    settle(
      submitting,
      submitKey,
      readAnswer(sentSubmit, json(submitted)).result,
      12_000,
      zero,
    ),
  ).toStrictEqual([
    {
      ...queuedSave,
      status: 'done',
      receipt: { editVersion: 4, submittedAt: null },
    },
    {
      ...queuedSubmit,
      status: 'done',
      expectedEditVersion: 4,
      receipt: { editVersion: 4, submittedAt },
    },
  ]);

  // A full quota that names a wait the contract refuses: after that one send
  // the submit pauses for the quota, with no time to show. It was the
  // submit's first send, so nothing is in doubt.
  expect(
    settle(
      submitting,
      submitKey,
      readAnswer(sentSubmit, json(quotaFull)).result,
      12_000,
      zero,
    ),
  ).toStrictEqual([
    {
      ...queuedSave,
      status: 'done',
      receipt: { editVersion: 4, submittedAt: null },
    },
    {
      ...queuedSubmit,
      status: 'paused',
      expectedEditVersion: 4,
      pause: 'quota',
      problem: {
        code: 'RATE_LIMITED',
        fieldErrors: { quota: 'submissions_per_day' },
      },
    },
  ]);

  // A session that ran out: the save pauses until the person signs in again.
  // It was the first send and it did not run, so nothing is in doubt.
  expect(settled(text('', 401))).toStrictEqual([
    {
      ...queuedSave,
      status: 'paused',
      pause: 'sign-in',
      problem: { code: 'UNAUTHENTICATED', fieldErrors: null },
    },
    queuedSubmit,
  ]);

  // A gateway that asks for 30 seconds: the save waits until 30 seconds after
  // the answer, and may have arrived.
  expect(settled(text(page, 503, '30'))).toStrictEqual([
    {
      ...queuedSave,
      retries: 1,
      notBefore: 40_000,
      uncertain: true,
      problem: { code: 'NO_ANSWER', fieldErrors: null },
    },
    queuedSubmit,
  ]);

  // Nothing came back: the save may have arrived, and waits out the first
  // backoff of one second.
  expect(settled(null)).toStrictEqual([
    {
      ...queuedSave,
      retries: 1,
      notBefore: 11_000,
      uncertain: true,
      problem: { code: 'NO_ANSWER', fieldErrors: null },
    },
    queuedSubmit,
  ]);
});

// Freezes a value and everything inside it, so that any write throws.
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

// Writes to every object inside a value, as a careless caller might.
function scribble(value: unknown): void {
  if (typeof value !== 'object' || value === null) return;
  Object.values(value).forEach(scribble);
  Reflect.set(value, 'scribbled', true);
}

test('D07 reading an answer writes to nothing it is given, and reads the same answer the same way each time', () => {
  const reads: Record<string, [SentCommand, HttpAnswer | null, AnswerRead]> = {
    'nothing came back': [sentSave, null, noAnswer],
    'a save': [sentSave, json(saved), savedAs4],
    'a submit, replayed': [
      sentSubmit,
      json({ ...submitted, meta: { ...meta, replayed: true } }),
      { result: { kind: 'ok', editVersion: 4, submittedAt }, replayed: true },
    ],
    'a refusal': [
      sentSave,
      json(
        refused('VALIDATION_FAILED', {
          fieldErrors: { 'content.place.name': 'required' },
        }),
      ),
      {
        result: {
          kind: 'refused',
          code: 'VALIDATION_FAILED',
          fieldErrors: { 'content.place.name': 'required' },
        },
        replayed: false,
      },
    ],
    'a session that ran out': [sentSubmit, text('', 401), signInAgain],
    'a busy gateway': [sentSave, text(page, 503, ' 30 '), noAnswerFor(30)],
  };

  for (const [name, [sent, answer, expected]] of Object.entries(reads)) {
    const command = frozen({ ...sent });
    const given = answer && frozen({ ...answer });
    const first = readAnswer(command, given);
    expect([name, first]).toStrictEqual([name, expected]);

    // A caller that writes to a result does not change the next one.
    scribble(first);
    expect([name, readAnswer(command, given)]).toStrictEqual([name, expected]);

    // What was given is still what it was.
    expect([name, command, given]).toStrictEqual([name, sent, answer]);
  }
});
