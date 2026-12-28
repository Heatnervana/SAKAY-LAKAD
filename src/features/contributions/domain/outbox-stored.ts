import { z } from 'zod';

import { apiErrorCodes } from '@contracts/api-envelope';
import { editVersion, utcMoment, uuid, whole } from '@contracts/primitives';

import {
  isPlainJson,
  maxRetries,
  raisesDoubt,
  recover,
  type Outbox,
  type OutboxEntry,
  type PauseReason,
} from './outbox';

// The outbox as it is kept on the device. outboxToText writes it as one text
// and outboxFromText reads a stored text back.
//
// The outbox must survive the app being killed, and what comes back from
// storage is external input. The rules in ./outbox trust the outbox they are
// handed: given a damaged one they could send a command twice under a new
// guise, or leave a draft locked for good. So damage is found here, on load.
// An outbox is held to the same checks before it is written, so that no
// caller's fault is stored as damage.
//
// 1. A stored outbox is held to what the rules could have produced. Its
//    form is checked first, and then the fifteen rules numbered below: what
//    the steps of ./outbox can leave behind, inside one entry and across
//    entries. An outbox that passes both is read. Passing does not prove
//    that the steps produced it, because not everything they never leave is
//    checked.
// 2. Report, never repair. A stored outbox that does not fit is a person's
//    unsent work. The answer says where it does not fit and the caller leaves
//    the text as it is: no entry is dropped, no field defaulted, no key
//    ignored. One thing is out of reach here: a text that names a key twice.
//    JSON.parse reads such a key by its last naming, so
//    `{"schemaVersion":1,"entries":[...],"entries":[]}` reads as ready with
//    no command. No JSON writer writes such a text.
// 3. A problem is a path into the stored value, never a value found there. A
//    draft is private, and a list of problems may end up in a log. A key
//    that the form does not name is a value found there too, and is written
//    as `?`.
//
// Some things the steps never leave are not checked. A time far in the
// future is one: telling it would need a clock. So is a waiting command that
// holds a time and no failure, and a released submit that names another
// version than the receipt of its save. Whether `pause` is the reason that
// belongs to `problem.code` is not checked either: that table is private to
// ./outbox, and only a label depends on it. Four more kinds read as ready
// and are left by no step, and no rule is held against them:
// - a command paused after CONFLICT, VALIDATION_FAILED, BAD_REQUEST or
//   TOO_LARGE and yet in doubt;
// - retries used by a command that waits or is being sent, with no failure
//   or after a failure that is never retried;
// - a command paused after NO_ANSWER or UNAVAILABLE with retries left;
// - a time on a waiting command that has used no retry.
// A listing is held to plain JSON and to nothing more.
//
// Like ./outbox, these use no clock, randomness or storage, and change
// nothing they are given.

// A later build may change the stored form. An older build then reports the
// text and does not misread it.
export const storedOutboxVersion = 1;

export type StoredOutbox =
  | { kind: 'ready'; outbox: Outbox }
  | { kind: 'unreadable'; problems: readonly string[] };

// PauseReason is a type, so its values are written once more here. The two
// cannot drift apart: `satisfies` refuses a value the type lacks, and
// outboxToText stops compiling when the type gains one.
const pauseReasons = [
  'sign-in',
  'quota',
  'conflict',
  'denied',
  'rejected',
  'expired',
  'failed',
] as const satisfies readonly PauseReason[];

// How a problem writes a key that the form does not name. Such a key comes
// from the stored text and can be any text at all, so it is never copied.
// Several of them in one object are one place.
const unnamed = '?';

// Whether an object is a plain one, by the test isPlainJson has: its
// prototype is that of every plain object, or it has none. JSON writes an
// object of another kind as something other than its members, a Date as
// text for one, and that would not read back.
const isPlain = (value: object) => {
  const kind: unknown = Object.getPrototypeOf(value);
  return kind === Object.prototype || kind === null;
};

