# Identity, review and operational tables

Proposed under [D28](../decisions.md). These tables use `private`; UUID identifiers and UTC timestamps follow the [content model](content-model.md).

## Tables

| Table | Key and fields |
| --- | --- |
| `profiles` | PK/FK `user_id → auth.users`; display name, locale, created/updated timestamps. No public-profile endpoint; email remains in Auth. |
| `user_roles` | PK `(user_id,role)`; trusted moderator/admin assignment, grantor, granted/revoked timestamps. Never authorize using editable profile/JWT metadata. |
| `place_intakes` | PK/FK `place_id`; creator user, access-active flag, creation timestamp. Provisional access for a never-published new place only. |
| `place_members` | PK `(place_id,user_id)`; owner/tourism_desk kind, grantor, granted/revoked timestamps. Desk authority is management permission, not private ownership. |
| `management_claims` | PK `id`; place, claimant, requested membership kind, bounded evidence text, pending/approved/rejected/withdrawn status, owner-facing feedback, submitted/reviewed timestamps. No identity-document uploads. |
| `revision_workflows` | PK/FK `revision_id`; place, author, `base_revision_id?`, positive `edit_version`, draft/submitted/rejected/published/superseded status, owner-facing feedback, submitted/reviewed timestamps and reviewer. |
| `reports` | PK `id`; place, route?, observed revision?, reporter, closure/fare/access/other kind, description, open/resolved/dismissed status, created/resolved timestamps. Reports do not edit public content. |
| `moderation_notes` | PK `id`; actor, text, timestamp; exactly one FK target: revision, claim or report. Never return these notes to contributors. |
| `media_assets` | PK `id`; place, uploader, original/derivative paths, rights confirmation, hash/type/size/dimensions, reserved/quarantined/ready/rejected/expired state, reserved bytes/expiry, ticket count/issued/deadline, lease token/expiry, attempts/error, original_deleted_at. Reserve quota before signing. |
| `request_dedup` | PK `(actor_id,operation,idempotency_key)`; payload hash, result reference, created/expiry timestamps. Reuse with different payloads fails. |
| `rate_buckets` | PK `(subject_hash,action,window_start)`; request count and reserved bytes. Update atomically; avoid raw IP storage. |
| `audit_events` | PK `id`; actor?, action, resource type/ID, prior/new status, correlation ID and timestamp. Append-only except dedicated retention maintenance. No tokens or raw submitted payloads. |
| `privacy_requests` | PK `id`; subject user?, kind/status/version, verification/scope, timestamps, delivery reference/expiry, worker lease/effects; [Phase 6 contract](../security/privacy-requests.md). |
| `privacy_consents` | PK `id`; user?, resource?, purpose, notice version, grant/withdrawal, timestamp; controlled purpose-bound writes. Record anonymous location choice locally. |

## References and deletion

User references target Auth identities; attribution FKs (author/reviewer/grantor/reporter/uploader/note-actor/claimant) permit anonymization with SET NULL. Privacy-request subjects may be anonymized. Reports' optional route/revision references use same-place composite FKs; media has unique `(place_id,id)`. Workflow base/revision FKs enforce the same-place rule.

Reject ordinary hard deletion of published content; use withdrawal/tombstones. Clean abandoned children before parents. Never cascade user deletion into published facts. Remove eligible private records and anonymize attribution before Auth deletion. [Phase 6](../security/retention.md) defines retention and narrowly authorized privacy redaction. Delete media through Storage APIs after reference checks, not SQL alone.

## Review and concurrency

Claim approval grants membership, consumes provisional intake access and records an audit event atomically. Revocation disables any intake fallback. Rejection grants nothing. Initial publication requires verified management authority; provisional access alone is insufficient.

Require positive `edit_version`; draft mutation compares/increments it under a row lock. A partial unique index on `place_id` where status is draft/submitted permits one open revision. Pending content is frozen. Reject publishing by its author, any current place manager or an involved claimant, even if that actor also has moderator privileges. Reject self-approval of management claims. Only an MFA-confirmed admin assigns roles; MFA-confirmed moderators/admins review content/claims.

The [access matrix](access-policies.md) separates RLS from privileged checks. Derive actor identity from the verified caller. Resource quotas/idempotency commit with business writes; [Phase 4](../backend/transactions.md) keeps attempt counters outside the business subtransaction so expected denials still count.
