# 37 — Native probe screen

Recorded on December 22, 2026 under D42: no commit or push. The user asked to “add the native probe screen”, the `tests/native/readiness.tsx` that [I00](../roadmap/00-foundation.md) plans for development builds only.

## 1. Changes

- `tests/native/readiness-probes.ts` holds the checks. They use their own files and SecureStore entries and synthetic values, never the app’s drafts or saves:
  - SQLCipher at runtime through the app’s own encrypted open, then plain SQLite and a wrong key must fail to read the file, and the key must reopen it.
  - A plain file counts its runs, to show it survives restarts.
  - Sessions of 2, 8 and 32 KB are written to SecureStore and read back. The 8 KB one is kept for the next launch to compare.
  - A write loop rewrites one 4 KB entry until the app is force-stopped; the next launch checks that the entry is whole.
- `tests/native/readiness.tsx` runs the checks on opening and offers **Run probes**, **Start write loop** and **Remove probe data**. Its wording stays out of shared strings because it never ships.
- `src/app/readiness.tsx` loads the screen only when `__DEV__` is true; otherwise it shows the not-found page.
- `src/platform/database-key.ts` now exports its entry name and SecureStore options for the probes to clean up.
- `tests/native/readiness-probes.test.ts` (6 tests) covers the value generator, torn-write detection and the session checks. It caught values that only differed in their header; the body now depends on the whole seed.

## 2. Checks

Typecheck, lint, the format check and Jest (349 tests in 33 suites) passed.

A production export, `npx expo export --platform android`, bundled 1,349 modules; none of four probe strings was in the bundle. A `--dev` export bundled 1,507 modules and contained them. Both exports were deleted.

## 3. Emulator run

The debug build from [note 36](36-encrypted-drafts.md) loaded the screen from Metro, opened with `adb shell am start -a android.intent.action.VIEW -d "sakaylakad-dev://readiness"`. No rebuild was needed: native code did not change.

| Probe                     | Result                                                                    |
| ------------------------- | ------------------------------------------------------------------------- |
| First run                 | All 10 passed. `cipher_version` reported `4.17.0 community`.              |
| Plain and wrong-key reads | Both refused.                                                             |
| Sessions                  | 2, 8 and 32 KB read back whole.                                           |
| Restarts                  | Three force-stops: the 8 KB session came back whole; runs counted 2 to 4. |
| Interrupted writes        | Force-stopped mid-loop three times; writes 73, 85 and 91 were whole.      |

**Remove probe data** left only the app’s two database files and its draft key. No `ReactNativeJS` or `AndroidRuntime` errors. The release build was reinstalled afterwards.

## 4. Not covered

- The installed release APK predates the route; the export, not a release install, shows the probes are left out. The release bundle still had the `readiness` address, showing the not-found page, until [note 38](38-release-without-probes.md) removed it.
- A force-stop cannot promise to land inside a write. Three whole values show no tearing, not that none can happen.
- iOS, Auth refresh and sessions from a real sign-in still wait, so I00 stays open.

## 5. How to repeat

Start Metro, open the debug build, then the address above. Tap **Start write loop**, force-stop with `adb shell am force-stop com.sakaylakad.local`, reopen, and read the results. Finish with **Remove probe data**.
