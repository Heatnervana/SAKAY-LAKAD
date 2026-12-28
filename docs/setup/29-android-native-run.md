# 29 — First native run and airplane-mode test

Run on December 22, 2026 under D42: no commit or push. It follows [note 27](27-android-toolchain.md) after the user turned on Windows Hypervisor Platform and restarted. No source file changed.

## 1. Setup

- `emulator -accel-check`: “WHPX(10.0.19045) is installed and usable”.
- Device `SakayLakad_API36`, Android 16 (API 36) Google APIs x86_64, started with `-no-boot-anim -no-snapshot -gpu auto`. It booted in about three minutes. Vulkan was unavailable, so it used the host’s OpenGL.
- `adb install -r app-release.apk` (SHA-256 `3fd1391c…fa8b9d6c`), then launched from the activity manager in 7.5 s. Free memory was about 1.9 GB.
- The UI was driven with `adb shell input tap` at elements found through `uiautomator dump`. The app’s accessibility labels reached the tree, for example “Explore Demo Cove Resort … Fare incomplete, Time incomplete”.

## 2. Results

| Check                     | Result                                                                                                                                                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Launch                    | Passed. Explore drew the shared fonts, cards and tab bar.                                                                                                                                                                                                                          |
| Place and back            | Demo Kapihan showed hours, ₱0, 6 min, Easy and Walk 100%. The header back control returned to Explore.                                                                                                                                                                             |
| Directions                | Demo Falls Commute: ₱120, 35 min, Easy, ₱30 entrance, Ride 79%, Walk 21%, three steps.                                                                                                                                                                                             |
| Native SQLite save        | “Save offline” showed “Directions saved on this device.” Saved listed the copy at 0.8 KB.                                                                                                                                                                                          |
| Airplane-mode cold launch | Passed. After a force-stop without clearing data and with airplane mode on (Wi-Fi off, no default network, ping unreachable), the app opened from the launcher. The saved copy matched: “DEMO PLAZA” ₱20 per person, “DEMO TRAIL” ₱100 per vehicle, Walk 350 m to Demo Falls gate. |
| Removal persists          | After removing the copy, another force-stop and relaunch showed “No saved trips yet”.                                                                                                                                                                                              |
| Errors                    | No app crash or JavaScript error in `logcat`. One crash entry belonged to the emulator’s Bluetooth service.                                                                                                                                                                        |

![Saved directions in airplane mode](assets/android-offline-saved.png)

## 3. Network use

Android’s per-app counters (`dumpsys netstats --poll`, then `--uid`) showed 0 bytes for a fresh install, its first launch, two later cold launches online, and a full journey online. Airplane mode cut off all traffic for the offline run. The first install’s app ID did record 2.9 MB received over the emulator Wi-Fi, which never recurred; its cause is unknown. Record it as open, not as a pass.

## 4. Dark theme and larger text

Later the same morning, the same journey ran twice more: Explore, Demo Falls, Getting there, Save offline, Saved, Profile, then removal.

- **Dark** (`cmd uimode night yes`): every screen used the dark colours, with readable text and buttons. Removal held.
- **Text at 200%** (`settings put system font_scale 2.0`): text wrapped without clipping. “List your place” moved below the brand, and the three trip figures took two rows. The header titles kept their size.
- With 2 GB of device memory, Android's own System UI stopped responding once. The app kept running.

Both settings were restored afterwards.

![Dark directions](assets/android-dark-directions.png) ![Directions at 200% text](assets/android-large-text-directions.png)

## 5. Not covered

- The development client with Metro: see [note 30](30-metro-dev-client.md).
- Native encryption, session and restart probes for [I00](../roadmap/00-foundation.md). Dependency checks: [note 30](30-metro-dev-client.md#5-dependency-checks).
- iOS, physical devices and the arm64 build.

## 6. How to repeat

With the variables from note 27 set, start the emulator, wait for `adb shell getprop sys.boot_completed` to print 1, then install the APK. Airplane mode: `adb shell cmd connectivity airplane-mode enable`, and `disable` afterwards. In Git Bash, set `MSYS_NO_PATHCONV=1` so `/sdcard` paths reach the device unchanged.
