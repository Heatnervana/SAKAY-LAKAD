# 12 — Browser walks repeated on the Windows PC

Run on December 9, 2026 under D42: no commit or push. It repeats the browser walks of stages [06](06-traveler-screens.md) and [07](07-listing-drafts.md), which [stage 11](11-windows-recheck.md) left open. No source file changed. Edited: this note, the [setup log](../setup-log.md) and one sentence each in notes 06, 07 and 11.

## 1. Starting point

- Windows 10 Pro, Node 24.18.0, Expo 58.0.26, Expo CLI 58.1.21, react-native-web 0.21.4.
- Browser: the Claude desktop app’s built-in pane (Chrome 156), driven by clicks and typing. Scripts changed no app data.

## 2. Commands

1. A temporary `.claude/launch.json` let the pane run `npm run preview -- --port 8081` with `BROWSER=none`, `EXPO_NO_TELEMETRY=1` and `EXPO_OFFLINE=1`.
2. Stage 06 journey at 390 px, then 14 screens at 320, 390 and 1280 px, light and dark.
3. Stage 07 journey at 390, 320 and 1280 px light and 390 px dark.
4. Server stopped and launch file removed. Both returned twice: to read headers with `curl -D -`, then to rerun stage 06’s 390 px light screens, which a review found incomplete. No draft or saved copy was left.

Each run left `git status` and every project file’s SHA-1 unchanged. Ignored files written: `.expo/types/router.d.ts`, `expo-env.d.ts`, npm logs.

## 3. Results

| Check | Result |
| --- | --- |
| Stage 06 journey | Passed. Viewpoints left only Demo Ridge. Own vehicle showed ₱20 and 70 min. Saved, reloaded, opened the copy with the server killed, removed it, opened Demo Heritage House (no directions). |
| Stage 06 layout | 84 combinations measured. No horizontal overflow. Lowest text contrast 4.93 light, 7.47 dark. Screenshots reviewed. |
| Stage 07 journey | Passed four times. Mistyped fare `3o` raised “Use digits only” immediately. Preview listed that one problem, Submit disabled. Its link opened Route legs. `30` gave ₱30, 43 min, Ride 76%, Walk 24%. Reload restored the draft. Discard removed it. No horizontal overflow. |
| Console | No error seen with the server up. |

## 4. Problems and notes

- **Offline step.** The pane’s tools have no offline switch. The server process was killed, the saved copy opened from the loaded page, and the server restarted. The console logged 47 connection errors meanwhile.
- **Screenshots.** The pane cropped frames after stage 07’s 1280 px pass. Its dark pass was reviewed by scrolling and in smaller frames.

## 5. Seen on the way

- **State on the web.** A selected chip has no `aria-pressed` or `aria-selected`; a ticked checkbox no `aria-checked`. react-native-web ignores `accessibilityState`. Disabled buttons carry `aria-disabled`. [Fixed](13-web-control-state.md).
- **Problem links.** Note 07 says each item links to its field. It opened the step and leg; the field stayed below the fold. [Fixed](14-problem-link-focus.md).
- **Back control.** Missing after a reload or direct load of `/contributions` or a draft. [Fixed](15-back-after-reload.md).
- **Save offline** showed again after a reload although a copy existed. [Fixed](16-saved-after-reload.md).
- **Isolation headers.** Expo answers `/` without reaching the `metro.config.js` header middleware, so a page loaded at `/` is not cross-origin isolated. Deeper addresses are. Saving worked in both. [Fixed](17-isolation-on-root.md).
- **Icon contrast.** `controlBorder` passes 3:1 on active controls. [Checked](18-icon-contrast.md).

## 6. Still open

- Native launch, screen readers and large text on a device: [stage 04](04-android-emulator.md).
- The saved copy with browser networking disabled. Other browsers.
- Backend, `expo-doctor`, `expo install --check`: [stage 11](11-windows-recheck.md).

## 7. How to rerun

In PowerShell run `npm.cmd run preview` and open the printed localhost address. Follow section 4 of notes 06 and 07. Offline step: after the reload open `/saved`, press Ctrl+C, open the copy, then restart the preview.
