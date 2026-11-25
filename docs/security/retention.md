# Proposed retention and disposal schedule

Proposal D31: durations below are product-policy proposals, not statutory periods or verified provider settings. The DPO must approve necessity and publish the schedule. NPC Circular 2023-06 requires documented retention/disposal and distinguishes security-log needs. [Sections 9, 28–30](https://privacy.gov.ph/wp-content/uploads/2024/03/NPC-Circular-Repeal-16-01-Signed.pdf).

## Default periods

| Record | Retention trigger and action |
| --- | --- |
| Active accounts/profile | Service lifetime; accepted deletion starts the rights workflow. After 24 months without authenticated activity, give 30 days' notice before removal. Unconfirmed sign-ups expire after 7 days. |
| Public saved routes/local drafts | Until user removal/logout rules; never silently evict directions or unsent private drafts. Keep server expiry distinct from device-only drafts. |
| Server drafts | 180 days since edit; notify at day 150, then discard eligible abandoned drafts. Never delete a current publication. |
| Pending submissions/claims | Review monthly; after 90 days unresolved, notify and close after 7 more days unless a documented active review continues. |
| Claims/reports/reviewer notes | 180 days after decision/closure; remove evidence/free text. Keep an active membership's minimal approval record while authority lasts. Open safety reports receive prompt triage. |
| Consent evidence | While the associated consent-based processing continues, then 180 days after withdrawal/end; minimize proof, subject to valid earlier erasure or scoped hold. |
| Quarantine/rejected/reserved uploads | Delete at capability expiry plus the next daily cleanup; do not release reservation before confirmed object/TUS cleanup. |
| Ready original photos | Delete 7 days after successful sanitation, never before the upload capability horizon. Retain sanitized derivatives instead. |
| Derivatives | While currently published or referenced by an open draft/submission; after 30 days without either, remove eligible historical photo references and delete objects. |
| Privacy exports | Delete within 24 hours of generation; signed downloads expire after 5 minutes. |
| Privacy cases | Minimize contact/evidence at resolution; keep necessary case/outcome up to 180 days, then delete unless a documented hold applies. |
| Routine logs / security logs | 14 days / 90 days; separately restricted, no raw request payloads. |
| Audit events | 365 days; minimize/anonymize attribution earlier after approved deletion where lawful. |
| Dedup / quota buckets | 30 days / 8 days after window end; retain buckets tied to a live reservation until release. |

Earlier valid erasure/withdrawal may override routine retention. A scoped legal/investigation hold records reason, authority, protected fields, owner and review/expiry date; review at least every 30 days. Restrict held data rather than retaining everything indefinitely. Track failed cleanup as outstanding work.

## Backups and restoration

Proposed maximum recoverable backup window: 30 days, including operator-managed copies. Confirm each processor's actual logs, replicas, snapshots and deletion behavior in Phase 8; revise the notice before collection if this cannot be met. Database backups do not include Storage object bytes, so both need separate handling. [Supabase backup scope](https://supabase.com/docs/guides/platform/backups).

Maintain a restricted erasure ledger independently of restorable application backups. Write authorized intent before destructive effects and append receipts afterward. On restore, reconcile pending cases and suppress completed deletions/redactions before serving traffic; revoke restored sessions and reconcile Storage. Keep minimal ledger identifiers through the longest recoverable backup window plus 7 days after the last effect; they remain protected personal data when linkable.

Disclose delayed backup expiry separately from live-system completion. Never promise immediate erasure of third-party public downloads. Daily bounded cleanup and periodic restore drills must produce receipts without copying deleted content into logs.
