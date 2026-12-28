# 19 — Browser walks after the fixes

Run on December 21, 2026 under D42: no commit or push. It repeats the [stage 12](12-windows-browser-walks.md) walks with the fixes of notes [13](13-web-control-state.md) to [18](18-icon-contrast.md) in place. No source file changed. Edited: this note and the [setup log](../setup-log.md).

## 1. What ran

Same PC, Node 24.18.0, Expo CLI 58.1.21. The preview ran in the desktop app’s browser pane from a temporary `.claude/launch.json`.

1. Git status and SHA-1 of 215 files recorded. No saved copies or drafts existed.
2. Stage 06 journey at 390 px light, with the offline step.
3. Stage 06 layout matrix: 14 screens at 320, 390 and 1280 px, light and dark, 84 combinations.
4. Stage 07 journey at 390 px dark, then 390, 320 and 1280 px light.
5. Fixes rechecked. Saved copies and drafts removed, server stopped, launch file and folder deleted. Status and all 215 hashes matched the start.

## 2. Results

| Check            | Result                                                                                                                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage 06 journey | Passed. Viewpoints left only Demo Ridge. Own vehicle showed ₱20 and 70 min. Offline, the saved copy opened and was removed.                                                                           |
| Layout matrix    | 84 of 84 without horizontal overflow. Lowest text contrast 4.93 light, 7.47 dark.                                                                                                                     |
| Stage 07 journey | Passed four times. `3o` raised “Use digits only” at once. Preview listed that one problem, Submit disabled. `30` gave ₱30, 43 min, Ride 76%, Walk 24%. Reload restored the draft; Discard removed it. |
| Fix 13           | Chips report `aria-pressed`. The checkbox switches `aria-checked`.                                                                                                                                    |
| Fix 14           | The problem link opened Route legs with the fare field focused and in view.                                                                                                                           |
| Fix 15           | `/contributions` loaded directly shows “Explore, back”. A reloaded draft shows “My places, back”, which works.                                                                                        |
| Fix 16           | After saving and reloading, the route showed “Open Saved”.                                                                                                                                            |
| Fix 17           | `curl -D -` on `/`, a route and `/contributions` returned both headers. `crossOriginIsolated` was true on `/`.                                                                                        |
| Fix 18           | Route legs measured 4.10 light, from disabled move arrows, which are exempt.                                                                                                                          |
| Console          | 31 errors, all while the server was stopped: socket retries and one refused connection.                                                                                                               |

## 3. Seen on the way

- **Errors and help on the web.** `Field` passes error or help text as `accessibilityHint`, which React Native Web drops. The input has no description, `aria-invalid` or `aria-describedby`, so a screen reader hears the label only. Android reads hints. Fixed in [note 20](20-field-descriptions.md).
- **Back label on a saved copy.** Opened from Saved, the header link is named “Explore, back”, yet it returns to Saved. Fixed in [note 21](21-back-label.md).
- **Stray queries.** Back links carry anchor parameters, `/?routeId=…` and `/contributions?draftId=…`. Known from note 15. Fixed in [note 22](22-stray-queries.md).
- **Step markers after a reload.** “complete” follows visited steps, which a reload forgets. Fixed in [note 23](23-step-ticks.md).

## 4. Method problems

- **Hidden screens.** The first dark pass gave 1.02: the script read a hidden stacked screen’s background. It now samples what is painted at the text and skips covered text. Dark passes and 390 px light were rerun; light matched.
- **Theme switch.** The pane returned to dark during the first stage 07 run, so that run counts as dark.
- **Hidden pane.** Header back links need `requestAnimationFrame`, so a timer stand-in was installed.

## 5. How to repeat

Run `npm.cmd run preview` and follow section 4 of notes 06 and 07. Offline step: after saving, open `/saved`, press Ctrl+C, open the copy, then restart the preview.
