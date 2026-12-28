# 07 — List your place drafts

Built on November 27, 2026 under D42: local files only, no commit or push by the agent. This is L2 of the [local screens plan](../roadmap/02-local-screens.md). The work ran in a Linux cloud container on a copy of the project and was then saved into the project folder. Windows: [type, lint, format, Jest](11-windows-recheck.md) and [browser walk](12-windows-browser-walks.md) passed.

## 1. Audit and reuse

Read the [contribution flows](../frontend/contribution-flows.md), [I04](../roadmap/04-contributions.md) and the [local data rules](../architecture/local-data.md) first. Shared instead of copied (D41):

- `src/platform/local-database.ts` opens a SQLite file once. Saved routes and drafts both use it.
- `Chip`, `IconButton` and `Card` joined `primitives.tsx`. `src/shared/ui/form.tsx` adds `Field`, `Choice`, `Checkbox` and `ConfirmButton`.
- The place page body became `place-details.tsx`, so the preview shows the real traveler components.
- `use-local-read.ts` moved from the Saved feature to `src/shared/ui/`. **Delete the old copy by hand:** `src/features/saved/presentation/use-local-read.ts`. Nothing imports it, and the agent’s folder access cannot delete files.

## 2. What changed

- **Draft.** `listing-draft.ts` stores exactly what was typed, so a mistyped fare survives a restart. `compile-listing.ts` turns a draft into the traveler format and lists what is missing. A blank amount or time means unknown. `0` means free.
- **Storage.** `draft-store.ts` keeps up to 50 drafts of 256 KiB each in `sakay-lakad-demo-drafts.db`. A save only updates, so a late save cannot bring back a discarded draft. Drafts are not encrypted or tied to an account yet.
- **Editor** at `/contributions/[draftId]`. Six steps: place, photos, directions, route legs, prices and offers, preview. Photos shows the category illustration until uploads exist. Every change saves at once. Next never blocks. A missing field shows after its step is left. A mistyped value shows immediately.
- **Preview.** Lists what is missing, each item linking to its field. A complete draft shows the Place and Getting there pages labeled unpublished. Submit for review is disabled.
- **My places** at `/contributions`, opened from Explore and Profile: start, continue or discard a draft. Drafts never appear in Explore.
- **Type check.** `npm run typecheck` now refreshes Expo’s route types first, because a stale `.expo/types/router.d.ts` rejected the new routes.

No package was added.

## 3. Problems and fixes

- A wiring test passed with the input disconnected, because the test library found `onChangeText` on the wrapper. `Field` now takes `onChange`.
- The form controls and the loading and error states were written before their tests. Each was then broken on purpose to prove a test fails.
- The browser walk first counted text on hidden screens. It now counts visible elements only.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| `npx jest --runInBand` | 120 tests in 20 suites passed. 28 are editor journeys through the real router and SQLite. |
| Deliberate breaks | 144 single-line breaks in the new code. A test caught every one. |
| `npx expo start --web --localhost --port 8081` | Headless Chromium wrote a full listing, mistyped a fare, followed a problem link, previewed, reloaded, reopened and discarded the draft. Repeated at 320, 390 and 1280 px and in dark mode. No console errors and no horizontal overflow. |

The Android bundle export succeeded to a scratch folder. No native build ran. Keyboard avoidance, screen-reader focus and large text on a device remain open under [stage 04](04-android-emulator.md).

## 5. How to see it

Run `npm.cmd run preview`, then choose **List your place → Start a new listing**. Screenshots: [route legs](assets/listing-legs.png), [preview](assets/listing-preview.png), [My places](assets/my-places.png). Browser drafts live in that browser profile.
