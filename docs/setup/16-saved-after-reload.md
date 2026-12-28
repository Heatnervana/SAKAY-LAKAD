# 16 — Saved directions stay saved after a reload

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes an item that [stage 12](12-windows-browser-walks.md) saw: after a reload, a route page offered “Save offline” again although a copy was already saved.

## 1. Cause

`src/features/routes/presentation/route-screen.tsx` kept “saved” only in memory, set when the button was pressed. The page never asked the device whether a copy existed, so a reload, or opening the route later, started from “not saved”.

## 2. Change

- The route page now reads its saved copy with `readSavedRoute` through the existing `useLocalRead` hook. That hook reads again each time the page comes into view.
- A readable copy shows the saved message and “Open Saved” in place of “Save offline”.
- A missing, unreadable or damaged copy counts as none, so the page offers saving, which replaces it.
- While the read is in progress, “Save offline” is disabled, so a press cannot race the read.
- What a visit did (saved, full, error) is forgotten when the page leaves view. The read then decides on return, so removing the copy in Saved brings “Save offline” back.

No store, schema or string changed.

## 3. Tests

A new test in `tests/navigation.test.tsx` opens `/routes/demo-falls-commute` and saves it. It then unmounts and opens the route again, as after a reload, and expects “Open Saved” and the saved message, with no “Save offline”. Last, it removes the copy in Saved, reopens the route, and expects “Save offline” back. It cleans up the saved row whatever happens.

Before the change the test failed: “Open Saved” could not be found after reopening.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm test` | 132 tests in 22 suites passed. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| Browser pane, 390 px light | Unsaved route: “Save offline”. Saved, then reloaded: “Directions saved in this browser preview.” and “Open Saved”. The other Demo Falls variant, not saved: “Save offline”. Removed in Saved, then reloaded: “Save offline” and no message. No console error from this server. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test copy was removed. `git status` matched the state before the browser check.

## 5. Still open

- Not tried on a phone.
- The route page treats a damaged copy as unsaved; Saved still lists it for removal, as before.
- The other observations in stage 12 section 5 are unchanged.

## 6. How to rerun

In PowerShell run `npm.cmd test`. In the browser, save a route, reload it, and look for “Open Saved”.
