# 22 — No stray query after going back

Done on December 21, 2026 under D42: local files only, no commit or push. It removes the leftover query described in [note 15](15-back-after-reload.md) and seen again in [note 19](19-walks-after-fixes.md): after a page opened by its address, the back link and the address held a copy of that page’s parameters, such as `/?routeId=…` or `/contributions?draftId=…`.

## 1. Cause

A page opened by its address gets its stack’s anchor built beneath it: Explore for the root stack, My places for the contributions stack. Expo Router 58 copies the page’s parameters onto every route it builds that way (`getStateFromPath` in its `fork` folder). The test router showed three copies after opening `/contributions/draft-x`: on the tab group, on the `contributions` route itself, and on My places. Going back then put the copy in the address, and the header’s back link pointed there. Expo Router has no setting for this.

## 2. Change

- New `src/shared/ui/use-no-params.ts`: `useNoParams()` clears its own route’s parameters with React Navigation’s `replaceParams` when it was handed any. It reaches only that route, so the page on top keeps its own.
- `src/app/(tabs)/_layout.tsx`: the tab group calls it. Explore, Saved and Profile take no parameters.
- `src/app/contributions/_layout.tsx`: the `contributions` route calls it. The editor keeps `draftId` on its own route.
- `src/features/contributions/presentation/my-places-screen.tsx`: My places calls it.

No package was added and nothing in `node_modules` changed.

## 3. Tests

Two existing tests now also compare the full address, query included:

- `tests/navigation.test.tsx`, opening `/places/demo-falls` and going back: `/`.
- `tests/contributions.test.tsx`, opening a draft link and going back twice: `/contributions`, then `/`.

Before the change they received `/?placeId=demo-falls` and `/contributions?draftId=draft-none`. After the first two hook calls, the draft case still failed because of the copy on the `contributions` route, which the third call removed.

## 4. Verification

| Check                                                       | Result                                                                                                                                                                                                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test -- --runInBand`                                   | 149 tests in 24 suites passed, including every editor test that reads `draftId`.                                                                                                                                                                  |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed.                                                                                                                                                                                                                                           |
| Browser pane, 390 px light                                  | `/routes/demo-falls-commute` by address: “Explore, back” pointed to `/` and led to `/`. A draft named Demo Bakery, reloaded: the name came back, “My places, back” pointed to `/contributions` and led there, and its “Explore, back” led to `/`. |

The console errors listed were dev-socket retries from earlier page loads. The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded.

## 5. Still open

- Not tried on a phone. Native has no address bar, so only the state changes there.
- Step markers losing “complete” after a reload, from note 19, is unchanged. Fixed in [note 23](23-step-ticks.md).

## 6. How to rerun

In PowerShell run `npm.cmd test`.
