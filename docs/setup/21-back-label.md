# 21 — The way back names the open tab

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes the second item [note 19](19-walks-after-fixes.md) saw on the way: a saved copy opened from Saved had a header link named “Explore, back”, though it returned to Saved.

## 1. Cause

The header names its back link after the title of the page beneath it. Beneath every page opened over the tabs is the tab group itself, and `src/app/_layout.tsx` gave that group the fixed title “Explore”. So whichever tab was open, the link said Explore. My places opened from Profile had the same wrong name, “Explore, back”. Pressing the link was never wrong: it went back to the tab the user came from.

## 2. Change

- `src/shared/ui/tab-bar.ts`: new `tabTitles` (each tab’s title by its route name) and `openTabTitle(name)`, which falls back to Explore for an unknown or missing name.
- `src/app/_layout.tsx`: the tab group’s title is now worked out from its open tab with `getFocusedRouteNameFromRoute`, which Expo Router 58 exports from `expo-router/react-navigation`. No package was added.
- `src/app/(tabs)/_layout.tsx`: the three tabs take their titles from `tabTitles`, so tab labels and back links share one list.

A page opened by its address still has Explore beneath it, as set up in [note 15](15-back-after-reload.md), and its link still says “Explore, back”.

## 3. Tests

The test renderer draws no header but keeps each stacked page’s header title. New tests in `tests/navigation.test.tsx` read the title of the page beneath:

- a saved copy opened from Saved: “Saved”;
- My places opened from Profile: “Profile”;
- a saved copy opened by its address: “Explore”.

The first two failed before the change with “Explore”; the third passed. `src/shared/ui/tab-bar.test.ts` checks `openTabTitle`, including its fallback.

## 4. Verification

| Check                                                       | Result                                                                                                                                                                                                            |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test -- --runInBand`                                   | 149 tests in 24 suites passed.                                                                                                                                                                                    |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed.                                                                                                                                                                                                           |
| Browser pane, 390 px light                                  | Saved a demo route, opened it from Saved: “Saved, back”, which returned to `/saved`. Profile, Open My places: “Profile, back”, which returned to `/profile`. `/contributions` loaded by address: “Explore, back”. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The saved test copy was removed.

## 5. Still open

- The link’s `href` is `/` for every tab, so opening it in a new browser tab lands on Explore. Pressing it is correct.
- Not checked on a phone, where the native header draws the back title.
- The stray anchor queries from note 15 are unchanged. Fixed in [note 22](22-stray-queries.md).

## 6. How to rerun

In PowerShell run `npm.cmd test`.
