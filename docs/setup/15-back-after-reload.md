# 15 — A way back after a reload

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes the third item that [stage 12](12-windows-browser-walks.md) saw on the way: after a reload, or when opened by its address, My places or a draft had no back control in its header.

## 1. Cause

A stack seeded from an address held only the page at that address. With nothing beneath it, the header had nothing to go back to. Place, route and saved-copy pages opened by address had the same gap.

## 2. Change

- `src/app/_layout.tsx`: `export const unstable_settings = { anchor: '(tabs)' }`. Expo Router 58 now puts Explore beneath any page opened by its address, so its header shows “Explore, back”. (`anchor` replaces the deprecated `initialRouteName`.)
- New `src/app/contributions/_layout.tsx`: My places and the editor get their own stack, anchored on `index`. A reloaded draft goes back to My places, then Explore. The titles moved here from the root layout, which now hides its header for `contributions`.
- New `src/shared/ui/header-options.ts`: `useHeaderOptions()` holds the header colours and font both stacks use, moved out of the root layout.

The anchor receives the deep-linked page’s parameters, so going back can leave a harmless query, such as `/contributions?draftId=…`. Explore and My places read no parameters. This version of Expo Router has no setting to turn it off.

## 3. Tests

Three tests open a page by its address and go back. `tests/contributions.test.tsx` covers a draft (back to `/contributions`, then `/`) and My places (back to `/`). `tests/navigation.test.tsx` covers `/places/demo-falls`. All three failed before the change: `canGoBack()` was false. They compare the path, not the query. The test renderer does not draw the native header, so the arrow itself was checked in the browser.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm test` | 131 tests in 22 suites passed. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| Browser pane, 390 px light | `/contributions` by address shows “Explore, back”. A reloaded draft shows “My places, back”: it led to My places, whose arrow led to Explore at `/`. The in-app route Explore, My places, draft, back, back also ended at `/`. No console error from this server. |

**Problem met.** The arrow first seemed dead, even with both anchors switched off. Its press waits for `requestAnimationFrame`, which a hidden pane never runs, and this session had no window to show the pane in. The browser’s own Back worked. The page then got a timer in place of `requestAnimationFrame`, a change to that tab only, and every arrow worked.

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded. `git status` matched the state before the browser check.

## 5. Still open

- Not tried on a phone, where the native header draws the arrow.
- The leftover query described in section 2. Fixed in [note 22](22-stray-queries.md).
- The other observations in stage 12 section 5 are unchanged.

## 6. How to rerun

In PowerShell run `npm.cmd test`. In the browser, reload a draft and press the header arrow twice; keep the pane in view, or presses do nothing.
