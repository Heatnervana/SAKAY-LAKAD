# Implementation handoff and open gates

Proposal D34. D37 authorized implementation. I00 now has app source, a package manifest/lockfile, configuration and tests; see the [setup log](../setup-log.md). Migrations and native persistence remain pending.

D35's [local project mode](../project-mode.md) controls current work: no deployment spending, Android first on existing hardware, and deferred iOS/hosted release evidence.

## Starting point

Continue I00 from the project root. Preserve existing documents and user changes. The user selected an Android emulator. On the original development PC, firmware virtualization was disabled and the Android toolchain was absent. Use synthetic data. Verify native compatibility on the emulator.

The [project guide](../../AGENTS.md) now records D37's implementation authorization. No additional design interview or implementation approval is required for this local scope.

## Future script contracts

Create these scripts before invoking them; they supplement AGENTS.md.

| Script | Definition and successful outcome |
| --- | --- |
| `test:api` | `node --test tests/api/*.test.mjs`; exercise real local Auth, Edge and RPC endpoints with isolated synthetic callers. Fail on missing required service/configuration. |
| `test:contracts` | Jest contract fixtures plus a pinned Deno check of shared contracts/Edge entry points; matching app/server bounds and calculations, both compilation targets pass. |
| `test:migrations` | `node scripts/test-migrations.mjs`; disposable empty and populated previous-schema upgrades, then grants/integrity checks. Refuse production targets. |
| `test:native` | `maestro test .maestro`; installed Android/iOS binaries with state preserved across restart cases. Explicitly select platform/device and record each result. |

Pin exact command details and fixture bootstrap in the implementing slice. Ordinary common checks are locked install, typecheck, lint, format and meaningful Jest tests. A missing tool, empty suite or skipped platform is not success. Apply [CI change-scope rules](../testing/ci-gates.md); before a journey exists, record that gate as unavailable rather than claiming it passed.

## Decisions and prerequisites by deadline

| Deadline | Required resolution |
| --- | --- |
| I00 local completion | Compatible native packages and Android toolchain; record unavailable iOS evidence as deferred. |
| Future hosted integration | User chooses deployment; verify ownership, provider terms, isolation and any spending separately. |
| Before real testers/data | Controller/privacy contact, processor regions/retention, notices, secure SMTP and completed rights/security controls. |
| Before publication | Municipality, sources/fare dates/photo rights and independent reviewer. |
| Before release | Physical-device matrix, store identities/eligibility, measured recovery/performance, support coverage and final artifact approval. |

D33's store-binary-only pilot remains a future proposal. Keep OTA inactive during local development; settle delivery choices when deployment is requested. Paid services and I08 are deferred, not prerequisites for local progress.

## Evidence and reporting

Update the [step-by-step setup log](../setup-log.md) throughout implementation: explain actual commands, versions, file changes, failures/fixes, verification and how to run the result. Separate executed steps from plans and redact credentials.

For each completed slice record commit/artifact, relevant cases, commands, expected/actual result, device/network and restricted evidence links. Distinguish pass, fail, blocked and not-run. Demonstrate the new behavior and state remaining dependencies without inflating partial coverage into full acceptance.

Complete relevant checks once; repeat when changes or failures justify it. Keep production publication, provider purchases and notification actions separate from local implementation authority. Planning ends here; implementation starts with the concrete I00 result described in the roadmap.
