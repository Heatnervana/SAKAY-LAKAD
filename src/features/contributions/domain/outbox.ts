import { toApiErrorCode, type ApiErrorCode } from '@contracts/api-envelope';

// The outbox is the queue of server commands a contributor has explicitly
// asked for: Save online and Submit. These are its state rules and nothing
// else. They use no network, storage, clock or randomness: the caller passes
// the time and the random source in, and keeps what comes back.
//
// Three ideas decide everything here.
// 1. A command is frozen when the person asks for it. The server keeps a
//    receipt under the key with a hash of the whole body, so sending the
//    identical request again is always safe, and it is the only way to learn
//    what became of a send that got no answer.
// 2. A send with no answer may have taken effect. The entry stays uncertain
//    until an answer shows that no send did. Until then it can be sent again
//    unchanged, or abandoned as unknown, and never cancelled as if unsent.
// 3. Only what time can fix is retried. Everything else waits for the person.

// Automatic resends before the person is asked: six sends at most.
export const maxRetries = 5;

// The longest wait an answer can name: a day, which is the most the server's
// own envelope can say. A longer one reads as no wait. The command is then
// resent on the backoff alone, five times at most, and after that it pauses
// for the person. A rate limit pauses at once, as one that names no wait
// does. So no answer parks a command for longer than a day without asking
// the person.
export const maxWaitSeconds = 86_400;

// The most lists and objects a listing holds inside one another, the listing
// itself counted. No form of this app builds one deeper than about ten. The
// bound is there so that whether a listing is plain JSON depends on the
// listing alone. Walked without one, a listing nested thousands deep passed
// while enough stack was left and failed when it was not: one stored text
// read as ready in a process that had been running and as unreadable in one
// just started.
const maxListingDepth = 64;

export type PauseReason =
  | 'sign-in'
  | 'quota'
  | 'conflict'
  | 'denied'
  | 'rejected'
  | 'expired'
  | 'failed';

export type SendProblem = {
  code: ApiErrorCode | 'NO_ANSWER';
  fieldErrors: Record<string, string> | null;
};

// Stored as JSON, so every field is null rather than absent and no value is
// a Date.
export type OutboxEntry = {
  operation: 'save' | 'submit';
  revisionId: string;
  idempotencyKey: string;
  issuedAt: string;
  expectedEditVersion: number | null; // a submit has null until its save is done
  content: unknown; // a save's frozen listing; null for a submit
  status: 'blocked' | 'waiting' | 'sending' | 'paused' | 'done';
  retries: number; // automatic resends used since it was queued or resumed
  // Epoch milliseconds. While waiting: not sent before this, and null means
  // as soon as possible. While paused: the time the server asked to wait
  // until, when its last answer named one.
  notBefore: number | null;
  uncertain: boolean; // a send may have taken effect; nothing has ruled it out
  pause: PauseReason | null;
  problem: SendProblem | null; // the last failure, kept for the screen
  receipt: { editVersion: number; submittedAt: string | null } | null;
};

export type Outbox = readonly OutboxEntry[];

// `refused` is the server's own envelope saying `ok: false`. It is also what
// the reader of answers in ./outbox-answer gives, with the code
// UNAUTHENTICATED, under a 401 for a body that is no such refusal and does
// not say `ok: true`. `no-answer` is everything else: a network error, a
// timeout, any other answer that is no envelope, and a success that fits the
// contract and answers another command. Such an answer can still name a
// wait, as a gateway's 503 does.
export type SendResult =
  | { kind: 'ok'; editVersion: number; submittedAt?: string }
  | {
      kind: 'refused';
      code: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
    }
  | { kind: 'no-answer'; retryAfterSeconds?: number };

// The wait before each of the five retries: 1, 2, 4, 8 and 16 seconds, never
// shorter and less than a quarter longer. `random` answers a number from 0 up
// to but not including 1. The rule asks for jitter and names no amount; the
// quarter is a proposal.
export function backoffMs(retry: number, random: () => number): number {
  const base = 1000 * 2 ** (retry - 1);
  return base + Math.floor(base * 0.25 * random());
}

// What a command starts with: never sent, so nothing is known or in doubt.
const unsent = {
  retries: 0,
  notBefore: null,
  uncertain: false,
  pause: null,
  problem: null,
  receipt: null,
} as const;

