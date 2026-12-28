# I03: accounts and management authority

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: in progress · Dependency: I02. The database part of profiles, new places and claims was built on 2026-11-27; see [setup note 09](../setup/09-accounts-claims.md).

**Goal:** Sign in securely and request management without granting authority merely because a claim exists.

## Planned files

Create `src/features/account/presentation/auth-screen.tsx`, `profile-screen.tsx`, `src/features/account/domain/session-lifecycle.ts`, `src/app/auth/callback.tsx`, `src/features/contributions/presentation/claim-screen.tsx`, `supabase/functions/member-v1/index.ts`, `tests/api/accounts.test.mjs` and `.maestro/account-lifecycle.yaml`.

Extend `src/platform/secure-session.ts`, shared command contracts and database policy tests. Add new migrations under `supabase/migrations/` for enabled account/intake RPCs; never rewrite already applied files.

## Tasks

- [ ] Implement confirmation, sign-in, recovery and validated environment-specific callbacks. Restore the intended claim/report destination after authentication without retaining another account's private navigation. Guest discovery and local saves remain available. Local confirmation and sign-in are checked over HTTP; the screens and callbacks remain.
- [ ] Extend the secure-session adapter with bounded records, atomic commit markers, serialized refresh and reinstall cleanup. Test expiration, interrupted writes and locked-device failures; never fall back to plaintext.
- [ ] Implement profile updates, new-place intake and existing-place claims using authenticated actor identity, idempotency, quotas and expected versions. Display claim status separately from publication. Existing-place claims give no editing rights until reviewed. Direct RPC is done; the screens and the Edge function remain.
- [ ] Enforce live server-session and trusted-role checks in every enabled Edge/RPC path. Include account-deletion write freeze hooks for I07; forged user metadata must never assign authority. Every member RPC checks the live session; the deletion freeze remains.
- [ ] Implement logout/account switching: cancel private work, warn about unsent drafts, clear private stores/session keys and retain public saves. Explain the unrevoked-server-session limitation of offline logout. Use synthetic confirmed accounts throughout this slice.

## Definition of Done

Authentication works on both native platforms; wrong-environment links and invalid/revoked sessions fail. Unrelated users cannot read private profiles/claims or mutate another intake. Pending claims cannot edit existing listings. Account switching leaks no draft, query cache or navigation state.

Run `npm run test:api`, `npx supabase test db`, common checks and `maestro test .maestro/account-lifecycle.yaml`. Require B01/B02/B05/B06/B08 account-scope assertions, C05, N08 session behavior and S02 native storage/backup checks. Test real Auth-issued tokens in addition to SQL role simulation.

This slice does not complete rights fulfillment, moderation or public onboarding. Keep contributor testing synthetic until I07/I08 gates pass. SMTP, sender ownership and provider-region approval are prerequisites before inviting real contributors; successful local email capture does not establish production delivery.
