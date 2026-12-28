# 34 — Native security probes on Android

Run on December 22, 2026 under D42: no commit or push. The user asked to “run the native security probes on the emulator”. It uses the builds from [note 32](32-expo-patch-update.md). No source file changed.

## 1. What the probes need

[I00](../roadmap/00-foundation.md) asks for SQLCipher at runtime, unreadable private files, public SQLite restart, large-session persistence, interrupted SecureStore writes and Auth refresh. [Local data](../architecture/local-data.md) puts drafts in a SQLCipher database with its key in SecureStore. The app has none of that yet:

- `expo-sqlite` is built without SQLCipher; `app.config.ts` sets only `enableFTS: false`.
- `expo-secure-store` is not installed, and the app has no sign-in or session.
- `src/features/contributions/data/draft-store.ts` says drafts “are not encrypted or tied to an account yet”.
- `tests/native/readiness.tsx`, the planned probe screen, does not exist.

## 2. Results

| Probe                        | Result                                                                                                                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App sandbox                  | Passed. `adb shell ls /data/data/com.sakaylakad.local` gave “Permission denied”. Both files in `files/SQLite` are `-rw-------`, owned by the app’s user. Nothing in `/sdcard/Android/data`.    |
| Backup                       | Passed. `allowBackup: false` in `app.config.ts` reaches the manifest.                                                                                                                          |
| Release debugging            | Passed. The release build has no `DEBUGGABLE` flag; `run-as` answered “package not debuggable”.                                                                                                |
| Private draft at rest        | **Plain text, as the code says.** In the debug build, a draft named `ZQXPROBEKW` was found by `grep` in `sakay-lakad-demo-drafts.db` (header “SQLite format 3”). The draft was then discarded. |
| Public SQLite restart        | Passed earlier: airplane-mode cold launch in [note 32](32-expo-patch-update.md#4-android-builds-and-retest).                                                                                   |
| SQLCipher, SecureStore, Auth | **Not run.** The features they test are not built. Auth also needs a local backend (D46).                                                                                                      |

`adb shell input text` dropped and doubled letters on this slow emulator; typing one character at a time worked.

## 3. What remains for I00

Enable SQLCipher in the `expo-sqlite` plugin, add `expo-secure-store`, keep the draft key there, add the probe screen outside distributable builds, rebuild both apps (about 50 minutes here) and repeat these probes. [Note 36](36-encrypted-drafts.md) has since done the first three and repeated the draft probes: drafts are now encrypted. [Note 37](37-native-probe-screen.md) added the probe screen.

## 4. How to repeat

Install the debug build, make a draft with a unique name, then `adb exec-out run-as com.sakaylakad.local cat files/SQLite/sakay-lakad-demo-drafts.db` and search the output. Repeat `run-as` and `ls /data/data/…` against the release build.