// The walk behind isPlainJson. `inside` is the number of lists and objects
// the value stands in, so a list or an object that stands in
// maxListingDepth of them is one too many.
function plainAt(value: unknown, inside: number): boolean {
  if (value === null) return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value !== 'object' || inside >= maxListingDepth) return false;
  // Not `every(plainAt)`: `every` would hand the index over as the depth.
  const member = (inner: unknown) => plainAt(inner, inside + 1);
  if (Array.isArray(value)) {
    // Object.keys gives the indexes of a list in order, and then any named
    // member. So a list is whole when it has as many keys as its length and
    // each key is the index of its place. That refuses a list with a gap
    // without building it out to its length, and a list with a named member,
    // which JSON would drop.
    const keys = Object.keys(value);
    return (
      keys.length === value.length &&
      keys.every((key, index) => key === String(index)) &&
      value.every(member)
    );
  }
  const kind: unknown = Object.getPrototypeOf(value);
  return (
    (kind === Object.prototype || kind === null) &&
    Object.values(value).every(member)
  );
}

// Whether JSON holds a value exactly: text, finite numbers, true, false, null,
// and lists and plain objects of those, at most maxListingDepth of them
// inside one another. The walk goes no deeper than that bound, so it ends on
// a value that holds itself as well, with a no. The stored form holds a
// listing to this too.
export const isPlainJson = (value: unknown): boolean => plainAt(value, 0);

// A copy of content that JSON holds exactly, so that the copy and the
// original share no part. Not structuredClone: the app's engine may not have
// it.
const copyOf = (plain: unknown): unknown => JSON.parse(JSON.stringify(plain));

// The copy a command is frozen with. JSON would write NaN as null, which the
// server reads as "unknown", and would drop a member that is undefined. A
// command must be what the person saw, so content JSON would change is the
// caller's fault and is refused, not quietly changed.
//
// That holds for what the walk of isPlainJson finds. Four changes pass it,
// and nothing more is looked for:
// - -0 is frozen, and stored, as 0, which is how JSON writes it. It is the
//   same number to the server, so it is not refused.
// - What only a program can build: a member that is not enumerable and a
//   member keyed by a symbol, which JSON leaves out, and a toJSON that is not
//   enumerable, which JSON would follow.
function frozenCopy(content: unknown): unknown {
  // Asked first, and only what passed is written out. The walk ends on
  // content that holds itself, where writing it out stops with the engine's
  // own error, which can quote keys of the content.
  if (!isPlainJson(content))
    throw new TypeError('A queued command holds only plain JSON.');
  return copyOf(content);
}

function saveEntry(
  revisionId: string,
  idempotencyKey: string,
  issuedAt: string,
  expectedEditVersion: number,
  content: unknown,
): OutboxEntry {
  return {
    operation: 'save',
    revisionId,
    idempotencyKey,
    issuedAt,
    expectedEditVersion,
    // Later edits to the draft cannot reach the queued command.
    content: frozenCopy(content),
    status: 'waiting',
    ...unsent,
  };
}

// The server reads every ID as a uuid, so one ID in two letter cases is one
// ID there. They are compared the same way here, and kept exactly as given: a
// command is sent as it was frozen.
export const sameId = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase();

// A second tap must not queue a second command, so a revision takes no new
// work while any of its commands is unfinished.
const isBusy = (outbox: Outbox, revisionId: string) =>
  outbox.some(
    (entry) => sameId(entry.revisionId, revisionId) && entry.status !== 'done',
  );

// Every step below finds a command by its key, so an outbox holds a key once.
const withKey = (outbox: Outbox, idempotencyKey: string) =>
  outbox.find((entry) => sameId(entry.idempotencyKey, idempotencyKey));

const holds = (outbox: Outbox, idempotencyKey: string) =>
  withKey(outbox, idempotencyKey) !== undefined;

// Save online.
export function enqueueSave(
  outbox: Outbox,
  intent: {
    revisionId: string;
    expectedEditVersion: number;
    content: unknown;
    idempotencyKey: string;
    issuedAt: string;
  },
): Outbox {
  if (isBusy(outbox, intent.revisionId) || holds(outbox, intent.idempotencyKey))
    return outbox;
  return [
    ...outbox,
    saveEntry(
      intent.revisionId,
      intent.idempotencyKey,
      intent.issuedAt,
      intent.expectedEditVersion,
      intent.content,
    ),
  ];
}

