# I05: private uploads and listing photographs

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: planned · Dependency: I04.

**Goal:** Add an optional photo without leaking its original metadata or losing the text submission when upload fails.

## Planned files

Create `src/features/contributions/presentation/photo-step.tsx`, `src/features/contributions/data/media-staging.ts`, `src/features/contributions/domain/upload-state.ts`, `supabase/functions/media-worker/index.ts`, `tests/api/media.test.mjs` and `.maestro/photo-lifecycle.yaml`.

Extend the existing Edge upload/signing operations, private Storage policies and media reservation/job tables through new migrations. Put shared MIME/size/shape validation under `supabase/functions/_shared/contracts/`.

## Tasks

- [ ] Implement selected-image picking, rights confirmation, alt text/order and a bounded preview. Apply the [native temporary-media policy](../security/media-hardening.md); no camera/video/microphone permission. Never delete the user's library original.
- [ ] Reserve full source/derivative allowance before issuing a path-bound upload ticket. Enforce actor/global quotas, retry deadlines and live reservation limits through all paths. Do not allow arbitrary paths, overwrites or direct client Storage operations.
- [ ] Implement leased image processing with size/dimension/frame limits, verified content/hash, metadata stripping and sanitized output. Bound processing attempts and resource use; unsupported/hostile input fails without publishing a derivative.
- [ ] Implement upload progress, cancellation, restart reselection and matching-content resume. Keep identifiers/offsets encrypted. Ready status requires server confirmation; optional photo failure leaves text/directions usable and can be removed before submission.
- [ ] Implement signed derivative reads and reservation cleanup. Verify actual hosted token/TUS lifetime and the proposed reservation horizon; injected application clocks cannot establish provider expiry. Remove expired/orphaned bytes only when no live capability remains.

## Definition of Done

Synthetic JPEG/PNG/WebP submissions either yield a validated sanitized derivative or a clear bounded failure. Originals/private assets cannot be read by unrelated users; public readers receive only currently authorized derivatives. Native cancel/background/crash/restart leaves no prohibited persistent plaintext or orphaned staging keys.

Run `npm run test:api`, `npx supabase test db`, common checks and `maestro test .maestro/photo-lifecycle.yaml`. Require B09/B10, S03, relevant N04/N06 and C03/C04 evidence. Exercise malformed, oversized, animated, duplicate, interrupted and late-finalized uploads.

Measure the actual local processor and expiry behavior. Hosted CPU/memory and capability-lifetime evidence is deferred under D35; local success cannot prove it. If local processing cannot enforce bounds, keep photo enablement blocked while continuing text-only work. Do not mark a mocked decoder or simulated expiry as a completed release gate.
