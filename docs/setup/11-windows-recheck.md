# 11 — Checks rerun on the Windows PC

Run on December 9, 2026 under D42: no commit or push by the agent. Stages [06](06-traveler-screens.md) and [07](07-listing-drafts.md) were built in a Linux cloud container and asked for one run of their checks on the Windows PC. This is that run for the scripted checks. No source file changed. The only edits are this note, a status sentence and a list entry in the [setup log](../setup-log.md), and one sentence in each of those two notes.

## 1. Starting point

- Windows 10 Pro, Node 24.18.0 and npm 11.16.0. The cloud run used Node 22.23.5 and npm 10.9.9.
- `node_modules` from the November 24 install: Expo 58.0.26, TypeScript 6.0.3, Jest 30.5.2, ESLint 9.39.5 and Prettier 3.10.1. `npm ls --depth=0` reports one gap, `supabase@3.4.0`. None of these checks use it.
- Git showed one commit with 29 modified and 73 untracked files. A SHA-1 list of all 201 project files was taken first.

## 2. Commands

Run in this order from the project root, in Git Bash:

1. `npm test`
2. `node_modules/.bin/tsc --noEmit`, before the route types were refreshed
3. `npm run typecheck`
4. `npm run lint`
5. `npm run format:check`

## 3. Results

| Check | Result |
| --- | --- |
| `npm test` | 120 tests in 20 suites passed in 90 seconds. Two repeat runs of `node_modules/.bin/jest --runInBand`, with `--verbose` and then `--json`, passed in 50 and 16 seconds. No test is skipped. In the 16-second run the slowest test took 1.2 seconds. |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed with no findings. `node_modules/.bin/eslint --format json src` lists 64 files. |
| `npm run format:check` | Passed. |

Afterwards the SHA-1 list and `git status` were identical. Three ignored files were rewritten: `.expo/types/router.d.ts`, `expo-env.d.ts` and the ESLint cache in `.expo/cache/eslint/`. npm also wrote new logs under `.npm-cache/_logs/`.

## 4. Problems and notes

- **Stale route types.** Command 2 failed with four errors. `.expo/types/router.d.ts`, dated November 24, did not know `/contributions` or `/contributions/[draftId]`. `npm run typecheck` regenerates that file first, as stage 07 arranged, and passed. Use it instead of bare `tsc`.
- **Lint reach.** `expo lint` reads `src/` only. A direct ESLint run over `tests/`, the shared contract and the four root config files, 16 files in all, was also clean.
- **Format reach.** The script covers code paths only. `prettier --check .`, the wording in `AGENTS.md`, flagged 54 files before this note existed: 53 Markdown documents and `supabase/config.jsonc`. Nothing was reformatted.

## 5. Extra check

`expo export --platform android` with `EXPO_OFFLINE=1`, written to a scratch folder, bundled 1,328 modules into a 3.4 MB Hermes file. `dist/android` still holds the November 24 export.

## 6. Still open

- The browser walks of stages 06 and 07 were not repeated in this run; [stage 12](12-windows-browser-walks.md) repeated them later.
- `expo-doctor` and `expo install --check` were not run.
- The backend has not run here. It needs `npm ci` for the Supabase CLI and a Docker runtime: see [stage 08](08-backend-foundation.md).
- The first native launch: see [stage 04](04-android-emulator.md).
- The old copy `src/features/saved/presentation/use-local-read.ts` is still present and is one of the 64 linted files. [Stage 07](07-listing-drafts.md) asks for it to be deleted.
- `AGENTS.md` still gives `prettier --check .` for `npm run format:check`, while the script checks code paths only. The user decides which to change.

## 7. How to rerun

In PowerShell: `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint` and `npm.cmd run format:check`. Each should finish without errors.