// Submit sends the version the person just previewed, so it always saves
// first. The submit stays blocked until that save answers with the version it
// produced, and can name no other.
export function enqueueSubmit(
  outbox: Outbox,
  intent: {
    revisionId: string;
    expectedEditVersion: number;
    content: unknown;
    saveKey: string;
    submitKey: string;
    issuedAt: string;
  },
): Outbox {
  if (
    isBusy(outbox, intent.revisionId) ||
    sameId(intent.saveKey, intent.submitKey) ||
    holds(outbox, intent.saveKey) ||
    holds(outbox, intent.submitKey)
  )
    return outbox;
  return [
    ...outbox,
    saveEntry(
      intent.revisionId,
      intent.saveKey,
      intent.issuedAt,
      intent.expectedEditVersion,
      intent.content,
    ),
    {
      operation: 'submit',
      revisionId: intent.revisionId,
      idempotencyKey: intent.submitKey,
      issuedAt: intent.issuedAt,
      expectedEditVersion: null,
      content: null,
      status: 'blocked',
      ...unsent,
    },
  ];
}

// The command to send now, or null. One command is in flight at a time, and
// a command that is waiting out its backoff does not hold up the ones behind.
export function nextToSend(outbox: Outbox, now: number): OutboxEntry | null {
  if (outbox.some((entry) => entry.status === 'sending')) return null;
  return (
    outbox.find(
      (entry) =>
        entry.status === 'waiting' &&
        (entry.notBefore === null || entry.notBefore <= now),
    ) ?? null
  );
}

// Answers a new outbox in which the entry with that key is changed, when it
// has the status named. Otherwise answers the outbox it was given, so that a
// caller can tell nothing happened.
function change(
  outbox: Outbox,
  idempotencyKey: string,
  status: OutboxEntry['status'],
  next: (entry: OutboxEntry) => OutboxEntry,
): Outbox {
  const found = withKey(outbox, idempotencyKey);
  if (!found || found.status !== status) return outbox;
  return outbox.map((entry) => (entry === found ? next(entry) : entry));
}

// Starts a send. It leaves `uncertain` as it was: the doubt an earlier send
// left outlasts this one, and a first send raises none until it goes
// unanswered. A command that is being sent cannot be removed either way.
export function markSending(outbox: Outbox, idempotencyKey: string): Outbox {
  if (outbox.some((entry) => entry.status === 'sending')) return outbox;
  return change(outbox, idempotencyKey, 'waiting', (entry) => ({
    ...entry,
    status: 'sending',
    notBefore: null,
  }));
}

// The exact body to send, or null for a submit whose save is not done yet.
// These fields and no others: the server refuses a field it does not know.
// The content is a copy, so a caller that writes to the body cannot change
// the command.
export function requestOf(entry: OutboxEntry) {
  const { idempotencyKey, issuedAt, revisionId, expectedEditVersion } = entry;
  if (expectedEditVersion === null) return null;
  const request = { idempotencyKey, issuedAt, revisionId, expectedEditVersion };
  return entry.operation === 'save'
    ? { ...request, content: copyOf(entry.content) }
    : request;
}

// Whether `other` is the submit that was queued behind this save and still
// waits for it.
const waitsFor = (save: OutboxEntry, other: OutboxEntry) =>
  save.operation === 'save' &&
  other.operation === 'submit' &&
  other.status === 'blocked' &&
  sameId(other.revisionId, save.revisionId);

// Where each failure stops once waiting cannot help.
const pauseFor: Record<SendProblem['code'], PauseReason> = {
  NO_ANSWER: 'failed',
  UNAVAILABLE: 'failed',
  RATE_LIMITED: 'quota',
  UNAUTHENTICATED: 'sign-in',
  CONFLICT: 'conflict',
  FORBIDDEN: 'denied',
  NOT_FOUND: 'denied',
  VALIDATION_FAILED: 'rejected',
  BAD_REQUEST: 'rejected',
  TOO_LARGE: 'rejected',
  KEY_REUSE: 'rejected',
  REQUEST_EXPIRED: 'expired',
  INTERNAL: 'failed',
};

