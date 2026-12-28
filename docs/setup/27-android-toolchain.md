# 27 — Android toolchain and first release build

Done on December 21–22, 2026 under D42 and [D53](../decisions-implementation-2.md): local files only, no commit or push. It completes steps 3 and 4 of [note 04](04-android-emulator.md) and builds the app. The emulator has not started yet: Windows Hypervisor Platform is still off.

## 1. Installed, all outside `AppData`

| Item                       | Where                                             | Version                                                                                                                                      |
| -------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Microsoft Build of OpenJDK | `C:\Users\Stat\.jdks\jdk-17.0.21.1+2`             | 17.0.21.1, SHA-256 matched                                                                                                                   |
| Android command-line tools | `C:\Users\Stat\Android\Sdk\cmdline-tools\latest`  | build 17093898, SHA-1 matched                                                                                                                |
| SDK packages               | same SDK folder                                   | platform-tools, emulator, build-tools 37.0.0, platform 37.0, NDK 27.1.12297006, CMake 3.22.1 and 3.31.6, Android 36 Google APIs x86_64 image |
| Emulator device            | `C:\Users\Stat\.android\avd\SakayLakad_API36.avd` | Pixel 6, 2048 MB RAM                                                                                                                         |

The user accepted only `android-sdk-license`. The SDK manager now hands off to Google’s Android CLI, which keeps a download store in `Sdk\.sdk` (about 3.5 GB). No environment variable was saved; the commands below set them per session.

## 2. Build

```powershell
npx expo prebuild --platform android --no-install
cd android
.\gradlew.bat assembleRelease -PreactNativeArchitectures=x86_64
```

Prebuild left `package.json` unchanged. `android/` is ignored by Git. The result is `android\app\build\outputs\apk\release\app-release.apk`: 32 MB, package `com.sakaylakad.local`, SDK 24 to 36, the JavaScript bundle embedded, signed with the local debug key (APK Signature Scheme v2). It is for local testing only.

## 3. Problems and fixes

- **Path too long.** The first build failed after 35 minutes: ninja could not create a folder under `react-native-reanimated\android\.cxx`. That object folder repeats the project path, so it passes the 260-character limit. Reanimated comes with expo-router, so it stays.
- **Drive letter did not help.** `subst S:` at the project failed, because Expo autolinking never checks a `package.json` at a drive root. `subst S:` at the Desktop got past that, but Gradle still used the real `C:` paths. The mapping was removed.
- **Fix.** Windows already had `LongPathsEnabled=1`, but CMake 3.22.1 ships ninja 1.10.2, which ignores it. With CMake 3.31.6 (ninja 1.12.1), set through `cmake.dir` in `android\local.properties`, the build passed in 19 minutes. That file is per machine and ignored by Git; repeat it after `prebuild --clean`.
- **Memory.** Free memory fell to about 700 MB during the build on this 8 GB PC. Do not run the emulator while building.

## 4. Still pending

`emulator -accel-check` reports no hypervisor, and `HypervisorPlatform` is disabled. An administrator must enable **Windows Hypervisor Platform** in “Turn Windows features on or off” and restart. Then boot the device, install the APK, and run note 04 steps 6 and the airplane-mode test.

## 5. How to repeat

```powershell
$env:JAVA_HOME = "$HOME\.jdks\jdk-17.0.21.1+2"
$env:ANDROID_HOME = "$HOME\Android\Sdk"
cd android; .\gradlew.bat assembleRelease -PreactNativeArchitectures=x86_64
& "$env:ANDROID_HOME\emulator\emulator.exe" -avd SakayLakad_API36
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r app\build\outputs\apk\release\app-release.apk
```
