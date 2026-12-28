# 36 — Encrypted drafts on Android

Recorded on December 22, 2026 under D42: no commit or push. The user said “Yes, build them” to SQLCipher and SecureStore after [note 34](34-native-security-probes.md) found drafts stored in plain text.

## 1. Changes

- `npx expo install expo-secure-store expo-crypto` added `expo-secure-store` ~58.0.4 and `expo-crypto` ~58.0.9. It exited 1 because it cannot edit `app.config.ts`, so the `expo-secure-store` plugin was added by hand.
- `app.config.ts`: `['expo-sqlite', { enableFTS: false, useSQLCipher: true }]`. Prebuild wrote `expo.sqlite.useSQLCipher=true` to `android/gradle.properties`; `android/local.properties` was restored afterwards.
- `src/platform/database-key.ts`: a random 256-bit key per database file in SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), read back after writing. Every failure throws. `database-key.web.ts` returns no key: the browser preview stays unencrypted.
- `src/platform/local-database.ts`: with a key, `PRAGMA key` runs first, then the open fails unless `PRAGMA cipher_version` answers. A plain file from older builds is copied with `sqlcipher_export`, checked with the key, then deleted.
- `draft-store.ts` now uses `sakay-lakad-demo-drafts-private.db`. Saved directions keep their unencrypted file. A key failure shows the existing draft error and **Retry**.
- Tests: `database-key.test.ts` (5) and six new cases in `local-database.test.ts`. Three suites that use `node:sqlite` now mock the key away.

## 2. Checks

Typecheck, lint, the format check and Jest (343 tests in 32 suites) passed. `npx expo install --check` reported dependencies up to date; expo-doctor passed 20/20.

Builds, `x86_64` only, as in note 32:

| Build   | Time    | Size  | SHA-256             |
| ------- | ------- | ----- | ------------------- |
| Debug   | 24m 11s | 99 MB | `19eb6a38…22fe3648` |
| Release | 20m 19s | 38 MB | `8c06d033…fd3aec5b` |

Both APKs now carry OpenSSL’s `libcrypto.so` (5.3 MB) beside `libexpo-sqlite.so`.

## 3. Probes on the emulator

| Probe                | Result                                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Move from plain file | Passed. The note 32 build saved draft `OLDPLAINMK`; it was readable in `sakay-lakad-demo-drafts.db`. After the new debug build opened My places, that file was gone and the draft was listed. |
| Encryption at rest   | Passed. The new file has no “SQLite format 3” header. Neither marker, nor a new draft `NEWCIPHERK`, was found in any file in `files/SQLite`.                                                  |
| SQLCipher at runtime | Passed. Drafts opened, which needs an answer from `cipher_version`. Metro bundled in 48.5 s (1,502 modules).                                                                                  |
| Key storage          | Passed. `shared_prefs/SecureStore.xml` exists and holds no 64-character hex key.                                                                                                              |
| Restart              | Passed. After a force-stop both drafts opened, and again in the release build installed over it.                                                                                              |
| Saved directions     | Passed. Demo Falls saved offline (0.8 KB) and was removed.                                                                                                                                    |

No `ReactNativeJS` or `AndroidRuntime` errors. Both drafts were discarded.

## 4. Not covered

- Interrupted SecureStore writes, a lost key beside a surviving file, and an interrupted copy are covered only by unit tests. A lost key leaves the drafts unreadable with an error; nothing recovers them yet.
- The probe screen followed in [note 37](37-native-probe-screen.md). iOS, sign-in and sessions are still missing, so I00 stays open.
