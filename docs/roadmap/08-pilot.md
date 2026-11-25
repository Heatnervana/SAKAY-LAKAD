# I08: verified pilot and release

Proposal D34 · Status: deferred by user constraint D35 · Dependencies: future deployment request, I07 and [operator/provider gates](handoff.md). This slice is outside the current local project goal.

**Goal:** Release the exact tested native artifacts with verified destination content, working recovery and reachable support.

## Planned files

Create `.github/workflows/release.yml`, `scripts/release/check-manifest.mjs`, `scripts/ops/health-check.mjs` and `docs/releases/pilot-evidence.md`. Update `app.config.ts`, `eas.json`, privacy/support content and the operator's controlled content-import tooling.

Keep release evidence concise, with linked restricted artifacts. Never commit private claim evidence, credentials or customer exports into the repository.

## Tasks

- [ ] Confirm operator/account ownership, municipality, independent content reviewer, privacy contact, devices and funded service choices. Resolve the provisional OTA exception. Prepare exact configurations, quotes and notices before any needed purchase or external release authorization.
- [ ] Configure isolated hosted staging/production, production SMTP, signing, quotas, spend controls and operational alerts under [Phase 8](../08-deployment.md). Deploy compatible migrations/backend first. Verify every denied direct-RPC/Storage path and hosted upload/processor limit with synthetic data.
- [ ] Run a complete hosted paired backup/restore drill, including erasure ledger, sessions, signed capabilities, lost receipts and endpoint continuity. Measure recovery objectives and verify actual backup/log disposal; unresolved failures block release.
- [ ] Select 10–20 pilot destinations and obtain independent verification of origins, legs, current fare bases, dates, contacts and photo rights. Publish through the normal moderation workflow. Never convert DEMO fixtures into apparently verified publications.
- [ ] Build release candidates and collect all [Phase 7 evidence](../07-testing.md): physical Android/iOS, screen readers, largest text, P01–P07, S01–S06 and normal journeys without fault hooks. Tie results to artifact hashes, source/runtime and schema; changes invalidate affected evidence.
- [ ] Complete store declarations/review access, required closed testing and the pilot observation gate. Release during staffed hours only after explicit operator approval. Exercise halt/forward-fix procedures and review feedback, queues, cost and backup receipts.

## Definition of Done

AC01–AC08 each link to fresh passing evidence on the exact distributable artifacts. No open high-risk failure, unknown provider capability or missing native test is labeled passed. Real user notices/contact paths, verified content, independent moderation, monitoring, backup disposal and absence coverage are operational.

Run all defined CI gates, native journeys and operational drills. Check `scripts/release/check-manifest.mjs` rejects missing/blocked evidence, artifact mismatch, incorrect environment, demo content and test hooks. Confirm store acceptance separately from uploading a build.

Final evidence records installed version, store availability, operator approval and limitations. If store review, funding, devices or legal facts remain unavailable, report the precise pending gate and retain the tested candidate; do not replace it with a claimed launch. Wider coverage, booking, payments, chat, tracking and cross-device saves remain outside this pilot.
