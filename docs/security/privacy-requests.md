# Rights requests and fulfillment

Proposal D31 extends [Phase 4 commands](../backend/write-contracts.md). Support access, export/portability, correction, deletion, objection, consent withdrawal and restriction; privacy complaints also have a monitored contact channel. NPC describes these [data-subject rights](https://privacy.gov.ph/data-subject-rights/).

## Intake and identity

Profile → Privacy submits a bounded request; people without access/accounts use the published privacy contact. Acknowledge within 3 business days and aim to resolve within 30 calendar days of sufficient verification: internal service targets, not asserted statutory deadlines. Explain delays, exceptions and NPC complaint options; do not require government-ID uploads by default.

Request receipt grants no authority to export or delete. Match the subject through fresh sign-in/email control and proportionate checks; representatives require verified authority. Never expose whether someone else's email has an account. A compromised-account claimant needs a reviewed alternative, not automatic delivery to a replacement address.

## State and contract refinement

`privacy_requests` adds version, details≤2,000 characters, verifiedAt/session reference, reviewed scope/decision, lease token/expiry, attempts, delivery expiry and bounded effect receipts. States: pending, needs_verification, verified, approved, processing, completed, denied, canceled. A case with unfinished effects remains processing. Subject FKs may become null after deletion.

All RPCs retain Phase 4 validation/quotas; commands also require idempotency and version checks:

| Operation | Authority and result |
| --- | --- |
| `request_privacy_v1` | S; add objection/consent_withdrawal/restriction kinds; returns pending. |
| `confirm_privacy_request_v1` | S, requestId/expectedVersion, fresh session; binds verified intent, never client-supplied verifiedAt. |
| `record_external_privacy_request_v1` | A; bounded kind/details/contact reference → pending case for verified-contact follow-up; no automatic verification. |
| `cancel_privacy_request_v1` | S/A, requestId/expectedVersion; cancel before processing, audited. |
| `list_privacy_requests_v1` / `get_privacy_request_v1` | A; bounded cursor/limit≤50 or requestId; admin-only case review. Own safe status remains in list_my_requests. |
| `review_privacy_request_v1` | A, requestId/expectedVersion, approved/denied, bounded scope/reason; audited, no self-review. |
| `authorize_privacy_download_v1` | S with fresh session; own completed export only; Edge signs stored path for 5 minutes. |

Service-only `claim_privacy_jobs_v1(limit≤10)` leases approved cases; `finish_privacy_job_v1(requestId,leaseToken,effectReceipts)` validates completion. Recheck state/holds and persist idempotent effects; no client grants or arbitrary-user-ID execution. Profile shows safe status; MFA admins get a separate privacy queue. After processing starts, operators assess whether remaining effects can stop.

## Fulfillment

Exports contain the verified subject's eligible records in JSON plus readable field explanations; redact other people's data and secrets. Deliver through authenticated download, not an emailed attachment/public bucket. Erase the export after 24 hours.

Deletion first freezes account writes and revokes sessions, then handles memberships, private records, media and Auth in a resumable sequence. Preserve independently lawful public destination facts with minimal attribution. Plan last-admin succession without indefinitely refusing the person's rights.

A narrowly granted privacy-maintenance operation may redact personal fields/history despite ordinary revision immutability: publish a sanitized current revision, redact eligible historical data and record only minimal audit facts. Remove photo references before object deletion; preserve nonpersonal relational keys where necessary. Ordinary contributors/moderators cannot invoke this exception.

Withdraw routes that cannot remain complete after redaction. Send completion through the verified contact before purging that transient delivery reference.

Track live-system effects, backup expiry and any scoped holds separately. Store a minimized independent erasure ledger for restore suppression. Confirm completion only after required effects; explain residual lawful retention and downloaded public-copy limits. Test interruption/replay and restore before release.
