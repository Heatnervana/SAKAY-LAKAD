# CI/CD, migration and rollback sequence

Future deployment reference. [D35 project mode](../project-mode.md) defers paid services and hosted release checks; these are not prerequisites for the current local project.

Proposal D33. Execute only after implementation creates the scripts and [Phase 7 gates](../testing/ci-gates.md).

## Build and promote

1. Use a private operator-owned GitHub repository with a plan supporting private branch protection. Require applicable checks, block force pushes and apply rules to administrators. [GitHub availability](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).
2. Run JS/database/Android checks on Linux and iOS Simulator checks on macOS. Pin images, toolchains and action commits; cancel superseded PR jobs. Native jobs build simulator/emulator artifacts and execute the required journeys. EAS separately builds signed device/store candidates.
3. Run hosted integration on synthetic staging after trusted code review. Keep production credentials out of PR workflows. Restrict release access to the operator; private-environment reviewer features must be verified for the chosen GitHub plan.
4. Record a release manifest: source commit, lockfile, native runtime, app version/build numbers, hashes, schema/contracts, evidence and rollback candidate. Only the exact tested artifact proceeds to store beta/release; rebuilding invalidates artifact-specific evidence.

## Database and backend order

Follow [migrations 001–007](../database/migrations-seeds.md). Ensure production excludes synthetic fixtures. Validate project identity and take a verified recovery set before changes.

Expand schema/contracts first, deploy compatible backend behavior, backfill in bounded resumable batches, then distribute dependent app binaries. Record migration checksums and serialize deployment. Test old/new clients against new schema and previous backend code against expanded schema.

Do not delete old RPCs/fields while supported installed clients depend on them. Establish the supported version window before contraction; offline clients can return late. Block incompatible online writes with a clear upgrade message while keeping saved directions readable.

## Pilot app updates

Proposed pilot exception to the brief's EAS Update requirement: ship app-code changes through new signed binaries, deferring OTA activation. This is provisional, not a user-approved stack change. Explicitly disable remote updates; verify no update request during offline launch. [Expo update configuration](https://docs.expo.dev/versions/latest/sdk/updates/).

Signed Expo OTA delivery is deferred: provider code signing currently requires Production/Enterprise. [Code-signing availability](https://docs.expo.dev/eas-update/code-signing/). If later adopted, require fingerprint runtime compatibility, environment-separated channels, signed manifests, rollback tests and a revised budget. Native changes still require a new binary. [Runtime rules](https://docs.expo.dev/eas-update/runtime-versions/).

Run a closed pilot for at least seven days and collect successful browse/save/offline-restart evidence from at least five testers across both platforms. This product gate does not replace [store eligibility](distribution.md). No known privacy breach, lost draft/save, broken auth or critical crash may remain. Low report volume is not proof of reliability.

## Recovery choices

| Failure | Action |
| --- | --- |
| Compatible backend regression | Stop promotion; redeploy the previous verified function artifact after checking schema compatibility. |
| Applied schema defect | Prefer a forward repair; failed transactional DDL rolls back. A database restore requires the full [recovery procedure](recovery.md). |
| Installed app defect | Halt further rollout; publish corrected code as a higher-version binary. Users already updated need the fix; never downgrade their local databases or erase drafts. |
| Future OTA defect | Roll back only within a compatible runtime after local-schema checks. [Expo rollback behavior](https://docs.expo.dev/eas-update/rollbacks/). |

Observe server errors, store feedback and recovery queues daily during rollout. Record each promotion/hold decision; no deployment has been executed.
