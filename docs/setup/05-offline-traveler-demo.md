# 05 — First route and offline saves

Built on November 24, 2026 in the existing `codex/native-foundation` workspace. See the [implementation plan](../roadmap/01-local-build.md) for scope. Android remains open for device verification.

## 1. Audit and install

Ran `git status --short`, `git rev-parse --verify HEAD`, and targeted `rg` searches across the affected screens, routes, scripts and tests. The branch still had no initial commit. Kept the existing app and planning files together. Removed the superseded directions placeholder and unused sample-area string. Updated the Saved empty state and preview help.

```powershell
npm.cmd install expo-sqlite@~58.0.17 zod@^4 --fetch-timeout=20000 --fetch-retries=1
```

The first sandboxed registry request failed with EACCES. The approved retry locked **expo-sqlite 58.0.18** on Expo SDK 58 and **Zod 4.6.7**. The install reported 22 moderate audit findings. Added the Expo SQLite config plugin and disabled Android app backup for the demo. Native restore behavior and iOS backup exclusion still need verification.

`npm.cmd exec -- expo install --check` required network access. It flagged SDK patch versions. Updated `package.json`, then ran `npm.cmd install --fetch-timeout=20000 --fetch-retries=1`. The lockfile now uses **Expo 58.0.26**, **dev client 58.0.21**, **Router 58.0.32**, and **jest-expo 58.0.15**. Expo's online compatibility check then passed.

## 2. Build the journey

Added one fictional destination route with Commute and Own vehicle options. The numbered timeline shows boarding, signboards, drop-off points, a 350 m walk and illustrative costs. Estimates cover one traveler. Admission is separate, unknown charges and waits remain unknown, and return directions are unavailable.

Added a versioned Zod contract under `supabase/functions/_shared/contracts/` and `@contracts/` path mappings. The public demo SQLite store validates complete text snapshots, saves with one parameterized upsert, and limits storage to 100 routes at 64 KiB each. Saved opens the stored copy and supports removal. An unreadable entry stays visible for explicit removal. No account or service call is needed. Added local preview middleware for SQLite WebAssembly and cross-origin isolation. [Expo SQLite configuration](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/).

## 3. Verify on this PC

- `npm.cmd test -- --watch=false` passed **12 tests in 4 suites**. The first cold Jest run hit its five-second default during Expo Router startup. With a longer timeout the test reached the expected missing Getting there action. Set a 60-second limit in `jest.config.js`. Tests cover fare/time rules, SQL through an in-memory Node SQLite shim, failed-write preservation, capacity, damaged data, and navigation through removal.
- `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run format:check` passed. `npm.cmd exec --yes -- expo-doctor` passed all 20 checks. The Android bundle export succeeded after the approved Hermes compiler retry. The first sandboxed build could not execute Hermes. The output is JavaScript bytecode and assets under `dist/android`.
- `npm.cmd run preview -- --port 8081` ran locally. After the SDK patch, the first web bundle took about two minutes and exceeded the browser navigation timeout. Retried after Metro compiled it. In Chromium at 390px, switched variants, saved, reloaded, opened the saved copy with browser networking disabled, and removed it. No fetch/XHR ran while reopening. The browser tried to load optional navigation icon assets while disconnected. This test used a loaded browser page.

Open [the directions preview](assets/directions-preview.png) or [the saved copy](assets/saved-route-preview.png). For a cold airplane-mode launch, use the [Android emulator steps](04-android-emulator.md). Native persistence and backup/restore, real route verification, multi-traveler estimates and maps remain open. No deployment or purchases occurred.
