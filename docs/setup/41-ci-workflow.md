# 41 — GitHub Actions checks

Added on December 28, 2026, after the user chose “Add the CI workflow”. The user later asked for a commit, a push and pull request 1, which ran it on GitHub. See D67.

## 1. What was added

`.github/workflows/checks.yml` runs on every push to `main`, on every pull request and by hand (`workflow_dispatch`). It meets the [CI gates](../testing/ci-gates.md) that apply now:

| Job                          | Steps                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Types, lint, format and Jest | `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test -- --runInBand`    |
| Expo package alignment       | `npm ci`, `npx expo install --check`, `npx expo-doctor`                                             |
| Local database and API       | `npm ci`, `npm run db:start`, `db:test`, `db:lint`, `test:api`, then `db:stop` even after a failure |

- **Runner:** `ubuntu-24.04` with Node 24.18.0, the version in the README, and the npm cache.
- **Pinned actions:** `actions/checkout` v7.0.1 and `actions/setup-node` v7.2.0, each by its full commit, with the tag in a comment.
- **Least privilege:** the token can only read the repository, and checkout keeps no credentials. No secrets are used. The database job uses the throwaway local stack, and the API checks refuse any other host.
- **Time limits** of 15 to 30 minutes, and a newer push cancels an older run of the same branch.

The Expo job can fail with no change here when Expo publishes patches the lockfile lacks. That is its purpose; update them as in [note 40](40-expo-patch-update-2.md).

## 2. Left out

- **Native builds and Maestro journeys:** an x86_64 debug build took 40 minutes on this PC, and an emulator on a hosted runner needs its own setup. They stay manual ([emulator steps](04-android-emulator.md)).
- **iOS:** needs a macOS runner, deferred under D35.
- **Secret scan and link checks** from the gates table: not added yet.

## 3. Checks on this PC

Run in order from Git Bash with `CI=true` and `TZ=UTC`, on Windows rather than Linux.

| Step                                        | Result                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm ci`                                    | 1,374 packages in 11 min                                                                          |
| `npm run typecheck`, `lint`, `format:check` | Passed                                                                                            |
| `npm test -- --runInBand`                   | 726 tests in 43 suites, 9 min 13 s, in UTC                                                        |
| `npx expo install --check`                  | “Dependencies are up to date”                                                                     |
| `npx expo-doctor`                           | 20 of 20                                                                                          |
| Workflow file                               | Parses; every `npm run` script exists; Prettier passes                                            |
| Letter case of 284 local imports            | All match the files, so Linux can resolve them                                                    |
| Lockfile                                    | Lists the Linux x64 builds, including `@supabase/cli-linux-x64`                                   |
| Local database job                          | **Not run:** Docker is not installed on this PC. Note 08 ran these commands in a Linux workspace. |

## 4. Using it

Commit and push `.github/workflows/checks.yml`; the run appears under the repository’s **Actions** tab. GitHub-hosted Linux runners are free for public repositories. A private repository draws on the account’s monthly free minutes; check the account’s billing settings before relying on more (D35).

## 5. First GitHub run

Run 52248635243 on pull request 1, December 28, 2026; all three jobs passed on the first attempt.

| Job                          | Time       | Result                                                                              |
| ---------------------------- | ---------- | ----------------------------------------------------------------------------------- |
| Types, lint, format and Jest | 6 min 6 s  | Passed                                                                              |
| Expo package alignment       | 54 s       | Passed                                                                              |
| Local database and API       | 1 min 36 s | 8 files, 966 database tests; lint and advisors found no issues; 20 of 20 API checks |