// The field errors of a refusal: a plain object of text values. Written out,
// because z.record leaves out a key named __proto__ without reporting it, and
// no key is ignored here: each one is kept, or its value is reported. The
// form names none of these keys, so the place of such a value is written
// with `?`. Field errors that are no plain object are reported at their own
// place.
const fieldErrorsSchema = z.unknown().transform((stored, context) => {
  if (
    typeof stored !== 'object' ||
    stored === null ||
    Array.isArray(stored) ||
    !isPlain(stored)
  ) {
    context.issues.push({ code: 'custom', input: stored });
    return z.NEVER;
  }
  const texts: [string, string][] = [];
  for (const [key, value] of Object.entries(stored))
    if (typeof value === 'string') texts.push([key, value]);
    else context.issues.push({ code: 'custom', input: value, path: [unnamed] });
  // Object.fromEntries defines every key, where assigning to __proto__ would
  // set nothing.
  return Object.fromEntries(texts);
});

// Whether a listing is one that JSON holds exactly, asked so that an answer
// always comes. isPlainJson ends on every listing a text can hold: it walks
// no deeper than its bound. It can still throw on a listing that only a
// program can build and that outboxToText may be handed: one with a member
// that throws when it is read, or a proxy that has been revoked. Such a
// listing is not one that JSON holds exactly, so that error is taken for a
// no.
const heldExactly = (listing: unknown) => {
  try {
    return isPlainJson(listing);
  } catch {
    return false;
  }
};

// IDs and times are held to the form the app writes, though the type says
// text, so another form here is damage. For a time that form is narrower
// than the server's: the server casts a time, and that cast is read, though
// it was never run, as taking 24:00:00 and a second numbered 60, which this
// form refuses.
// Every object is strict, because a key this build does not know was written
// by something else, and dropping it would be a silent repair.
const entrySchema = z.strictObject({
  operation: z.enum(['save', 'submit']),
  revisionId: uuid,
  idempotencyKey: uuid,
  issuedAt: utcMoment,
  expectedEditVersion: editVersion.nullable(),
  // Any value that JSON holds exactly, which is what a command is frozen
  // with. The outbox carries a listing and never reads inside it, and a
  // command is sent exactly as it was frozen. A number that JSON would turn
  // into null is damage, wherever in the listing it stands, and the place
  // reported is the listing.
  content: z.unknown().refine(heldExactly),
  status: z.enum(['blocked', 'waiting', 'sending', 'paused', 'done']),
  retries: whole(0, maxRetries),
  notBefore: z.number().nullable(),
  uncertain: z.boolean(),
  pause: z.enum(pauseReasons).nullable(),
  problem: z
    .strictObject({
      code: z.enum([...apiErrorCodes, 'NO_ANSWER']),
      fieldErrors: fieldErrorsSchema.nullable(),
    })
    .nullable(),
  receipt: z
    .strictObject({ editVersion, submittedAt: utcMoment.nullable() })
    .nullable(),
});

const storedSchema = z.strictObject({
  schemaVersion: z.literal(storedOutboxVersion),
  entries: z.array(entrySchema),
});

// A place in the stored value: its keys from the top joined with a dot, list
// indexes included. `$` is the value as a whole.
const placeOf = (keys: readonly PropertyKey[]) =>
  keys.length === 0 ? '$' : keys.join('.');

// Where the form is wrong. Zod names the keys that should not be there on
// the object that holds them. Here they are one place inside that object,
// written with `?` and never with the keys themselves.
const formProblems = (issues: z.ZodError['issues']) =>
  issues.map((issue) =>
    placeOf(
      issue.code === 'unrecognized_keys'
        ? [...issue.path, unnamed]
        : issue.path,
    ),
  );

