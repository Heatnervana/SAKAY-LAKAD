# Sakay Lakad

An Expo and React Native app for discovering Philippine destinations and understanding how to get there. The local demo has searchable fictional destinations, a numbered directions timeline, and guest route saves in SQLite. It uses bundled sample data and needs no account or backend.

## Open the local preview on Windows

Open PowerShell and run the following from this project folder. Run `npm.cmd ci` first if dependencies are missing. The project was set up with Node 24.18.0 and npm 11.16.0.

```powershell
npm.cmd ci
npm.cmd run preview
```

Open the localhost address printed by Expo, usually `http://localhost:8081`. The first load can take a couple of minutes while Metro compiles the app. Choose **Demo Falls → Getting there → Save offline → Open Saved**, then open the commute copy. Switch to **Own vehicle** in Getting There to see the alternative. Browser saves live in that browser profile. Use one preview tab at a time and press Ctrl+C in PowerShell to stop the server. Native airplane-mode relaunch still needs emulator testing.

## Android emulator

The Android development build still needs its first emulator run. Start with the [emulator setup steps](docs/setup/04-android-emulator.md), which include the bundled build and airplane-mode test. After adding Expo SQLite, rebuild any existing development client before testing the native module.

## Local checks

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
npm.cmd run bundle:android
```

The bundle command exports Android JavaScript and assets under `dist/android`. An installable development build comes from `npm.cmd run android` with the Android toolchain in place.

See the [step-by-step setup log](docs/setup-log.md) for commands, fixes, and results. Development is local. Deployment and spending are deferred.
