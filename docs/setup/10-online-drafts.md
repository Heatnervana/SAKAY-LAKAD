# 10 — Online drafts: open, save, discard and submit

Built on November 27, 2026 under D42, D45 and D46 in the agent’s Linux cloud workspace, then saved into the project folder. Nothing was committed, deployed or paid for. It has not run on the Windows PC, and the app does not call it.

## 1. What exists

- **Migration 007** adds five member operations to the `api` schema.
- **Read.** `get_draft_v1` returns a revision’s review state, `editVersion` and whole listing.
- **Open.** `open_draft_v1` starts a place’s one open revision from its published listing or a rejected revision.
- **Save.** `save_draft_v1` replaces the whole listing or changes nothing.
- **Discard.** `discard_draft_v1` deletes a draft and the routes only it used.
- **Submit.** `submit_revision_v1` freezes a complete draft for review.
- **Tests.** `supabase/tests/database/08_drafts.test.sql` and `tests/api/contributions.test.mjs`.

## 2. Rules a caller meets

- A draft may be incomplete. A save still sends every field, with null for unknown.
- Save, discard and submit quote the `editVersion` last read. An older one answers `CONFLICT`.
- Any manager of the place may edit its draft; anyone else gets `NOT_FOUND`.
- A refused save names the field, such as `content.routes.0.legs.1.fare.maxCentavos`.
- A body over 512 KiB answers `TOO_LARGE`.
- A submission lists every gap at once: the place’s name, category, kind, municipality, location and source; a route with named, located ends, a source and a leg; each leg’s landmarks and effort; a drive’s fuel, toll and parking entries; ready photos with confirmed rights.
- A member may submit 20 revisions a day.

## 3. Differences from the plans

Proposal D52, pending review:

- Public contact details are refused as `unavailable` until the privacy phase.
- A fee needs a label and an offer a title, even in a draft.
- `open_draft_v1` needs `sourceRevisionId` and `expectedPublishedRevisionId` sent, null or not. A rejected source that started from an older publication answers `CONFLICT` with `outdated`.
- A route keeps its direction and variant for good. One removed from a published listing cannot return under its ID, and one never published goes with its last draft.
- Submission needs a role at the place or the sender’s own pending claim, else `CONFLICT` with `claim_required`. Its answer names a route by ID and a photo by upload.
- Discarding needs no confirmed email.
- Routes read back to the place first, then by commute.
- Check and fare times may run five minutes fast.
- `get_draft_v1` also returns `publishedRevisionId`.

## 4. Problems and fixes

- The first 431 deliberate breaks left 16 uncaught. Tests now cover 14; the other two change nothing a caller can see.
- Reading back cannot show two fields stored and read crosswise, so six tests look at the columns.
- Receipt names of the account commands were unpinned. `07_accounts.test.sql` now checks them.

## 5. Verification

| Check | Result |
| --- | --- |
| `npm run db:test` | 8 files, 966 tests passed on a fresh rebuild. |
| Deliberate breaks | 558 of migration 007 and 159 dropped constraints. A test caught each. |
| `npm run db:lint` | No errors or warnings. |
| `npm run test:api` | 20 checks passed with real Auth sessions. Each of 14 breaks was caught. |

## 6. Limits and next steps

- Two members acting at once is untested, because each test runs in one session.
- The size limit is tested at 350 KiB and 530 KiB, not at the exact byte.
- The app’s simpler on-device draft needs an adapter, which comes with the backend connection.
- Next come review and publishing.
