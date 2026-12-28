# CI gates and evidence records

Proposal D32. `.github/workflows/checks.yml` runs the app, Expo and local database checks ([note 41](../setup/41-ci-workflow.md)); the other gates remain future contracts. Use [AGENTS.md](../../AGENTS.md) command contracts after implementation creates them. GitHub Actions remains the orchestrator; Phase 8 chooses build runners and cost controls.

Current D35 [project mode](../project-mode.md) runs applicable checks locally. Paid runners and unavailable iOS/hosted checks are deferred without blocking local milestones; record them separately, never as passing release evidence. Failing available checks still block affected work. The full matrix below applies before a future production release.

## Required gates

| Change/stage | Blocking evidence |
| --- | --- |
| Every PR | Relevant documentation/link checks, secret scan and changed-scope review. App changes additionally require locked install, formatting, lint, strict types, domain/component suites and shared-contract app/Edge compilation. |
| Backend/schema/contracts | Empty/upgrade migration paths, pgTAP and HTTP API/policy suites including B01–B11 affected cases; concurrency tests with separate callers. A passing owner/service-role query cannot stand in for RLS coverage. |
| App UI/state/storage/auth or shared response contracts | N01–N03 plus affected native recovery flows on both Android emulator and iOS simulator before merge; semantics/component regressions. |
| Native dependencies/config | Expo compatibility/doctor checks, newly built Android/iOS artifacts, maps/SQLite/SecureStore smoke and affected journeys. Never reuse an incompatible binary. |
| Release candidate | Entire acceptance matrix; physical-device/reader evidence, P01–P07 budgets, S01–S06, hosted capability expiry and restore/incident drills; exact distributable artifact checks. |

Documentation-only changes do not trigger native builds. Use a reliable change classifier; ambiguous scope runs the relevant gate. Required aggregate checks must distinguish “not applicable, justified” from missing/skipped/canceled jobs. A critical test failure blocks merge/release.

## Execution

Use Linux runners for JS/local Supabase and Android emulators; macOS/Xcode for iOS Simulator. Maestro needs an installed build; emulator Android APK and iOS simulator .app are separate from store artifacts. [Expo E2E artifact guidance](https://docs.expo.dev/eas/workflows/examples/e2e-tests). Record source/runtime/build identity so a later OTA or native change invalidates affected results.

Proposed future scripts supplement existing commands: `test:api` for local HTTP integration, `test:contracts` for shared fixtures/bundling, `test:migrations` for empty/upgrade checks and `test:native` for selected Maestro flows. Define their exact implementation in the relevant roadmap slice, not as already available commands.

Give every run isolated synthetic identities/storage namespaces and deterministic fixtures. Pin tool versions/actions, use least-privilege workflow tokens and protect deployment secrets. Untrusted PR code must not receive staging/service/signing secrets or execute in a privileged pull_request_target checkout. [GitHub secure workflow guidance](https://docs.github.com/en/actions/reference/security/secure-use).

## Failure and evidence policy

Capture one initial result. Retry only to diagnose an identified infrastructure issue; preserve the first failure and its cause. Do not rerun until green or hide a critical flow in quarantine. A noncritical flaky test needs a tracked owner, repair deadline and equivalent evidence before exclusion; it cannot satisfy a required gate while excluded.

For each case record ID, expected/actual result, pass/fail/blocked/not-run, commit, binary/runtime, schema/fixture version, device/OS/network, command, timestamps and redacted artifact links. Retain routine CI artifacts 14 days; necessary minimal release/security evidence follows Phase 6 retention. Restrict test logs/screenshots; never publish tokens or private sample payloads.

Release requires every applicable AC linked to fresh evidence and no unresolved high-risk finding. Manual accessibility/legal/restore checks remain explicit gates; a green build badge does not complete them. No tests or performance budgets are reported as passed during this planning phase.
