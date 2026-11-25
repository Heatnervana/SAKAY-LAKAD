# 03 — Verify the first app screens

Browser and Expo checks ran on November 17, 2026. The final source and component checks were rerun on November 24 from the project root.

| Command or check | Observed result |
| --- | --- |
| `npm.cmd run typecheck` | Passed with strict TypeScript. |
| `npm.cmd run lint` | Passed with Expo's ESLint configuration. |
| `npm.cmd run format:check` | Passed. |
| `npm.cmd test -- --watch=false` | 6 passed across 2 suites. Covers search, category selection and reset, destination navigation, invalid destination recovery, and guest Profile and Saved navigation. |
| `npm.cmd exec -- expo install --check` | Passed after approved network retry. The first sandboxed request returned EACCES. |
| `npm.cmd exec --yes -- expo-doctor` | 20 of 20 passed. |
| `npm.cmd run bundle:android` | Android Hermes bundle and assets exported under `dist/android` before the last tab layout polish. The first sandboxed run was denied access to the compiler. The approved retry succeeded. |
| Android emulator and iOS | Native builds and launches are pending. The bundle check did not produce an APK. |

The native component test initially queried tabs with the browser's `tab` role. The Android test renderer exposes those navigation controls as buttons. Updated the test to use the native role and accessible labels. All six tests passed on retry.

## Browser preview

Ran `npm.cmd run preview -- --port 8081` with `BROWSER=none` in the local PowerShell session, then opened `http://localhost:8081` in a browser. Expo continued with fallback DevTools after a sandbox restriction on its cache directory. Fonts loaded and the search, reset, destination, Saved, and Profile flows worked. A clipped tab label was corrected by giving the bar room to scale. Rechecked at 390px with named tabs and at 320px and 1280px with no horizontal overflow.

Screenshots from that browser run are available for [Explore](assets/explore-preview.png), [dark appearance](assets/explore-dark.png), and [destination details](assets/place-preview.png).

## Remaining work

The npm audit of the installed tree reported 22 moderate findings through Expo and Jest tooling, with no high or critical findings. The suggested forced changes would downgrade the supported toolchain. Recheck advisories before distribution. No deployment or purchases occurred.

Follow the [pending emulator steps](04-android-emulator.md) for the first native run. Native accessibility, storage, and MapLibre validation remain open. The next app feature is the sample directions journey and offline saving.
