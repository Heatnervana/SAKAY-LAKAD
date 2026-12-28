# 31 — First swarm run: lanes and results

Run on December 22, 2026 under D42 and [D54](../decisions-implementation-2.md): no commit or push. It continues [note 28](28-swarm-run.md) after the user said “Start the lanes” (D59). Every lane is pure TypeScript with Jest tests. No screen, adapter or Edge function uses the modules yet.

## 1. Lanes

One worker wrote at a time, each from a brief in `.tools/swarm/20261222-0828/`, which Git ignores.

| Lane                                    | Module                                                  | Tests |
| --------------------------------------- | ------------------------------------------------------- | ----- |
| Envelope, shared values, route statuses | `primitives.ts`, `api-envelope.ts`, `route-statuses.ts` | 41    |
| Trip summary                            | `route-summary-v1.ts`                                   | 28    |
| Saved-route update checks               | `src/features/saved/domain/check-updates.ts`            | 22    |
| Public reads                            | `public-reads.ts`                                       | 49    |
| Contributions outbox                    | `src/features/contributions/domain/outbox.ts`           | 37    |

The contracts are in `supabase/functions/_shared/contracts/` with tests in `tests/contracts/`; the other tests sit beside their module. [Note 33](33-swarm-choices.md) lists what the lanes had to choose.

## 2. Checks

When a lane landed, the orchestrator read its files and reran its test file, Prettier and a typecheck narrowed to its files. With all five in and the fixes after two reviews ([note 35](35-swarm-reviews.md)), on the packages of [note 32](32-expo-patch-update.md):

| Check                  | Result                         |
| ---------------------- | ------------------------------ |
| `npm run typecheck`    | Passed                         |
| `npm run lint`         | Passed                         |
| `npm run format:check` | Passed                         |
| `npm test`             | Passed: 332 tests in 31 suites |

## 3. Problems and fixes

- **Shared PC.** Another session built and ran the Android app here throughout ([note 29](29-android-native-run.md)) and updated nine Expo packages mid-run (note 32). Free memory stayed near 1,200 MB, so lanes ran one at a time, and a full Jest run took up to 409 s where the baseline took 149 s.
- **Shared documents.** That session edited documents during the run. A fresh hash manifest after each lane told its changes from a worker’s.
- **`git status` hides new files** inside an untracked folder. Landing now compares `git ls-files -co --exclude-standard` with the manifest’s names.
- **A brief’s rule lost a saved copy.** It compared every route ID without regard to letter case, so a demo copy differing only by case dropped out of an update check unseen. Only server IDs are compared that way now; the new test failed first.
- **A brief’s rule could hide a submit.** The outbox took any refusal as proof that a command had not taken effect. But the server refuses a signed-out or rate-limited request before it looks for the command’s receipt, so a submit whose answer was lost could be cancelled as never sent. The lane’s worker reported it. Now only a refusal that proves it clears the doubt, and `abandon` removes a command whose outcome stays unknown. Eight tests failed first, and each of 21 one-rule changes to the module was caught by a test.
- **Jest does not check types** here (Babel). Each brief names a `tsc` project narrowed to its files.

## 4. Cleanup (D41)

`src/features/saved/presentation/use-local-read.ts` was deleted. It was unchanged since the first commit, and a search of `src`, `tests` and the root configuration found only five imports, all of `src/shared/ui/use-local-read.ts`.

## 5. Not run, not built

- Parity with real server answers, the Deno compile check, and the database and API tests: no local backend runs here (D46).
- No Edge function, adapter, runner, storage or screen uses these modules yet, so there was no browser or device walk to do.

## 6. How to repeat

Run `npm test -- tests/contracts src/features/saved/domain src/features/contributions/domain/outbox.test.ts`, then the four checks in [note 28](28-swarm-run.md).
