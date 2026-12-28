import { z } from 'zod';

import {
  chars,
  commandFields,
  editVersion,
  page,
  pageFields,
  prose,
  text,
  utcMoment,
  uuid,
} from './primitives';

// The request and the answer of the seven member functions in
// supabase/migrations/006_accounts_claims.sql: a member's profile, the places
// they manage and their claims to manage one. As in public-reads.ts, a request
// is strict at every level, so a misspelled key fails here and not at the
// server. An answer is not: the server writes every key every time, with null
// for a value it does not know, and a key it adds later is dropped.
//
// Everything that needs the database or the clock is left to the server: the
// receipt of an earlier send (KEY_REUSE, a replay), how old issuedAt is,
// budgets and quotas, conflicts, and whether the sender may see a place.
// What is inside a cursor is left to the server for another reason: it is a
// form only the server reads, and it may change.

export const profileLocale = z.enum(['en', 'fil']);
export const claimKind = z.enum(['owner', 'tourism_desk']);
export const claimStatus = z.enum([
  'pending',
  'approved',
  'rejected',
  'withdrawn',
]);
export const placeStatus = z.enum(['unpublished', 'listed', 'withdrawn']);
// A role at the place, or intake: what its creator holds until the place is
// first published.
export const placeAccess = z.enum(['owner', 'tourism_desk', 'intake']);

// Text in an answer is chars(): held to the CHECK on its column, never
// trimmed. text() and prose() are for what a person typed.
const displayName = chars(1, 80).nullable();
// private.place_name: the public name once published, the newest draft's
// before that. Null for a draft with no name yet, and for a place the caller
// may not read.
const placeName = chars(1, 160).nullable();
const ownerFeedback = chars(1, 2000).nullable();

// get_my_profile_v1 ----------------------------------------------------------

export const getMyProfileRequestSchema = z.strictObject({});

export const myProfileDataSchema = z
  .object({
    displayName,
    locale: profileLocale,
    updatedAt: utcMoment.nullable(),
    capabilities: z.object({
      contribute: z.boolean(),
      moderate: z.boolean(),
      admin: z.boolean(),
    }),
  })
  // A member who has saved no profile yet reads no name, English and no
  // update time. A saved profile always has its update time.
  .refine(
    (profile) =>
      profile.updatedAt !== null ||
      (profile.displayName === null && profile.locale === 'en'),
  );

// update_profile_v1 ----------------------------------------------------------

export const updateProfileRequestSchema = z.strictObject({
  ...commandFields,
  // Always sent, so a short body never clears the name by leaving it out.
  // text() refuses blank text, which the server reads as no name: the caller
  // sends null, and nothing here turns a blank into null.
  displayName: text(80).nullable(),
  locale: profileLocale,
  // The updatedAt the profile read answered, sent back as the same string:
  // the server compares it to the stored time exactly, to the microsecond.
  // That read answers null for a member with no profile, and a first write
  // hands the null back as it is, or leaves the key out.
  expectedUpdatedAt: utcMoment.nullish(),
});

export const updateProfileDataSchema = z.object({
  displayName,
  locale: profileLocale,
  updatedAt: utcMoment,
});

// create_place_v1 ------------------------------------------------------------

export const createPlaceRequestSchema = z.strictObject({
  ...commandFields,
  claimKind,
  evidence: prose(2000),
});

export const createPlaceDataSchema = z.object({
  placeId: uuid,
  revisionId: uuid,
  claimId: uuid,
  // A new place starts with an empty first draft, and a replay returns this
  // answer as it was stored.
  editVersion: z.literal(1),
});

// list_my_places_v1 ----------------------------------------------------------

export const listMyPlacesRequestSchema = z.strictObject(pageFields);

