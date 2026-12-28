# 40 — Second Expo SDK 58 patch update

Run on December 23 and 28, 2026 under D42: no commit or push. [Note 39](39-online-focus-state.md) found six packages behind Expo’s expected versions; the user chose “Update Expo patches”. The steps follow [note 32](32-expo-patch-update.md).

## 1. Update

The emulator was stopped, and `package.json`, the lockfile and `android\local.properties` were copied to the scratch folder.

```powershell
npx expo install --fix
```

| Package              | Before  | After   |
| -------------------- | ------- | ------- |
| `expo`               | 58.1.4  | 58.1.5  |
| `expo-linking`       | 58.0.17 | 58.0.18 |
| `expo-router`        | 58.1.1  | 58.1.2  |
| `expo-splash-screen` | 58.0.15 | 58.0.16 |
| `expo-sqlite`        | 58.0.19 | 58.0.20 |
| `jest-expo`          | 58.0.17 | 58.0.18 |

The lockfile also moved `expo-modules-core` 58.2.4, `expo-modules-autolinking` 58.1.1, `@expo/cli` 58.1.27, `@expo/config-plugins` 58.0.15, `@expo/prebuild-config` 58.0.22, `@expo/metro-config` 58.0.29 and `babel-preset-expo` 58.0.32.

What changed upstream: `expo-router` fixes header options on hidden routes, production navigation to a route whose name starts with the base URL, a sitemap crash in native release builds and `renderRouter`; `expo-linking` stops double-encoding web query values; `expo-sqlite` changes iOS-only `sqlite-vec` packaging; `expo` and `expo-splash-screen` only update dependencies. `expo`, `expo-router` and `jest-expo` ship no changelog; the first two were read on GitHub.

## 2. Problems and fixes

- **Pin.** `jest-expo` stayed in `devDependencies` this time but became `~58.0.18`. It was set back to an exact `58.0.18`, like the other test tools, and `npm install` reported the lockfile up to date.
- **Audit.** `npm audit --package-lock-only` lists the same 37 findings (20 moderate, 16 high, 1 critical) before and after, as does `npm audit --json`. npm’s text summary said 38 once; the JSON did not confirm it. None were fixed here.
- **Install scripts.** `@parcel/watcher@2.6.0` is still listed as not approved; nothing was approved.
- **Prebuild.** `npx expo prebuild --platform android --no-install` regenerated `android/`. All 34 project files hashed the same before and after, once `local.properties` was restored from the copy. The rebuild started without its earlier outputs.

## 3. Checks

| Command                    | Result                        |
| -------------------------- | ----------------------------- |
| `npx expo install --check` | “Dependencies are up to date” |
| `npx expo-doctor`          | 20 of 20 passed               |
| `npm run typecheck`        | Passed                        |
| `npm run lint`             | Passed                        |
| `npm run format:check`     | Passed                        |
| `npm test -- --runInBand`  | 726 tests in 43 suites passed |

## 4. Android builds and retest

Built with the emulator closed (`-PreactNativeArchitectures=x86_64`). Both rebuilt from scratch after `prebuild`.

| Build   | Time        | APK                                |
| ------- | ----------- | ---------------------------------- |
| Debug   | 40 min 24 s | 99 MB, SHA-256 `bdd95f53…6c07382e` |
| Release | 36 min 50 s | 38 MB, SHA-256 `fd99480f…872f14f2` |

- **Debug with Metro:** “Android Bundled 99612ms … (1556 modules)”, with no package-update notice. The probe screen showed “All 10 probes passed” and the Lifecycle card online; the probe data was removed afterwards.
- **Release:** its bundle has no “readiness”. Demo Falls → Getting there → Save offline showed “Directions saved on this device.” After a force-stop in airplane mode, Saved listed the copy (0.8 KB), which opened with ₱120 transport, the ₱30 entrance, “DEMO PLAZA” and a ₱20 fare. Removing it showed “No saved trips yet”.
- No `ReactNativeJS` or `AndroidRuntime` errors in either build. Pixel Launcher and System UI each stopped responding once on the 2 GB emulator; **Wait** cleared them.

## 5. How to repeat

As in [note 32](32-expo-patch-update.md#5-how-to-repeat): stop Metro and the emulator, copy `android\local.properties` before `prebuild` and restore it after, and expect a full native rebuild.
