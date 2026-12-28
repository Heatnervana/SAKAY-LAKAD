# 26 — Browser walks after notes 20 to 25

Run on December 21, 2026 under D42: no commit or push. It repeats the [note 19](19-walks-after-fixes.md) walks with notes [20](20-field-descriptions.md) to [25](25-section-hints.md) and [note 23 §7](23-step-ticks.md) in place. No source file changed. Edited: this note and the [setup log](../setup-log.md).

## 1. What ran

Same PC, Node 24.18.0, Expo CLI 58.1.21, preview in the desktop app’s browser pane from a temporary `.claude/launch.json`.

1. Git status (88 lines) and SHA-1 of 223 files recorded. No saved copies or drafts existed.
2. 155 tests in 24 suites, typecheck, lint and format check passed. `curl -D -` on `/`, a route and `/contributions` returned both isolation headers.
3. Stage 06 journey at 390 px light, with the offline step.
4. Stage 06 layout matrix: 14 screens at 320, 390 and 1280 px, light and dark.
5. Stage 07 journey at 390 px dark, then 320, 390 and 1280 px light.
6. Drafts, saved copy and measuring keys removed, server stopped, viewport reset, launch folder deleted. Status and all 223 hashes matched the start.

## 2. Results

| Check            | Result                                                                                                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage 06 journey | Passed. Viewpoints left only Demo Ridge. Own vehicle showed ₱20 and 70 min. Saved, reloaded (“Open Saved”), opened offline, removed.                                                                                                     |
| Layout matrix    | 84 of 84 without horizontal overflow. Lowest text contrast 4.93 light, 7.47 dark, as in note 19.                                                                                                                                         |
| Stage 07 journey | Passed four times. `3o` raised “Use digits only” at once. Preview listed that one problem, Submit disabled. Its link focused the fare in view. `30` gave ₱30, 43 min, Ride 76%, Walk 24%. Reload restored the draft; Discard removed it. |
| Note 20          | The mistyped fare was `aria-invalid` and described by its error; once fixed, by its help.                                                                                                                                                |
| Note 21          | The saved copy’s header link read “Saved, back”.                                                                                                                                                                                         |
| Note 22          | Back links had no query: `/places/demo-ridge` from a route, `/contributions` from a draft.                                                                                                                                               |
| Note 23          | After a reload, Place, Directions and Route legs kept their ticks.                                                                                                                                                                       |
| Note 23 §7       | Empty Prices stayed plain in all four runs. With a ₱50 price it was complete before and after a reload.                                                                                                                                  |
| Note 24          | Category chips were described by their help, then by “Choose a category.”                                                                                                                                                                |
| Note 25          | With no legs, Add a ride and Add a walk were described by “Add at least one leg.”                                                                                                                                                        |
| Console          | No app errors. Dev-plugin socket errors, also while the server was up, and one refused connection while it was stopped.                                                                                                                  |

## 3. Seen on the way

Nothing new needs fixing. A hidden stacked screen keeps its own “Explore, back” link; only “My places, back” shows.

## 4. Method problems

- **Contrast script.** The first dark pass gave 1.02 on header titles again: the script walked up ancestors, but the header background is a sibling. Sampling `document.elementsFromPoint` at the text fixed it. Both 390 px passes were rerun.
- **Hidden pane.** Header back links needed a timer stand-in for `requestAnimationFrame`, set again after each reload.
- **Status check.** The first comparison added `-uall`, unlike the baseline. Without it, status matched.

## 5. How to repeat

Run `npm.cmd run preview` and follow section 4 of notes 06 and 07. Offline step: after saving, open `/saved`, stop the preview, open the copy, then restart it. Legs: a jeep with 10 min wait, 25 min ride and fare `3o`, then a 350 m, 8 min walk.
