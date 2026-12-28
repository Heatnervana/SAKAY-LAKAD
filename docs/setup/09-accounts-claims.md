# 09 — Accounts, new places and management claims

Built on November 27, 2026 under D42, D45 and D46 in the agent’s Linux cloud workspace, then saved into the project folder. Nothing was committed, deployed or paid for. It has not run on the Windows PC, and the app does not call it.

## 1. What exists

- **Migration 006** adds seven member operations to the `api` schema, in the same envelope as the public reads.
- **Profile.** `get_my_profile_v1` and `update_profile_v1`. A change quotes the `updatedAt` it last read.
- **New place.** `create_place_v1` makes an unpublished place, its first draft, the creator’s provisional access and a pending claim in one transaction.
- **Claims.** `create_claim_v1` and `withdraw_claim_v1`. A claim on a listed place grants nothing until it is reviewed.
- **Lists.** `list_my_places_v1` and `list_my_requests_v1`, newest first, paged by cursor.
- **Tests.** `supabase/tests/database/07_accounts.test.sql`, and Node checks in `tests/api/` that sign up, confirm through the local mail catcher and sign in.

## 2. Rules a caller meets

- A visitor gets HTTP 401. A signed-out session gets `UNAUTHENTICATED` even before its token expires.
- Every command carries `idempotencyKey` and `issuedAt`. For 30 days the same key and body return the first answer, marked `replayed`; another body answers `KEY_REUSE`.
- A member may send 60 commands a minute and 500 a day, counting refusals and replays, and 120 private reads a minute.
- A member may create 5 places and 10 claims a day and keep 50 drafts.
- Creating a place or a claim needs a confirmed email.

## 3. Command

`npm run test:api` runs the Node checks against the running local stack and refuses any other host. It leaves throwaway `demo.invalid` accounts, which `npm run db:reset` clears.

## 4. Differences from the plans

Proposal D50, pending review:

- A full quota answers `RATE_LIMITED` with `fieldErrors.quota` set to `places_per_day`, `claims_per_day` or `stored_drafts`. Only the daily ones carry `retryAfterSeconds`.
- An unconfirmed email answers `FORBIDDEN` with `fieldErrors.email` set to `unconfirmed`.
- A member holds one pending claim per place and cannot claim a role they already hold. Both answer `CONFLICT`.
- A new place’s own claim does not count toward the ten a day.
- `list_my_requests_v1` accepts only the kind `claim` until reports and privacy requests exist.

## 5. Problems and fixes

- The first run of deliberate breaks left 8 of 246 uncaught. Four added tests cover them: the full draft store, another member’s profile version, a spent budget, and a creator’s place that has another member.
- Test cleanup read fixture numbers out of random IDs. It matches explicit IDs now.
- Accounts left by the HTTP checks broke the database tests, which count only their own fixtures now.

## 6. Verification

| Check | Result |
| --- | --- |
| `npm run db:test` | 7 files, 543 tests passed on a fresh rebuild. |
| Deliberate breaks | 246 of migration 006 and 159 dropped constraints. A test caught each. |
| `npm run db:lint` | No errors or warnings. |
| `npm run test:api` | 10 checks passed with real Auth sessions. Each of seven breaks was caught. |

## 7. Limits and next steps

- Two members acting at once is untested, because each test runs in one session.
- All private reads queue on one counter row, like public reads. Tune in Phase 8.
- Locally an unconfirmed account cannot sign in, so only database tests reached that `FORBIDDEN` answer.
- A visitor gets the gateway’s 401 instead of an envelope. Edge functions will map it.
- Next come online drafts, then review and publishing.
