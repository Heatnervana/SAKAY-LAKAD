import { z } from 'zod';

import { draftContentSchema, storedDraftContentSchema } from './draft-content';
import {
  chars,
  commandFields,
  editVersion,
  utcMoment,
  uuid,
  whole,
} from './primitives';

// The request and the answer of the five draft functions in
// supabase/migrations/007_drafts.sql: reading a revision with its review
// state, and opening, saving, discarding and submitting a draft. As in
// accounts.ts, a request is strict, so a misspelled key fails here and not at
// the server. An answer is not: the server writes every key every time, with
// null for a value it does not know, and a key it adds later is dropped. The
// listing inside a save and inside a read is checked by draft-content.ts,
// where its rules are written once.
//
// Everything that needs the database or the clock is left to the server: who
// is signed in and whether their email is confirmed, budgets and quotas, the
// receipt of an earlier send (KEY_REUSE, a replay), how old issuedAt is,
// whether the sender manages the place, the draft's state and version
// (CONFLICT), the place's one open revision, whether a source revision exists
// and is current, and what a draft still lacks when it is submitted.
//
// The size of a save needs neither, and is measured here as the server
// measures it. Two things about it are still left to the server: a number
// that Postgres prints longer than JSON.stringify does, and a sender that
// does not send what parse returns.

// A rule on a whole request is asked only when every field is valid, so that
// a request with a fault of its own reports that fault and nothing more. Left
// to itself, Zod skips such a rule after a missing key or a wrong type, and
// still runs it after a key nobody knows, a malformed ID or text that is too
// long.
const whenValid = (payload: { issues: unknown[] }) =>
  payload.issues.length === 0;

// The states of a revision, as the CHECK on its column lists them. A
// discarded draft has none: its rows are gone.
export const revisionStatus = z.enum([
  'draft',
  'submitted',
  'rejected',
  'published',
  'superseded',
]);

// get_draft_v1 ---------------------------------------------------------------

// A read and not a command: it carries no key and no send time.
export const getDraftRequestSchema = z.strictObject({ revisionId: uuid });

// One revision with its review state. No rule ties the status to the two
// times or to the feedback: the table has no such CHECK.
export const draftDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  // Any of the five: this reads a revision in any state, not a draft alone.
  status: revisionStatus,
  editVersion,
  // The revision that was published when this one was opened, if any.
  baseRevisionId: uuid.nullable(),
  // The place's published revision, if it was ever published. The public sees
  // it while the place is listed. A withdrawn place keeps it and is hidden
  // from the public.
  publishedRevisionId: uuid.nullable(),
  // Text in an answer is chars(): held to the CHECK on its column, never
  // trimmed.
  ownerFeedback: chars(1, 2000).nullable(),
  submittedAt: utcMoment.nullable(),
  reviewedAt: utcMoment.nullable(),
  content: storedDraftContentSchema,
});

// open_draft_v1 --------------------------------------------------------------

export const openDraftRequestSchema = z
  .strictObject({
    ...commandFields,
    placeId: uuid,
    // Both are sent even when null: no source means an empty draft, and no
    // expected revision means the sender believes nothing is published.
    sourceRevisionId: uuid.nullable(),
    expectedPublishedRevisionId: uuid.nullable(),
  })
  // Only a place that was never published may start from nothing. The server
  // first refuses an expected revision that is not the published one, then a
  // published place with no source: so a request with an expected revision
  // and no source can never succeed. The reverse can: a place that was never
  // published may start from its own rejected first revision.
  .refine(
    (request) =>
      request.sourceRevisionId !== null ||
      request.expectedPublishedRevisionId === null,
    {
      // Where the server names the fault: it answers
      // {"sourceRevisionId": "required"} (007 lines 407 to 411).
      path: ['sourceRevisionId'],
      // The server checks the keys and the form of every field before this
      // rule (lines 373 to 393), and reports only the first fault it meets.
      when: whenValid,
    },
  );

export const openDraftDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  // The revision that was published when the draft was opened, if any.
  baseRevisionId: uuid.nullable(),
  // A new draft starts at version 1, and a replay returns this answer as it
  // was stored.
  editVersion: z.literal(1),
});

// save_draft_v1 --------------------------------------------------------------

// The most a save may weigh: 512 KiB, in bytes of the text the server
// measures. The server answers TOO_LARGE above it.
export const maxSaveBytes = 524_288;

