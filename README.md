# Sakay Lakad

An Expo and React Native app for discovering Philippine destinations and understanding how to get there. The local demo has seven searchable fictional destinations. Each card shows the route origin with its transport cost, time and effort. Each place lists hours, prices and offers, and leads to a numbered directions timeline with guest route saves in SQLite. **List your place** opens a six-step editor that keeps a draft listing on the device and previews it unpublished. The demo uses bundled sample data and needs no account or backend.

## Open the local preview on Windows

Open PowerShell and run the following from this project folder. Run `npm.cmd ci` first if dependencies are missing. The project was set up with Node 24.18.0 and npm 11.16.0.

```powershell
npm.cmd ci
npm.cmd run preview
```

Open the localhost address printed by Expo, usually `http://localhost:8081`. The first load can take a couple of minutes while Metro compiles the app. Choose **Demo Falls → Getting there → Save offline → Open Saved**, then open the commute copy. Switch to **Own vehicle** in Getting There to see the alternative. Open **Demo Cove Resort** to see how an incomplete fare appears. Choose **List your place → Start a new listing** to draft a listing. Sending it for review is not available yet. Browser saves and drafts live in that browser profile. Use one preview tab at a time and press Ctrl+C in PowerShell to stop the server. Native airplane-mode relaunch still needs emulator testing.

## Android emulator

The Android release build runs on the emulator and passes the airplane-mode test (notes [27](docs/setup/27-android-toolchain.md) and [29](docs/setup/29-android-native-run.md)); the debug development client runs with Metro ([note 30](docs/setup/30-metro-dev-client.md)). Start with the [emulator setup steps](docs/setup/04-android-emulator.md), which include the bundled build and airplane-mode test. After adding Expo SQLite, rebuild any existing development client before testing the native module.

## On a Mac

See [continuing on a MacBook](docs/setup/42-macbook-setup.md) for the tools, the iPhone simulator and moving work between machines.

## Local backend (optional)

The `supabase/` folder holds the database, access rules, public reads, member accounts with place claims, online listing drafts, and a fictional seed of the same seven places. The app does not use it yet. To run it you need Docker; this has been verified on Linux only, not on this PC.

```powershell
npm.cmd run db:start
npm.cmd run db:test
npm.cmd run test:api
npm.cmd run db:stop
```

`test:api` signs up throwaway accounts on the local stack and checks the operations over HTTP. `db:reset` rebuilds the database from the migrations and seed, and `db:lint` runs the linter and advisors. See the setup notes on the [backend foundation](docs/setup/08-backend-foundation.md), on [accounts and claims](docs/setup/09-accounts-claims.md) and on [online drafts](docs/setup/10-online-drafts.md).

## Local checks

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
npm.cmd run bundle:android
```

The type check refreshes Expo’s route types before it runs. The bundle command exports Android JavaScript and assets under `dist/android`. An installable development build comes from `npm.cmd run android` with the Android toolchain in place.

Once pushed, `.github/workflows/checks.yml` runs these checks, the Expo alignment checks and the local database tests on GitHub ([note 41](docs/setup/41-ci-workflow.md)).

See the [step-by-step setup log](docs/setup-log.md) for commands, fixes, and results. Development is local. Deployment and spending are deferred.