// What each failure says about whether a send of this command took effect.
// The server keeps a receipt of every command it applied, under the account
// that sent it, the operation and the key. So this table speaks of sends
// under one account, and an entry names no account. The server looks for
// that receipt after it has checked the session, the command budget, the
// body's keys and size, the confirmed email and the form of the key and the
// time, and before it checks anything else.
// - raised: this send itself may have taken effect. No migration gives
//   INTERNAL, so nothing shows that it comes before a command is applied.
// - ended: given only once no receipt was found, or for a fault in the body,
//   which is the same in every send. So no send of this command took effect.
// - kept: nothing about an earlier send is concluded from it, and the entry
//   stays as it was. The reason is not the same for every code:
//   - UNAUTHENTICATED, RATE_LIMITED, FORBIDDEN and NOT_FOUND are given
//     before the receipt is looked for, or in more than one place.
//   - REQUEST_EXPIRED is given only once no receipt was found, but a receipt
//     is not kept for good: see the note at its row.
//   - KEY_REUSE is given in one place, at the receipt, when the one found
//     under the key is for another body. Every send of a command has the
//     same body, so that receipt was left by something else.
//   - No migration gives UNAVAILABLE, so nothing shows whether a receipt was
//     looked for before it was given.
const doubt: Record<SendProblem['code'], 'raised' | 'ended' | 'kept'> = {
  NO_ANSWER: 'raised',
  INTERNAL: 'raised',
  CONFLICT: 'ended',
  VALIDATION_FAILED: 'ended',
  BAD_REQUEST: 'ended',
  TOO_LARGE: 'ended',
  UNAUTHENTICATED: 'kept',
  RATE_LIMITED: 'kept',
  FORBIDDEN: 'kept',
  // Also the answer to a command that took effect, once access is lost.
  NOT_FOUND: 'kept',
  UNAVAILABLE: 'kept',
  KEY_REUSE: 'kept',
  // Also the answer to a command that took effect, once its receipt is gone.
  REQUEST_EXPIRED: 'kept',
};

// Whether a failure with this code leaves its command in doubt, whatever was
// known before it. The stored form holds an entry to this, and asks here so
// that the table stays in one place.
export const raisesDoubt = (code: SendProblem['code']) =>
  doubt[code] === 'raised';

function afterFailure(
  entry: OutboxEntry,
  result: Exclude<SendResult, { kind: 'ok' }>,
  now: number,
  random: () => number,
): OutboxEntry {
  const refused = result.kind === 'refused' ? result : null;
  // A code this build does not know reads as INTERNAL.
  const code = refused ? toApiErrorCode(refused.code) : 'NO_ANSWER';
  const problem: SendProblem = {
    code,
    fieldErrors: refused?.fieldErrors ? { ...refused.fieldErrors } : null,
  };
  // A refusal means this send took no effect. Whether it also settles an
  // earlier send that went unanswered depends on where the server gives it.
  const said = doubt[code];
  const uncertain = said === 'kept' ? entry.uncertain : said === 'raised';
  // A wait is a number of seconds from zero to a day. Anything else the
  // answer puts there reads as no wait: a value that is no number at all, a
  // number that is not one, a negative one, and one so large that it is
  // finite no longer in milliseconds. The type is asked first, because null,
  // true and text compare with these bounds as numbers do.
  const seconds = result.retryAfterSeconds;
  const serverWait =
    typeof seconds === 'number' && seconds >= 0 && seconds <= maxWaitSeconds
      ? seconds * 1000
      : null;

  // Only these can be fixed by time. The server sends a wait with a rate
  // limit only when waiting helps, so without one resending cannot succeed.
  const retryable =
    code === 'NO_ANSWER' ||
    code === 'UNAVAILABLE' ||
    (code === 'RATE_LIMITED' && serverWait !== null);

  if (retryable && entry.retries < maxRetries) {
    const retries = entry.retries + 1;
    // A longer wait asked for by the server replaces the backoff.
    const wait = Math.max(backoffMs(retries, random), serverWait ?? 0);
    return {
      ...entry,
      status: 'waiting',
      retries,
      notBefore: now + wait,
      uncertain,
      problem,
    };
  }
  return {
    ...entry,
    status: 'paused',
    pause: pauseFor[code],
    // Kept for the screen, which shows when a rate limit ends.
    notBefore: serverWait === null ? null : now + serverWait,
    uncertain,
    problem,
  };
}

