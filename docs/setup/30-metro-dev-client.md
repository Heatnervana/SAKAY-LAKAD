# 30 — Development client with Metro on Android

Run on December 22, 2026 under D42: no commit or push. It follows [note 29](29-android-native-run.md), on the same emulator and toolchain ([note 27](27-android-toolchain.md)). No source file changed.

## 1. Build

```powershell
cd android
.\gradlew.bat assembleDebug -PreactNativeArchitectures=x86_64
.\gradlew.bat --stop
```

- The emulator was shut down first (`adb emu kill`), as note 27 advises for this 8 GB PC.
- BUILD SUCCESSFUL in 32 min 27 s. Most of it went to the native libraries, which the debug variant compiles again.
- Result: `android\app\build\outputs\apk\debug\app-debug.apk`, 93 MB, with `expo-dev-client` and no embedded bundle.

## 2. Connect to Metro

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
adb reverse tcp:8081 tcp:8081
npx.cmd expo start --dev-client --port 8081
adb shell am start -a android.intent.action.VIEW -d "exp+sakay-lakad://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"
```

- The emulator booted in 30 s; the app started in 7.8 s.
- Metro reported “Android Bundled 43533ms … (1488 modules)”.
- The first launch shows the developer-menu introduction; **Continue**, then **Close**, opens Explore.
- Do not set `CI=1` for this: Expo then turns off file watching, so edits do not reload.

## 3. Results

| Check        | Result                                                                                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Load         | Passed. Explore drew with the developer menu’s **Tools** button.                                                                                            |
| Fast Refresh | Passed. Changing `exploreTitle` in `src/shared/strings.ts` showed on the emulator after about 4 s. The file was restored; its SHA-256 matched the original. |
| Journey      | Passed. Demo Falls → Getting there → Save offline showed “Directions saved on this device.” Saved listed 0.8 KB; removal showed “No saved trips yet”.       |
| Errors       | No `ReactNativeJS` errors or warnings and no `AndroidRuntime` crash in `logcat`. Metro printed only Node colour warnings.                                   |

## 4. Problems

- With 2 GB of device memory, Android’s System UI stopped responding once while the bundle loaded. **Wait** cleared it; the app was unaffected.
- Expo reported an update (58.0.26 → ~58.1.4) and eight packages that may need updating. Nothing was changed; [dependencies](../architecture/dependencies.md) governs upgrades.

## 5. Dependency checks

Run afterwards with Metro still up. Both exited with code 1; neither changed `package.json` or the lockfile (SHA-256 checked).

- `npx expo install --check`: nine packages behind what SDK 58 now expects.
- `npx expo-doctor` (1.21.9): 19 of 20 checks passed. The failure is the same list.
- Minor: `expo` 58.0.26 → ~58.1.4, `expo-router` 58.0.32 → ~58.1.1, `react-native-screens` 4.30.1 → ~4.31.0.
- Patch: `expo-dev-client` → ~58.0.23, `expo-splash-screen` → ~58.0.15, `expo-sqlite` → ~58.0.19, `expo-status-bar` → ~58.0.6, `react-native` 0.88.1 → 0.88.2, `jest-expo` → ~58.0.17.

These passed on [stage 05](05-offline-traveler-demo.md); Expo has released newer patches since. [Dependencies](../architecture/dependencies.md) asks for Expo's compatible versions, so the update followed in [note 32](32-expo-patch-update.md).

## 6. Not covered

Native encryption, session and restart probes for [I00](../roadmap/00-foundation.md); iOS; physical devices.

## 7. How to repeat

Set the variables from note 27. Build with the emulator closed, then start it, install, forward the port, start Metro and open the link above. Stop Metro with Ctrl+C.
