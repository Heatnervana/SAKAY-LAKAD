# 04 — Run on the Windows Android emulator

These are pending steps. On November 17, 2026, Windows reported that firmware virtualization was disabled. The standard Android SDK folder was still absent on November 24. There had been no native launch yet. Update, December 22, 2026: the release build ran these steps on the emulator; see [note 29](29-android-native-run.md).

1. Save your work. Restart into your PC's BIOS or UEFI and enable **Intel Virtualization Technology (VT-x)**. The menu and startup key depend on the PC or motherboard. Back in Windows, open Task Manager → Performance → CPU and confirm **Virtualization: Enabled**.
2. Open **Turn Windows features on or off**, enable **Windows Hypervisor Platform**, and restart if prompted. This needs an administrator account. [Android emulator acceleration on Windows](https://developer.android.com/studio/run/emulator-acceleration).
3. Install Android Studio and a JDK supported by Expo's Android setup. In Android Studio's SDK Manager, install Android SDK Platform and Build Tools for the Expo SDK 58 build, Android SDK Platform-Tools, and Android Emulator. Set `JAVA_HOME` to the JDK and `ANDROID_HOME` to the SDK location shown by Android Studio. Add the SDK's `platform-tools` directory to your user `Path`, then open a fresh PowerShell. [Expo setup for the Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/).
4. In Android Studio → Device Manager, create an Android Virtual Device with an **x86_64** system image and start it. Wait for the home screen, then confirm `adb devices` shows an emulator with state `device`.
5. From the project folder, stop any existing Expo preview server with Ctrl+C and run `npm.cmd run android`. This compiles and installs the local development client. On later sessions, start the same emulator, run `npm.cmd start`, and press `a` in Expo's terminal to open the installed client.
6. Open a destination from Explore, go back, switch to Saved and Profile, and try both system appearances and larger text. Save and remove a fictional route to check the native SQLite bridge. Record the emulator image, build result and observed behavior in the setup log.

## Verify a cold launch in airplane mode

For this test, use a local Android build with embedded JavaScript. Use Expo's `npm.cmd run android -- --variant release` after the Android toolchain is ready. Keep the build for local testing. [Expo local compilation](https://docs.expo.dev/guides/local-app-development/#local-app-compilation).

1. Open Demo Falls, select **Getting there**, and save **Commute**. From Saved, open the copy and check the signboard, fares, landmarks and 350 m walk.
2. Stop Metro. Force-stop **Sakay Lakad · Demo** in Android settings without clearing data. Turn on airplane mode and confirm Wi-Fi is disabled.
3. Open the app from the launcher. Go straight to Saved and open the directions. Check all steps and costs against the saved copy. Record whether it works without a connection and whether any app network requests occur.
4. Remove the route and reopen Saved after another force-stop to check that removal persists. Restore the emulator's connectivity when done.

If virtualization is still disabled after step 1, resolve that firmware setting before installing a system image for the accelerated emulator. The local browser preview is available in the meantime.