// The keys of one entry that no step of ./outbox could have left as they
// are. The rules are numbered through this file, 1 to 15, and each says which
// steps it rests on. Rules 1 to 9 and 15 hold inside one entry, and rules 10
// to 14 across entries.
function misfits(entry: OutboxEntry): (keyof OutboxEntry)[] {
  const blocked = entry.status === 'blocked';
  const sending = entry.status === 'sending';
  const paused = entry.status === 'paused';
  const done = entry.status === 'done';
  const rules: [broken: boolean, key: keyof OutboxEntry][] = [
    // 1. enqueueSubmit queues a submit blocked and naming no version, and
    //    settle gives it one as it releases it. A save names its version from
    //    the start, and no step takes a version away.
    [(entry.expectedEditVersion === null) !== blocked, 'expectedEditVersion'],
    // 2. Only that submit is ever queued blocked.
    [blocked && entry.operation !== 'submit', 'status'],
    // 3. It is queued with no listing, and nothing writes `content` later.
    [entry.operation === 'submit' && entry.content !== null, 'content'],
    // 4. settle sets the reason as it pauses a command, and resume clears it
    //    as the command leaves the pause.
    [(entry.pause !== null) !== paused, 'pause'],
    // 5. settle writes the receipt as the command is done, and only then.
    [(entry.receipt !== null) !== done, 'receipt'],
    // 6. A pause keeps the failure that caused it. A command that was never
    //    sent has none, and success clears it.
    [entry.problem === null ? paused : blocked || done, 'problem'],
    // 7. Nothing is in doubt about a command that was never sent, and success
    //    ends the doubt.
    [(blocked || done) && entry.uncertain, 'uncertain'],
    // 8. A time is held only while a command waits or is paused: a command
    //    starts without one, and markSending and success clear it.
    [(blocked || sending || done) && entry.notBefore !== null, 'notBefore'],
    // 9. A command that was never sent has used no retry.
    [blocked && entry.retries !== 0, 'retries'],
    // 15. settle puts a command in doubt as it records a failure after which
    //     the send itself may have taken effect. No step ends that doubt
    //     while this failure is the last one: only a later answer does, and
    //     that answer takes the failure's place. Stored without the doubt,
    //     the command could be cancelled as if it had never been sent.
    [
      entry.problem !== null &&
        raisesDoubt(entry.problem.code) &&
        !entry.uncertain,
      'uncertain',
    ],
  ];
  return rules.filter(([broken]) => broken).map(([, key]) => key);
}

// What an ID is compared by. Two IDs are the same when they are equal without
// regard to letter case, as the server compares them and as ./outbox does.
const compared = (id: string) => id.toLowerCase();

// Where a stored outbox of the right form is not one the rules could have
// produced: inside each entry, and then across entries. Rules 10 to 12 name
// the later of two entries that cannot both stand: two that hold one key,
// two that are being sent, two unfinished saves or two unfinished submits of
// one revision. Rules 13 and 14 name the submit, not the save: a blocked
// submit with no unfinished save of its revision before it, and a released
// one with such a save anywhere in the list, before it or after it.
function ruleProblems(outbox: Outbox): string[] {
  const problems: string[] = [];
  const report = (index: number, key: keyof OutboxEntry) =>
    problems.push(placeOf(['entries', index, key]));

  // The revisions with an unfinished save anywhere in the list.
  const unfinishedSaves = new Set(
    outbox
      .filter((entry) => entry.operation === 'save' && entry.status !== 'done')
      .map((entry) => compared(entry.revisionId)),
  );
  // What the entries before the one at hand hold.
  const keys = new Set<string>();
  const savesSoFar = new Set<string>();
  const submitsSoFar = new Set<string>();
  let sending = false;

  outbox.forEach((entry, index) => {
    for (const key of misfits(entry)) report(index, key);

    // 10. Every step finds a command by its key, so no key is held twice.
    const key = compared(entry.idempotencyKey);
    if (keys.has(key)) report(index, 'idempotencyKey');
    keys.add(key);

    // 11. markSending starts no send while another is in flight.
    if (entry.status === 'sending') {
      if (sending) report(index, 'status');
      sending = true;
    }

    if (entry.status === 'done') return;
    const revision = compared(entry.revisionId);

    // 12. Nothing is queued for a revision while a command of it is
    //     unfinished, so it has at most one unfinished save and at most one
    //     unfinished submit.
    const soFar = entry.operation === 'save' ? savesSoFar : submitsSoFar;
    if (soFar.has(revision)) report(index, 'revisionId');
    soFar.add(revision);

    if (entry.operation !== 'submit') return;
    if (entry.status === 'blocked') {
      // 13. enqueueSubmit queues the submit right behind its save. cancel and
      //     abandon remove the two together, and settle releases the submit
      //     as the save finishes. So an unfinished save stands before it.
      if (!savesSoFar.has(revision)) report(index, 'status');
    } else if (unfinishedSaves.has(revision)) {
      // 14. By the same refusal, an unfinished save and an unfinished submit
      //     of one revision were queued together by enqueueSubmit, and that
      //     submit stays blocked until the save is done.
      report(index, 'status');
    }
  });
  return problems;
}

