# Backups and restoration

Future deployment reference. [D35 project mode](../project-mode.md) defers paid services and hosted release checks; these are not prerequisites for the current local project.

Proposal D33. Target recovery point: at most 24 hours of acknowledged server changes lost. Target restoration: within eight hours after incident declaration. These are unmeasured objectives, not SLAs; a missed backup immediately invalidates the recovery-point claim.

## Recovery sets

Supabase Pro provides seven days of daily database backups. These exclude Storage object bytes and custom-role passwords. [Backup scope](https://supabase.com/docs/guides/platform/backups).

Propose additional encrypted recovery sets in a private S3 bucket, separate from Supabase. An isolated scheduled worker exports consistent database data, roles/grants, Auth and application schemas using a rehearsed supported procedure; default CLI exclusions must be inspected. Pair this with sanitized derivatives, object IDs/checksums and a manifest recording snapshot time, schema and backend versions.

Use immutable media paths and a bounded backup lease preventing ordinary cleanup of referenced derivatives while copying. Privacy deletion takes priority: record omitted/deleted objects through the erasure ledger. Reject incomplete manifests. Raw uploads, temporary exports and incomplete uploads are excluded; users may need to reselect photos after recovery.

Run the job every 12 hours with overlap protection, making the daily recovery target tolerant of one delay. Alert when the latest verified consistent set exceeds 18 hours; at 24 hours record an objective breach. Include backup CPU, transfer and storage in billing checks.

Keep operator recovery sets seven days, including pre-migration copies. Use unique keys, restricted roles and separate encryption-key custody. Verify expiry daily; abort incomplete transfers. S3 lifecycle deletion is asynchronous, and versioning can retain noncurrent objects. [Expiry behavior](https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html). Use nonversioned recovery objects and explicit deletion verification rather than assuming a lifecycle rule proves removal.

The [Phase 6 maximum recoverable window](../security/retention.md) remains 30 days pending provider verification. No untracked laptops, CI artifacts or support exports may extend it.

## Erasure and restore

Keep authorized erasure intents and completion receipts in a separate restricted ledger bucket, outside restored database snapshots. App deletion credentials may append records but cannot remove them. Retain minimal ledger identifiers for the longest recoverable window plus seven days after the last effect; expiry requires confirmed backup disposal. If ledger writing fails, pause destructive processing.

1. Enable the external maintenance gate; stop writes, workers, signers and new login. Isolate the restore target before loading data; verify direct RPC/Storage bypasses are denied.
2. Select a checksum-verified database/media pair. Restore into an isolated target using the rehearsed procedure; retain the current damaged state only under a documented retention/incident hold.
3. Replay pending and completed erasure intents before serving anything; reconcile missing/orphaned Storage objects and historical references. Clear restored sessions, rotate affected credentials and invalidate/wait out signed capabilities before reopening.
4. Set a nonrestored write timestamp floor. Pause older outbox requests with a conflict requiring reconciliation, preserving drafts; lost idempotency receipts must not silently repeat pre-restore effects.
5. Verify roles, RLS, publication pointers, quotas, cleanup and AC04–AC07 recovery cases. Record lost-change interval, duration and unresolved data. Reopen only after operator/security review.

Prove stable client endpoint recovery or record replacement-binary delay against the eight-hour target. Unrevoked upload capabilities may outlast that target; demonstrate revocation or record the required hold. Run a full synthetic drill before launch, quarterly and after backup/schema/auth changes. Until successful, neither recovery target is established.
