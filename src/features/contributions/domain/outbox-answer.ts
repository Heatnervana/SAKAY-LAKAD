import { z } from 'zod';

import {
  apiErrorSchema,
  metaSchema,
  resultSchema,
  type Result,
} from '@contracts/api-envelope';
import {
  saveDraftDataSchema,
  submitRevisionDataSchema,
} from '@contracts/draft-commands';

import { maxWaitSeconds, sameId, type SendResult } from './outbox';

// Reads what came back from one send of a queued command, or the fact that
// nothing came back, as the result the outbox settles that command with. Like
// ./outbox it uses no network, clock or randomness, and changes nothing it is
// given.
//
// The outbox never treats a send as unsent while it may have taken effect.
// That care is kept or lost in this reading. Read "no answer" as a refusal,
// and a person could cancel a submission that went through. Read a broken
// answer as a success, and the app records a version the server never gave.
// So three things hold for every answer:
// - The server's envelope decides, whatever HTTP status comes with it.
// - Anything that is not that envelope says nothing about what the command
//   did. It is no answer: never a refusal and never a success. The one
//   exception is a 401 whose body does not say ok, the fifth rule in
//   readAnswer.
// - A result holds nothing of a body but what the contract's own rules read
//   there. A success must fit the contract of the operation that was sent. A
//   refusal must fit the contract in its code, its message and its meta. Its
//   field errors and its wait are each passed on when they fit the contract's
//   rule for that key, and left out whole when they do not.

// What the adapter hands over: the status code, the body as text ('' when
// there was none or it could not be read), and the Retry-After header, or
// null without one. A header that was sent twice arrives as one text, its
// two values joined by a comma.
export type HttpAnswer = {
  status: number;
  body: string;
  retryAfter: string | null;
};

// The part of a request that its answer is held against. The version is
// always a number: a submit that still waits for its save has none, and is
// never sent.
export type SentCommand = {
  operation: 'save' | 'submit';
  revisionId: string;
  expectedEditVersion: number;
};

// `replayed` is true only for a success that the server marks as a replay:
// the first answer of a command that had already taken effect, returned to a
// later send of it. After one the caller reads the draft again, and SendResult
// has no place to say so.
export type AnswerRead = { result: SendResult; replayed: boolean };

const saveAnswer = resultSchema(saveDraftDataSchema);
const submitAnswer = resultSchema(submitRevisionDataSchema);

// A refusal as the contract has it, but for its two details. The server
// writes the message and the meta of a refusal itself, and passes on the
// field errors and the wait it is handed without checking them:
// private.failure in 005_public_reads.sql. So a refusal that is the server's
// own can hold a detail that breaks the contract's rule for its key. Such a
// detail reads as absent and the refusal stands. Were it read as no answer,
// the command would be resent and then left in doubt. A detail is kept whole
// or left out whole: no wait is clamped and no field error repaired. One
// exception comes with the contract: its record leaves out a key named
// __proto__ without a fault, so a field error under that key is dropped and
// the others are kept. The server builds every such key itself and writes
// none of that name. The code, the message and the meta stay required,
// because they are what makes a body this server's envelope. A refusal read
// from anything else could let a person cancel a command that went through.
const refusal = z.object({
  ok: z.literal(false),
  error: apiErrorSchema.extend({
    fieldErrors: apiErrorSchema.shape.fieldErrors.catch(undefined),
    retryAfterSeconds: apiErrorSchema.shape.retryAfterSeconds.catch(undefined),
  }),
  meta: metaSchema,
});

// A body that says ok, whatever else it holds.
const okBody = z.object({ ok: z.literal(true) });

// What the rules below read in an envelope, whichever of the two commands it
// answers. Only a submit's answer holds the time it was submitted: the
// contract drops every key that a save's answer does not declare.
type Envelope = Result<{
  revisionId: string;
  editVersion: number;
  submittedAt?: string;
}>;