// Each path once, in plain string order.
const unreadable = (problems: readonly string[]): StoredOutbox => ({
  kind: 'unreadable',
  problems: [...new Set(problems)].sort(),
});

// Holds a value to the stored form and then to the rules. Both ways through
// this file meet here: the value read from a text, and the outbox about to
// be written. The rules are checked only once the form is right.
function fitted(value: unknown): StoredOutbox {
  const form = storedSchema.safeParse(value);
  if (!form.success) return unreadable(formProblems(form.error.issues));

  // No cast: the compiler proves that what the form lets through is an
  // outbox.
  const outbox: Outbox = form.data.entries;
  const problems = ruleProblems(outbox);
  return problems.length > 0 ? unreadable(problems) : { kind: 'ready', outbox };
}

// The one sentence that every error of outboxToText starts with. The places
// follow it, as outboxFromText would report them, and never a value.
const notWritten = 'An outbox that would not read back is not written:';

// Writes an outbox that the steps of ./outbox produced. An outbox that would
// not read back is the caller's fault, as content that is no plain JSON is
// in ./outbox. It is refused with a TypeError and nothing is written: one
// fault would make the whole stored outbox unreadable, and every other
// command in it with that one.
export function outboxToText(outbox: Outbox): string {
  // Typed as the stored form. When OutboxEntry gains a value the form does
  // not know, this line stops compiling; when the form allows one that
  // OutboxEntry lacks, the line that builds the outbox in fitted does.
  const entries: readonly z.infer<typeof entrySchema>[] = outbox;
  // The outbox is checked as it was given, not as its text reads back. In
  // the text JSON has already turned a number that is not one into null, and
  // null can read back as another outbox: a wait that is gone, for one.
  const checked = fitted({ schemaVersion: storedOutboxVersion, entries });
  if (checked.kind === 'unreadable')
    throw new TypeError(`${notWritten} ${checked.problems.join(', ')}`);
  // What is written is the copy the check built, not the outbox as it was
  // given. The check reads each key by name, and JSON could write the given
  // outbox as something else: without a key an entry does not own, or as
  // whatever a toJSON of the list answers. For an outbox the steps produced
  // the two texts are the same. A listing is not copied: the one written is
  // the one that was held to plain JSON.
  return JSON.stringify({
    schemaVersion: storedOutboxVersion,
    entries: checked.outbox,
  });
}

export function outboxFromText(stored: string | null): StoredOutbox {
  // Nothing has been stored yet.
  if (stored === null) return { kind: 'ready', outbox: [] };

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    return unreadable(['$']);
  }
  const read = fitted(value);
  if (read.kind === 'unreadable') return read;

  // A command that was being sent when the app died may have arrived, and a
  // caller that forgot this step would send it as if nothing had happened.
  return { kind: 'ready', outbox: recover(read.outbox) };
}
