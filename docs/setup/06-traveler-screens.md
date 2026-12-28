# 06 — Traveler screens on sample data

Built on November 27, 2026 under D42: local files only, no commit or push by the agent. See the [local screens plan](../roadmap/02-local-screens.md). The work ran in a Linux cloud container on a copy of the project and was then saved into the project folder. Windows: [type, lint, format, Jest](11-windows-recheck.md) and [browser walk](12-windows-browser-walks.md) passed.

## 1. Audit

Listed the project folder read-only. `.git` shows one commit, “Initial commit for Sakay Lakad”, on `main`. No project file is newer than that commit and every file size matched the working copy.

Baseline with Node 22.23.5 and npm 10.9.9: `npm ci`, type, lint and format checks passed, and Jest passed 12 tests in 4 suites.

## 2. What changed

- **Sample content.** Seven fictional places, one per category, with hours, itemized prices and informational offers, and nine fictional routes. The set includes a walk-only trip from a second origin, an undocumented boat fare, an unknown wait, a tough walk, free and unknown entrance fees, and a place with no directions.
- **One source for entrance fees.** A route takes its destination name and entrance fee from its place.
- **Explore.** Chips for every category. Compact cards name the route origin, variant and traveler basis, then transport, time and effort. An incomplete estimate says so.
- **Place.** Hours or “Hours unknown”, a trip summary for one named route with a mode bar and text legend, a price list, amber offers, and a fixed Getting there action.
- **Getting there.** The same summary component, with plain wording for a free or unknown entrance fee.
- **Tab bar.** Labels were cut off under the icons. The bar height now comes from the scaled label line.

New source files: `representative-route.ts`, `route-card.ts` and `tab-bar.ts`, each with a colocated test. New tests: `directions.test.tsx`, `tests/demo-data.test.ts` and `tests/contracts/route-snapshot.test.ts`. The snapshot contract and the SQLite store did not change. No package was added.

## 3. Problems and fixes

- The tab label box measured 13 units for a 20-unit line. The old formula left out the tab’s own padding and icon box. After the fix the label measures 20 units.
- The first Cove expectation left out the known 15-minute wait. Recomputed by hand: 50 + 15 + 20 + 3 = 88 minutes.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| `npx jest --runInBand` | 41 tests in 10 suites passed. Each new behavior test failed first. The contract and card tests were checked by breaking the code they cover. |
| `npx expo start --web --localhost --port 8081` | Headless Chromium at 390 px: filtered by category, opened Demo Ridge, switched to Own vehicle, saved, reloaded, opened the saved copy with networking disabled, removed it, and opened the place without directions. No page errors while online. |
| Layout | No horizontal overflow at 320, 390 and 1280 px. Light and dark screenshots reviewed. |

The Android bundle export succeeded to a scratch folder. `expo-doctor` passed 18 of 20 checks; its two online checks and `expo install --check` could not reach Expo’s servers from the container. No native build ran. Android, screen readers and large text on a device remain open under [stage 04](04-android-emulator.md).

## 5. How to see it

Run `npm.cmd run preview` and open the printed localhost address. Screenshots: [Explore](assets/explore-cards.png), [place](assets/place-details.png). Try a category chip, open **Demo Cove Resort** for an incomplete fare, and open **Demo Heritage House** for missing details. The Demo Falls save journey in the [README](../../README.md) is unchanged.