// Records the answer to a send. An answer for a command that is not being
// sent changes nothing. The rules cannot tell one send's answer from
// another's, so the caller settles each send once and drops any answer that
// comes after.
//
// There is deliberately no check of `issuedAt` against the clock. The server
// looks for the receipt before it refuses an old request, so a command that
// took effect and lost its answer can still be confirmed by resending it, days
// later. A local "too old" rule would leave the person not knowing whether
// they submitted.
export function settle(
  outbox: Outbox,
  idempotencyKey: string,
  result: SendResult,
  now: number,
  random: () => number,
): Outbox {
  const sent = withKey(outbox, idempotencyKey);
  if (!sent || sent.status !== 'sending') return outbox;

  if (result.kind !== 'ok') {
    const failed = afterFailure(sent, result, now, random);
    return outbox.map((entry) => (entry === sent ? failed : entry));
  }

  const { editVersion } = result;
  return outbox.map((entry): OutboxEntry => {
    if (entry === sent)
      return {
        ...entry,
        status: 'done',
        notBefore: null,
        uncertain: false,
        pause: null,
        problem: null,
        receipt: { editVersion, submittedAt: result.submittedAt ?? null },
      };
    // The submit names the version its save produced.
    if (waitsFor(sent, entry))
      return { ...entry, status: 'waiting', expectedEditVersion: editVersion };
    return entry;
  });
}

// A command can be removed only while it is neither being sent nor finished.
// A finished command leaves through clearDone instead.
const isIdle = (entry: OutboxEntry) =>
  entry.status === 'blocked' ||
  entry.status === 'waiting' ||
  entry.status === 'paused';

// The outbox without this command and, for a save, the submit behind it.
const without = (outbox: Outbox, found: OutboxEntry) =>
  outbox.filter((entry) => entry !== found && !waitsFor(found, entry));

// Removes a command that certainly did not take effect: it was never sent, or
// every doubt about it has been settled. Cancelling a save takes the submit
// that waits for it along.
export function cancel(outbox: Outbox, idempotencyKey: string): Outbox {
  const found = withKey(outbox, idempotencyKey);
  if (!found || !isIdle(found) || found.uncertain) return outbox;
  return without(outbox, found);
}

// Gives up on a command whose outcome is unknown: it may have reached the
// server and no answer has settled it. This is the way out when a resend can
// no longer be answered, say once access to the place is lost. The screen
// must say that the outcome is unknown, never that the command was cancelled.
// Nothing here remembers the doubt once the command is gone, so the caller
// reads the draft from the server before it abandons, and shows what the
// server holds. Abandoning a save takes the submit that waits for it along.
// The revision then takes new work again, which is safe because the server
// checks the version every command names.
export function abandon(outbox: Outbox, idempotencyKey: string): Outbox {
  const found = withKey(outbox, idempotencyKey);
  if (!found || !isIdle(found) || !found.uncertain) return outbox;
  return without(outbox, found);
}

// The person's "try again", and the step after signing in again. It resends
// the same frozen command with the retries counted afresh.
export function resume(outbox: Outbox, idempotencyKey: string): Outbox {
  return change(outbox, idempotencyKey, 'paused', (entry) => ({
    ...entry,
    status: 'waiting',
    retries: 0,
    notBefore: null,
    pause: null,
  }));
}

// For an outbox loaded after the app was killed. A send that was in flight
// when the app died may have arrived.
export function recover(outbox: Outbox): Outbox {
  if (!outbox.some((entry) => entry.status === 'sending')) return outbox;
  return outbox.map((entry): OutboxEntry =>
    entry.status === 'sending'
      ? { ...entry, status: 'waiting', uncertain: true, notBefore: null }
      : entry,
  );
}

// Drops finished commands once the caller has recorded their receipts with
// the draft. A waiting submit whose save is dropped already carries the
// version to name.
export function clearDone(outbox: Outbox): Outbox {
  if (!outbox.some((entry) => entry.status === 'done')) return outbox;
  return outbox.filter((entry) => entry.status !== 'done');
}
