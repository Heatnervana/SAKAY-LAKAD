# 32 — Expo SDK 58 patch update

Run on December 22, 2026 under D42: no commit or push. [Note 30](30-metro-dev-client.md#5-dependency-checks) found nine packages behind; the user said “Yes, update them” (D57).

## 1. Update

Metro and the emulator were stopped first. A swarm session was writing TypeScript lanes at the same time ([note 31](31-swarm-results.md)); they change no package or configuration. `package.json` and the lockfile were copied to the scratch folder.

```powershell
npx expo install --fix
```

| Package                | Before  | After   |
| ---------------------- | ------- | ------- |
| `expo`                 | 58.0.26 | 58.1.4  |
| `expo-router`          | 58.0.32 | 58.1.1  |
| `react-native-screens` | 4.30.1  | 4.31.0  |
| `expo-dev-client`      | 58.0.21 | 58.0.23 |
| `expo-splash-screen`   | 58.0.14 | 58.0.15 |
| `expo-sqlite`          | 58.0.18 | 58.0.19 |
| `expo-status-bar`      | 58.0.5  | 58.0.6  |
| `react-native`         | 0.88.1  | 0.88.2  |
| `jest-expo`            | 58.0.15 | 58.0.17 |

## 2. Problems and fixes

- **Config plugin.** `expo-status-bar` now has a config plugin. Expo cannot edit `app.config.ts`, so the command stopped with exit code 1 before `jest-expo`. `'expo-status-bar'` was added to `plugins` by hand.
- **Dev dependency.** `npx expo install jest-expo -- --save-dev` added a second `jest-expo` under `dependencies`. It was removed, the `devDependencies` entry set to `58.0.17`, then `npm install` synced the lockfile.
- **Install scripts.** npm 11.16.0 lists `@parcel/watcher@2.6.0` (`node-gyp rebuild`) as not approved. It was in the old lockfile too; nothing was approved.
- **Audit.** `npm audit --package-lock-only` reports 37 findings (20 moderate, 16 high, 1 critical) for both the old and the new lockfile. None were fixed here.
- **Prebuild.** `npx expo prebuild --platform android --no-install` recreated `android/`, deleting `android\local.properties`. It was restored from a copy; it holds the CMake 3.31.6 fix from [note 27](27-android-toolchain.md).

## 3. Checks

| Command                    | Result                        |
| -------------------------- | ----------------------------- |
| `npx expo install --check` | “Dependencies are up to date” |
| `npx expo-doctor`          | 20 of 20 passed               |
| `npm run typecheck`        | Passed                        |
| `npm run lint`             | Passed                        |
| `npm run format:check`     | Passed                        |
| `npm test -- --runInBand`  | 293 tests in 30 suites passed |

## 4. Android builds and retest

Built with the emulator closed, as in notes 27 and 30 (`-PreactNativeArchitectures=x86_64`).

| Build   | Time        | APK                                |
| ------- | ----------- | ---------------------------------- |
| Debug   | 28 min 4 s  | 93 MB, SHA-256 `3c172161…74ffc6d`  |
| Release | 21 min 28 s | 32 MB, SHA-256 `a187251f…3b525a59` |

- **Release:** Demo Falls → Getting there → Save offline passed. After a force-stop with airplane mode on (“Network is unreachable”), the launcher opened the app and the saved copy matched: DEMO PLAZA ₱20, DEMO TRAIL ₱100 per vehicle, Walk 350 m. Removal showed “No saved trips yet”. No `ReactNativeJS` error or `AndroidRuntime` crash.
- **Debug with Metro:** “Android Bundled 60167ms … (1492 modules)”; Explore loaded with **Tools**. Expo no longer printed its update notice. Fast Refresh showed an edit to `exploreTitle` after about 4 s; the file was restored and its SHA-256 matched.
- Android’s System UI stopped responding twice on the 2 GB device; **Wait** cleared it each time.

## 5. How to repeat

Stop Metro and the emulator. Copy `android\local.properties` before `prebuild`, and restore it after. Then build as in notes 27 and 30.