// The size of a request as the server measures it, counted from the compact
// text JSON.stringify writes. The server holds the request as jsonb and
// measures the text Postgres prints for it. By the Postgres documentation
// jsonb prints one space after every colon and every comma between keys,
// values and items, as in {"bar": "baz", "active": false, "balance": 7.77},
// and orders the keys of an object its own way. The order changes no length
// while no key stands twice in an object, and JSON.stringify writes none
// twice. So each colon and comma outside a text counts one byte more. An
// empty object and an empty list are counted as {} and []. Inside a text no
// colon or comma counts more, and a backslash escapes the unit after it, so
// \" does not end the text. The rest is the length of the text in UTF-8, by
// code point: one byte below U+0080, two below U+0800, four above U+FFFF and
// three for the rest. Counted here in one pass, with no Buffer, no
// TextEncoder and no regular expression: this file also runs in Deno and in
// the app, and a save is half a megabyte.
const sizeAtServer = (json: string) => {
  let bytes = 0;
  let inText = false;
  for (let index = 0; index < json.length; index += 1) {
    const point = json.codePointAt(index) ?? 0;
    if (point > 0xffff) {
      // A code point above U+FFFF takes two units of the string.
      bytes += 4;
      index += 1;
    } else if (point >= 0x800) bytes += 3;
    else if (point >= 0x80) bytes += 2;
    else {
      bytes += 1;
      const mark = json.charAt(index);
      if (inText) {
        if (mark === '"') inText = false;
        else if (mark === '\\') {
          // What a backslash escapes is one byte more, and never the end of
          // the text.
          bytes += 1;
          index += 1;
        }
      } else if (mark === '"') inText = true;
      else if (mark === ':' || mark === ',') bytes += 1;
    }
  }
  return bytes;
};

export const saveDraftRequestSchema = z
  .strictObject({
    ...commandFields,
    revisionId: uuid,
    // The version the sender read: a save applies to that version only.
    expectedEditVersion: editVersion,
    // The whole listing: a save replaces the draft.
    content: draftContentSchema,
  })
  // The size of a save, measured as the server measures it: 007 line 809
  // refuses a request whose text, as Postgres prints it, is over the limit.
  // The measure is still a lower bound. A number the server prints longer
  // than JSON.stringify does, as it prints 1e-7 in full, 0.0000001, makes
  // only the server's text longer. JSON.stringify writes an exponent only for
  // a number of 1e21 and more, which no number of a save is, or for one
  // nearer to zero than 0.000001 and not zero. Among the numbers of a save
  // only a coordinate can be such a one, a latitude or a longitude: every
  // other is whole. And the request is measured as this schema keeps it, with
  // its text trimmed, which is never longer than what was given: a sender
  // that does not send what parse returns may send more. So a save refused
  // here for its size is refused there, and nearly every save refused there
  // is refused here. For a save that is too large and has a faulty field the
  // server answers TOO_LARGE, because it checks unknown keys, then the size,
  // then the fields (007 lines 806 to 827), and the contract names the field.
  .refine((request) => sizeAtServer(JSON.stringify(request)) <= maxSaveBytes, {
    // The fault is reported at the request itself, as the server's TOO_LARGE
    // names no field, and it carries that code: no other fault of a save
    // does, so a caller can tell this one from all the others.
    params: { code: 'TOO_LARGE' },
    // A save with a fault of its own reports that fault and no size.
    when: whenValid,
  });

export const saveDraftDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  // From 2: the answer is the expected version plus one, and the expected
  // version is at least 1.
  editVersion: whole(2, 2_147_483_647),
});

// discard_draft_v1 -----------------------------------------------------------

export const discardDraftRequestSchema = z.strictObject({
  ...commandFields,
  revisionId: uuid,
  expectedEditVersion: editVersion,
});

// The draft is gone, with everything only it held.
export const discardDraftDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  status: z.literal('discarded'),
});

// submit_revision_v1 ---------------------------------------------------------

// No content: submitting sends the draft as it was last saved, at the version
// the sender read.
export const submitRevisionRequestSchema = z.strictObject({
  ...commandFields,
  revisionId: uuid,
  expectedEditVersion: editVersion,
});

export const submitRevisionDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  status: z.literal('submitted'),
  // The expected version, unchanged.
  editVersion,
  submittedAt: utcMoment,
});

export type RevisionStatus = z.infer<typeof revisionStatus>;
export type GetDraftRequest = z.infer<typeof getDraftRequestSchema>;
export type DraftData = z.infer<typeof draftDataSchema>;
export type OpenDraftRequest = z.infer<typeof openDraftRequestSchema>;
export type OpenDraftData = z.infer<typeof openDraftDataSchema>;
export type SaveDraftRequest = z.infer<typeof saveDraftRequestSchema>;
export type SaveDraftData = z.infer<typeof saveDraftDataSchema>;
export type DiscardDraftRequest = z.infer<typeof discardDraftRequestSchema>;
export type DiscardDraftData = z.infer<typeof discardDraftDataSchema>;
export type SubmitRevisionRequest = z.infer<typeof submitRevisionRequestSchema>;
export type SubmitRevisionData = z.infer<typeof submitRevisionDataSchema>;