// The JSON a body holds, or undefined when it holds none. JSON has no
// undefined, so no body that holds JSON reads as that.
function jsonIn(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

// The envelope in what a body holds, or null when that is none: no JSON, or
// JSON that is neither a refusal as read above nor an answer the contract
// takes for the operation that was sent. A refusal is read the same way for
// both operations. A success is not read around: it must fit the contract of
// its operation as it stands.
function envelopeIn(
  operation: SentCommand['operation'],
  json: unknown,
): Envelope | null {
  const refused = refusal.safeParse(json);
  if (refused.success) return refused.data;
  // One return for each operation, so that each answer is checked against the
  // type above. Joined in one expression, the types of the two answers fold
  // into the save's, which has the fewer keys. Every refusal the contract
  // takes was read above, so only a success comes out of these two.
  if (operation === 'save') {
    const save = saveAnswer.safeParse(json);
    return save.success ? save.data : null;
  }
  const submit = submitAnswer.safeParse(json);
  return submit.success ? submit.data : null;
}

// Whether a success is the answer to this command. It names the command's
// revision, and the version the command leads to: one more than a save
// named, and the very version a submit named. The server stores the first
// answer and returns it to a command that is sent again, so a replay names
// the same two.
const answers = (
  data: { revisionId: string; editVersion: number },
  sent: SentCommand,
) =>
  sameId(data.revisionId, sent.revisionId) &&
  data.editVersion ===
    (sent.operation === 'save'
      ? sent.expectedEditVersion + 1
      : sent.expectedEditVersion);

// The wait a Retry-After header names, in seconds, or null when it names
// none. It names one only as a plain count of seconds: the digits 0 to 9 and
// nothing else, apart from spaces at either end. A date is not read, because
// turning it into seconds needs a clock. A header that was sent twice is not
// read either: it arrives as its two values joined by a comma. Nor is a count
// above the longest wait the server's own envelope can name: a number from a
// gateway could park a command for years without asking the person. With no
// wait, the outbox's own backoff applies.
function waitIn(retryAfter: string | null): number | null {
  if (retryAfter === null) return null;
  const count = /^ *([0-9]+) *$/.exec(retryAfter);
  if (count === null) return null;
  const seconds = Number(count[1]);
  return seconds <= maxWaitSeconds ? seconds : null;
}

export function readAnswer(
  sent: SentCommand,
  answer: HttpAnswer | null,
): AnswerRead {
  // 1. Nothing came back: no connection, a timeout, a connection that
  //    dropped. The send may have arrived all the same.
  if (answer === null)
    return { result: { kind: 'no-answer' }, replayed: false };

  // 2. The body is read as a refusal, or else by the contract of the
  //    operation that was sent.
  const json = jsonIn(answer.body);
  const envelope = envelopeIn(sent.operation, json);

  // 3. A refusal. Its code is passed on as the server wrote it and is not
  //    narrowed: what an unknown one means is for the outbox to decide. Its
  //    field errors and its wait are each passed on as the server wrote them
  //    when they fit the contract's rule for that key. A detail that does not
  //    fit is left out, and a key the envelope lacks stays absent. No header
  //    is read: a refusal's wait is its own, and one that names none is not
  //    retried on the word of something in front of the server.
  if (envelope?.ok === false) {
    const { code, fieldErrors, retryAfterSeconds } = envelope.error;
    return {
      result: {
        kind: 'refused',
        code,
        ...(fieldErrors === undefined ? {} : { fieldErrors }),
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
      },
      replayed: false,
    };
  }

  // 4. A success, when it is the answer to this command.
  if (envelope?.ok === true && answers(envelope.data, sent)) {
    const { editVersion, submittedAt } = envelope.data;
    return {
      result:
        submittedAt === undefined
          ? { kind: 'ok', editVersion }
          : { kind: 'ok', editVersion, submittedAt },
      replayed: envelope.meta.replayed,
    };
  }

  // 5. A 401 whose body does not say ok. Once the session has run out, the
  //    gateway in front of the functions refuses the call before any of them
  //    runs, in a body of its own. So this send did not run, and the person
  //    must sign in again. A body that says ok is not read that way, whether
  //    or not the contract of the operation takes the rest of it: it falls to
  //    the last rule. No other status has a meaning of its own. That the
  //    gateway answers this way is a belief: no backend has been run to check
  //    it.
  if (answer.status === 401 && !okBody.safeParse(json).success)
    return {
      result: { kind: 'refused', code: 'UNAUTHENTICATED' },
      replayed: false,
    };

  // 6. Anything else is no answer: no envelope under another status, a
  //    success that answers some other command, or a body that says ok and
  //    does not fit the contract of its operation. In the last two something
  //    answered ok, so something may have happened, and only the server's
  //    draft can say what. An answer like these can still name a wait, as a
  //    gateway's 503 does.
  const wait = waitIn(answer.retryAfter);
  return {
    result:
      wait === null
        ? { kind: 'no-answer' }
        : { kind: 'no-answer', retryAfterSeconds: wait },
    replayed: false,
  };
}
