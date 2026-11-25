# Write contracts

Every client command carries `idempotencyKey` (UUID) and `issuedAt` (UTC); resource inputs are UUIDs. Caller identity comes from authentication. Responses include resource IDs, committed state/version and replay metadata. See [transaction rules](transactions.md).

After disaster restoration, enforce the [nonrestored timestamp floor](../deployment/recovery.md) for commands across Edge and direct RPC. Older requests return a reconciliation conflict; retain drafts and prevent automatic replay when receipts may have been lost.

## Contributor and account commands

| RPC | Additional input → result |
| --- | --- |
| `create_place_v1` | claimKind, evidence → placeId, revisionId, claimId, editVersion=1; atomically creates provisional access and an incomplete draft. |
| `open_draft_v1` | placeId, sourceRevisionId, expectedPublishedRevisionId? → new draft/version; source must belong to that place and match the current base. |
| `save_draft_v1` | revisionId, expectedEditVersion, content → incremented editVersion; replace the entire bounded draft content atomically. |
| `submit_revision_v1` | revisionId, expectedEditVersion → submitted; ownership claim may await review, but publication cannot. |
| `discard_draft_v1` | revisionId, expectedEditVersion → discarded receipt; delete only draft children/workflow/revision, retaining referenced assets and stable published identities. |
| `create_claim_v1` | placeId, requestedKind, evidence → pending claimId; existing-place claims grant no provisional access. |
| `withdraw_claim_v1` | claimId, expectedStatus=pending → withdrawn; claimant only. |
| `create_report_v1` | placeId, routeId?, observedRevisionId?, kind, description → open reportId; signed-in visitors allowed. |
| `update_profile_v1` | expectedUpdatedAt?, displayName, locale → profile/updatedAt; null creates a missing own profile, otherwise CAS; preserve timestamp precision. |
| `request_privacy_v1` | kind access/export/correction/deletion/objection/consent_withdrawal/restriction, details? → requestId/pending, 202; [verified rights workflow](../security/privacy-requests.md), never automatic deletion. |
| `reserve_upload_v1` | placeId, declaredBytes, MIME, SHA-256, rightsConfirmed → assetId/reserved, signing eligibility. |

C authorization governs existing-place drafts/assets; verified new contributors may create an intake. Only the requester can change their profile/claim or submit a privacy request. Allow reports without management authority. Photo upload/finalization uses [additional Edge operations](uploads.md).

Full replacement makes leg reordering atomic. Route IDs persist between revisions; new child IDs may be client-generated UUIDs, but collisions or IDs belonging to another place/revision fail. Never update children by ID alone. Cloning creates new price/offer/photo row IDs; existing route/asset IDs remain stable. Omission removes a draft child, never its published predecessor. Outdated clone bases require explicit merge/review.

## Moderator/admin commands

| RPC | Input beyond common fields → result |
| --- | --- |
| `review_claim_v1` | claimId, expectedStatus=pending, approve/reject, ownerFeedback, reviewerNote? → decision; approval grants membership and consumes intake. |
| `review_revision_v1` | revisionId, expectedStatus=submitted, expectedPlaceStatus, expectedPublishedRevisionId?, publish/reject, relist=false, ownerFeedback, reviewerNote? → decision/pointer; withdrawn places require explicit relist. |
| `resolve_report_v1` | reportId, expectedStatus=open, resolved/dismissed, reviewerNote? → status; no public content mutation. |
| `withdraw_place_v1` | placeId, expectedPublishedRevisionId, reason → withdrawn and route tombstones. |
| `revoke_member_v1` | placeId, userId, expectedGrantedAt, reason → revoked membership/intake fallback. |
| `set_role_v1` | userId, role, expectedGrantedAt?, grant/revoke, reason → trusted role assignment; admin only, audited, no public UI. |

Require current M/MFA, independent review and same-place references; role assignment additionally requires admin. Deny self-approval and self-role changes; prevent removal of the last active admin. Rejecting a claim/revision requires owner-facing feedback; reviewer notes stay private. Submitted/rejected/published content is ordinarily immutable; Phase 6 specifies privileged privacy redaction. Urgent reports enter priority triage; only reviewed publication/withdrawal changes public availability.

Worker-only operations are documented separately and have no anon/authenticated EXECUTE grant. No command accepts author, reviewer, role/status override or a caller-selected publication pointer outside its declared transition inputs.
