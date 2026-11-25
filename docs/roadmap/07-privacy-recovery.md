# I07: rights, retention and disaster recovery

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: planned · Dependency: I06.

**Goal:** Fulfill verified privacy requests and recover service without reviving erased records or duplicating queued writes.

## Planned files

Create `src/features/account/presentation/privacy-screen.tsx`, `src/features/moderation/presentation/privacy-queue-screen.tsx`, `supabase/functions/privacy-worker/index.ts`, `supabase/functions/retention-worker/index.ts`, `scripts/ops/backup.mjs`, `scripts/ops/restore.mjs`, `tests/api/privacy.test.mjs`, `tests/recovery/restore.test.mjs` and `.maestro/privacy-request.yaml`.

Append the [007 privacy-controls design](../database/migrations-seeds.md) as the next actual migration number. Extend private case/consent/hold schemas, maintenance controls and command timestamp-floor enforcement.

## Tasks

- [ ] Implement account-holder and external/nonaccount intake, safe status display and separate admin-only review. Require fresh sign-in/MFA where specified, independent approval and bounded verification. Intake cannot directly export or delete.
- [ ] Implement leased resumable export/correction/deletion/withdrawal workflows. Freeze account writes before revocation, protect independently lawful public facts and confirm every object/Auth effect. Exports exclude unrelated subjects/secrets; read URLs and files expire at the specified times.
- [ ] Implement notices, consent evidence, scoped holds and bounded retention jobs from the [schedule](../security/retention.md). Record failures as outstanding work. Test each cutoff and interruption without copying erased payloads into logs.
- [ ] Implement an external maintenance gate, independent erasure-intent ledger and paired database/sanitized-media backup manifests. Restrict keys and restore access. Rehearse restoration with erased subjects, pending jobs, missing media, restored sessions and lost idempotency receipts.
- [ ] Enforce the nonrestored timestamp floor at Edge/direct RPC; old queued commands pause for reconciliation while preserving drafts. Add counters/heartbeats and run the synthetic incident exercise with a recorded containment/notification decision.

## Definition of Done

Local/synthetic rights flows pass S04/S05, B02/B08 and N08, including moderator denial and actual failed-job recovery. A disposable restore passes S06: completed/pending erasures are reconciled before traffic, sessions are revoked, media is consistent and pre-restore retries cannot repeat lost effects.

Run `npm run test:api`, `npx supabase test db`, `node --test tests/recovery/restore.test.mjs`, common checks and `maestro test .maestro/privacy-request.yaml`. Use isolated synthetic targets; these scripts must refuse an unapproved production identity.

Measure local recovery duration and document all remaining hosted checks separately. Provider backup expiry, capability invalidation, stable endpoint recovery and the eight-hour/24-hour objectives need the hosted I08 drill; local success does not establish them. No production personal-data collection begins until operator/legal/processor gates are resolved.
