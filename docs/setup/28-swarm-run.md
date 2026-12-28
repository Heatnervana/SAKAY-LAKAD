# 28 — First swarm run: baseline, checks and plan

Started on December 22, 2026 under D42 and [D54](../decisions-implementation-2.md): no commit or push. The user said “Run the swarm”, so this follows the [swarm prompt](../swarm-prompt.md) for the next unblocked work. When this note was written it had reached the plan: no worker had started and no source file had changed. Edited: this note, the [setup log](../setup-log.md), the decisions file and the swarm prompt’s first line.

**Later that day** the user said “Start the lanes”: see [note 31](31-swarm-results.md). The native launch below was unblocked in [note 29](29-android-native-run.md).

## 1. What ran

Same PC, Node 24.18.0, npm 11.16.0, Git Bash at the project root.

1. Ground rules rechecked: one commit, 92 status lines, 2,167 MB free of 8,054 MB. `docker`, `deno` and `maestro` are not on PATH. `emulator -accel-check` exits 6.
2. Baseline saved in `.tools/swarm/20261222-0828/`, which Git ignores: the status, an archive and SHA-1 of 227 files.
3. The four checks, one at a time.
4. Four read-only scouts at once, 62 to 83 s each: saved-route updates, accounts and sessions, the contributions outbox, shared contracts.
5. Lanes cut and written to `plan.md` in the baseline folder.
6. The status and all 227 hashes still matched the baseline.

## 2. Results

| Check                  | Result                                 |
| ---------------------- | -------------------------------------- |
| `npm run typecheck`    | Passed in 85 s                         |
| `npm run lint`         | Passed in 129 s                        |
| `npm run format:check` | Passed in 4 s                          |
| `npm test`             | 155 tests in 24 suites passed in 149 s |

## 3. Problems and fixes

- **A check downloaded a package.** `npx supabase status` fetched supabase 3.7.0 into `.npm-cache/_npx`, because the pinned 3.4.0 is not in `node_modules` here (`npm ls` reports it unmet). The copy was removed. The prompt now says `npx --no-install supabase status`, which was tried and downloads nothing.
- **Memory.** A few minutes after the checks, 447 MB was free; a minute later, 1,824 MB. Other programs on this PC held it, none started by this run. The run now measures before each lane and uses one writing worker at a time under 1,500 MB free.

## 4. What the scouts found

- The saved snapshot is demo-only and carries no revision, so a saved copy cannot be checked for updates yet.
- The account feature is one static screen. Sign-in packages are not installed.
- No outbox exists. Its retry and pause rules are exact in the [transaction rules](../backend/transactions.md).
- One shared contract exists. The four public reads answer in shapes no contract describes.
- `src/features/saved/presentation/use-local-read.ts` looks dead: a search of `src` and `tests` found only imports of the copy in `src/shared/ui/`.

## 5. Waiting for the user

Four lanes of pure TypeScript with Jest tests: envelope and route-status contracts as the pilot, then saved-route update checks, the contributions outbox and the public-read contracts. `plan.md` lists their files. They need neither a device nor a backend.

Still blocked on the user: the native launch ([note 27](27-android-toolchain.md)) and where the backend runs (D46).

## 6. How to repeat

Send the line at the top of the [swarm prompt](../swarm-prompt.md). For the checks alone, run the four commands in the table.
