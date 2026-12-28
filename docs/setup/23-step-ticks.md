# 23 — Step ticks kept after a reload

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes the last item [note 19](19-walks-after-fixes.md) saw on the way: after a reload, a filled-in draft showed no “complete” tick on any step.

## 1. Cause

In `src/features/contributions/presentation/editor-screen.tsx` a step is complete when it has been left once and nothing on it is missing. Which steps had been left was kept only in the screen’s memory and started empty each time the editor opened. The same list also holds back “required” messages on a blank step until it is left, so a new draft is not a wall of errors.

## 2. Change

Saving the list was not chosen: it would change the draft format that the on-device store and the online drafts (`supabase/`, D45/D46) share. Instead:

- `src/features/contributions/domain/compile-listing.ts`: new `finishedSteps(draft)`. It returns the fillable steps (Place, Directions, Route legs, Prices and offers) that have something entered and no problem. Choosing own vehicle counts as entering something; an empty optional Prices step does not.
- `editor-screen.tsx`: the editor starts its list of left steps from `finishedSteps` of the stored draft.

So a reopened draft ticks every finished step. A started but unfinished step shows nothing, and its “required” messages wait until it is left again, as on a new draft. A mistyped value is still shown at once. A step that was left with a problem is not marked “needs attention” again until it is left once more.

## 3. Tests

- `compile-listing.test.ts`: `finishedSteps` for a blank, a complete, a half-filled and an own-vehicle-only draft, and for a full Place step alone.
- `tests/contributions.test.tsx`: a listing is filled in, its area cleared, and the app restarted. Directions, Route legs and Prices and offers show “complete”; Place shows no state and no “Area is required.” until it is left.

Both failed before the change.

## 4. Verification

| Check                                                       | Result                                                                                                                                                                                                     |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test -- --runInBand`                                   | 151 tests in 24 suites passed.                                                                                                                                                                             |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed.                                                                                                                                                                                                    |
| Browser pane, 390 px light                                  | New draft with Place filled in and a starting point, then Route legs opened: Place and Directions complete. After a reload: the same two complete, Route legs plain, no “required” message, name restored. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded.

## 5. Still open

- Not tried on a phone.
- If saving the list of left steps is wanted later, it needs a draft format change in both stores.

## 6. How to rerun

In PowerShell run `npm.cmd test`.

## 7. Later correction: empty optional steps

Found in [note 25](25-section-hints.md): leaving the empty Prices and offers step ticked it, but after a reload it had no tick. The editor now ticks a step only when it has been left and is in `finishedSteps`, which already requires something entered. An optional step left empty stays plain before and after a reload. `finishedSteps` takes the problems the editor has already compiled, so the draft is not checked twice.

A new test in `tests/contributions.test.tsx` leaves Prices empty (no tick), then adds a ₱0 price (tick). It failed before the change. Checks: 155 tests in 24 suites passed; typecheck, lint and format passed. Browser pane: empty Prices left plain; with a price, complete before and after a reload. The test draft was discarded.
