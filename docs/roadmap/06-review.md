# I06: moderation, publication and corrections

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: planned · Dependency: I05.

**Goal:** An independent authorized reviewer can publish a revision while travelers retain the previous version during review.

## Planned files

Create `src/features/moderation/presentation/queue-screen.tsx`, `revision-review-screen.tsx`, `src/features/moderation/domain/review-decision.ts`, `src/features/contributions/presentation/report-screen.tsx`, `src/app/moderation/index.tsx`, `supabase/functions/moderation-v1/index.ts`, `tests/api/moderation.test.mjs` and `.maestro/submission-review.yaml`.

Extend revision/claim/report state contracts, atomic publication functions and audit migrations. Wire rejection feedback and revision cloning into the I04 editor.

## Tasks

- [ ] Implement separate claims/revisions/reports queues with current-versus-submitted comparisons, duplicate candidates and source/fare dates. Distinguish owner-facing feedback from private reviewer notes; rejection requires actionable feedback.
- [ ] Require current trusted roles, live sessions and server-verified MFA for each decision. Deny self-approval, stale versions, unauthorized relisting and arbitrary role assignment. Bootstrap the initial administrator through a restricted operator procedure with no public role-grant UI.
- [ ] Implement atomic pointer/workflow/audit updates and claim approval/revocation under the declared lock order. Freeze submitted content. Exercise publish/revoke/deletion races with independent connections; a failed transaction must retain the previous publication.
- [ ] Implement withdraw/relist behavior, public route tombstones, reject→revise from the current base, and an explicitly reviewed new submission. No offline decision queue; lost acknowledgment reconciles with one authorized receipt.
- [ ] Add authenticated community reports, priority triage and resolved/dismissed outcomes. Resolving a report never directly alters public facts. Surface owner feedback and state changes through the established screens.

## Definition of Done

Two synthetic users demonstrate claim → draft → submit → independent review → publish, plus rejection/revision and urgent correction reporting. A reviewer cannot publish their own submission or access admin-only privacy cases. Travelers observe either the complete old or complete new publication, never a partial revision.

Run `npm run test:api`, `npx supabase test db`, common checks and `maestro test .maestro/submission-review.yaml`. Require B01–B03, B05–B08, C05 and full N07 review behavior. Test UI with native readers, scaling and error focus; private notes must never appear in public responses or contributor feedback.

Record the publication transaction and audit evidence alongside the source revision. The operator must appoint an independent reviewer before real content is submitted by the sole developer. Synthetic role fixtures prove behavior but do not supply that person or their authority.