export const myPlaceSchema = z
  .object({
    placeId: uuid,
    status: placeStatus,
    name: placeName,
    access: placeAccess,
    publishedRevisionId: uuid.nullable(),
    createdAt: utcMoment,
    // The draft being written or awaiting review, if there is one.
    openRevision: z
      .object({
        revisionId: uuid,
        status: z.enum(['draft', 'submitted']),
        editVersion,
        submittedAt: utcMoment.nullable(),
      })
      .nullable(),
    // The newest rejection of a revision based on the one published now, or
    // on none while nothing is published. It matters until the next
    // publication replaces what it was about.
    lastRejection: z
      .object({
        revisionId: uuid,
        ownerFeedback,
        reviewedAt: utcMoment.nullable(),
      })
      .nullable(),
    // The caller's own newest claim for this place.
    claim: z
      .object({
        claimId: uuid,
        requestedKind: claimKind,
        status: claimStatus,
        ownerFeedback,
      })
      .nullable(),
  })
  // A place is unpublished exactly until it has a published revision.
  .refine(
    (place) =>
      (place.status === 'unpublished') === (place.publishedRevisionId === null),
  )
  // Intake ends when the place is first published.
  .refine(
    (place) => place.access !== 'intake' || place.status === 'unpublished',
  );

// private.time_page: a list that runs newest first.
export const listMyPlacesDataSchema = page(myPlaceSchema);

// create_claim_v1 ------------------------------------------------------------

export const createClaimRequestSchema = z.strictObject({
  ...commandFields,
  placeId: uuid,
  requestedKind: claimKind,
  evidence: prose(2000),
});

// A claim grants nothing until a moderator approves it.
export const createClaimDataSchema = z.object({
  claimId: uuid,
  status: z.literal('pending'),
});

// withdraw_claim_v1 ----------------------------------------------------------

export const withdrawClaimRequestSchema = z.strictObject({
  ...commandFields,
  claimId: uuid,
  // Only a claim that still awaits review can be withdrawn.
  expectedStatus: z.literal('pending'),
});

export const withdrawClaimDataSchema = z.object({
  claimId: uuid,
  status: z.literal('withdrawn'),
});

// list_my_requests_v1 --------------------------------------------------------

export const listMyRequestsRequestSchema = z.strictObject({
  // Only claims exist so far. Reports and privacy requests join with their
  // commands.
  kind: z.literal('claim'),
  ...pageFields,
});

export const myRequestSchema = z.object({
  claimId: uuid,
  placeId: uuid,
  placeName,
  requestedKind: claimKind,
  status: claimStatus,
  ownerFeedback,
  // When the claim was sent.
  createdAt: utcMoment,
  reviewedAt: utcMoment.nullable(),
});

export const listMyRequestsDataSchema = page(myRequestSchema);

export type ProfileLocale = z.infer<typeof profileLocale>;
export type ClaimKind = z.infer<typeof claimKind>;
export type ClaimStatus = z.infer<typeof claimStatus>;
export type PlaceStatus = z.infer<typeof placeStatus>;
export type PlaceAccess = z.infer<typeof placeAccess>;
export type GetMyProfileRequest = z.infer<typeof getMyProfileRequestSchema>;
export type MyProfileData = z.infer<typeof myProfileDataSchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
export type UpdateProfileData = z.infer<typeof updateProfileDataSchema>;
export type CreatePlaceRequest = z.infer<typeof createPlaceRequestSchema>;
export type CreatePlaceData = z.infer<typeof createPlaceDataSchema>;
export type ListMyPlacesRequest = z.infer<typeof listMyPlacesRequestSchema>;
export type MyPlace = z.infer<typeof myPlaceSchema>;
export type ListMyPlacesData = z.infer<typeof listMyPlacesDataSchema>;
export type CreateClaimRequest = z.infer<typeof createClaimRequestSchema>;
export type CreateClaimData = z.infer<typeof createClaimDataSchema>;
export type WithdrawClaimRequest = z.infer<typeof withdrawClaimRequestSchema>;
export type WithdrawClaimData = z.infer<typeof withdrawClaimDataSchema>;
export type ListMyRequestsRequest = z.infer<typeof listMyRequestsRequestSchema>;
export type MyRequest = z.infer<typeof myRequestSchema>;
export type ListMyRequestsData = z.infer<typeof listMyRequestsDataSchema>;
