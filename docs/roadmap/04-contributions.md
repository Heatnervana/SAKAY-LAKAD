# I04: resumable contribution drafts

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: in progress · Dependency: I03. The database part of drafts was built on 2026-11-27; see [setup note 10](../setup/10-online-drafts.md).

**Goal:** Edit a listing over several sessions and submit exactly the version previewed, even after a lost acknowledgment.

## Planned files

Add `src/features/contributions/presentation/editor-screen.tsx`, `preview-screen.tsx`, `conflict-screen.tsx`, `src/features/contributions/domain/outbox.ts`, `outbox.test.ts`, `src/features/contributions/data/private-draft-store.ts`, `src/app/contributions/[revisionId].tsx`, `tests/api/contributions.test.mjs` and `.maestro/contribution-recovery.yaml`.

Extend member RPCs, shared validation and append migrations for draft/save/submit/discard operations. Keep presentation logic separate from the server transition rules.

## Tasks

- [ ] Implement the [six-step editor](../frontend/contribution-flows.md), initially with optional photos unavailable until I05. Include place information, documented origins/variants, ordered legs, explicit price units, own-vehicle expenses and informational offers. Reuse traveler preview and summary calculations.
- [ ] Persist private drafts/outbox under account/environment SQLCipher keys. Local autosave reports success only after commit and never automatically queues a server write. Preserve valid records on migration/storage failure; cancellation and account switching cannot expose another user's work.
- [ ] Implement explicit Save online and Submit intents. Freeze content/key/issuedAt, save before submit, and construct submission with the committed save version. Duplicate taps and commit-before-response timeout must yield one effect. Auth, quota and conflict outcomes remain visibly distinct. The RPCs and the outbox’s pure rules are done; the command contracts, its sender, storage and the screens remain.
- [ ] Implement bounded retry/backoff, cancellation before dispatch, reconciliation of uncertain outcomes and side-by-side conflict resolution. Rejection revision cloning will connect in I06; never edit submitted/published revisions in place. Preserve drafts when the post-restore timestamp floor rejects old requests. The outbox’s pure rules cover retry, cancel and uncertain outcomes; conflict resolution, the sender and the screens remain.
- [ ] Add accessible move-up/down controls, inline validation/error focus, keyboard handling and clear local/queued/online/submitted labels. Test partial drafts and valid maxima without silently truncating required route details.

## Definition of Done

A synthetic contributor resumes a private draft after process death, previews complete directions and submits once after a dropped response. Another account cannot read the draft. Expected-version conflict preserves local input; automatic retries cannot overwrite a newer revision or bypass review.

Run `npm test -- --runInBand src/features/contributions/domain/outbox.test.ts`, `npm run test:api`, `npx supabase test db`, common checks and `maestro test .maestro/contribution-recovery.yaml`. Require D07/D08, C03/C04, B02/B05/B06/B07, N06/N07 contribution behavior and S02 native encryption evidence.

Review queued content while disconnected and complete the wizard with VoiceOver/TalkBack. Photo-independent submission must work. Publication remains unavailable until independent moderation in I06; a submission receipt must never display as a published listing.
