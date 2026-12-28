# 38 — Release builds without the probe route

Recorded on December 22, 2026 under D42: no commit or push. The user asked to “remove the readiness route from release builds”. [Note 37](37-native-probe-screen.md) had left the `readiness` address in release bundles, showing the not-found page, while I00 accepts no “probe route” in a distributable configuration.

## 1. How it works

Expo Router lists routes with `require.context`, which sees only files in Metro’s file map. Expo sets `NODE_ENV` to `production` before it reads `metro.config.js` for `expo export` and for `export:embed --dev false`, the step a release build runs. In that mode `metro.config.js` now adds `src/app/readiness.tsx` to `resolver.blockList`, so the route and everything it loads never enter the bundle. Development servers and debug builds keep it.

`src/app/readiness.tsx` keeps its `__DEV__` check, for a non-development bundle asked of a dev server.

`tests/metro-config.test.ts` (2 tests) checks both modes: the route is blocked by absolute and relative path in production only, nothing else is blocked, and Expo’s own entries stay.

## 2. Checks

Typecheck, lint, the format check and Jest (401 tests in 35 suites) passed. The first typecheck failed on a `string` given for `NODE_ENV`, which Expo types as a union; the test now names the two modes.

| Bundle                             | Modules | “readiness” in the bundle    |
| ---------------------------------- | ------- | ---------------------------- |
| `npx expo export`, production      | 1,348   | none                         |
| `npx expo export --dev`            | 1,507   | the route, screen and probes |
| Release APK `index.android.bundle` | 1,348   | none                         |

The production count is one below note 37’s 1,349: the route itself. Both exports were deleted.

The release build, `gradlew assembleRelease -PreactNativeArchitectures=x86_64`, took 2m 54s because native code was cached. The APK is 38 MB, SHA-256 `8f4f9129…849de33c`.

## 3. Emulator

The release build was installed over the previous one. `adb shell am start -a android.intent.action.VIEW -d "sakaylakad-dev://readiness"` opened the not-found page, “That screen isn’t available.” **Explore places** returned to Explore, and My places listed no drafts. No `ReactNativeJS` or `AndroidRuntime` errors.

On December 23 the debug APK loaded from Metro (1,505 modules) still opened the probe screen; all 10 probes passed twice, and **Remove probe data** left only the app’s two files. One `uiautomator` timeout on the slow emulator was the screen reader, not the app.

## 4. Not covered

- A bundle made with `NODE_ENV` set some other way, outside Expo’s commands, would not get the block. The `__DEV__` check still keeps the probes out of any non-development bundle.
