# Sakay Lakad: Phase 9 implementation roadmap

Proposal D34 in [decisions](decisions.md). **I00 and I01 are in progress.** The shell, fictional directions, and guest SQLite save flow are implemented. Native launch and the cold offline restart passed on the Android emulator on 2026-12-22 ([note 29](setup/29-android-native-run.md)); native probes remain pending. I02–I08 are planned; the [local screens plan](roadmap/02-local-screens.md) builds their screens on sample data first. See [setup evidence](setup-log.md).

> For implementation: use `superpowers:executing-plans` inline, one slice at a time. The checkboxes in supporting files track work only after implementation approval.

**Goal:** Build a local native project demonstrating discovery, offline directions and reviewed contributions. D35's [zero-spend project scope](project-mode.md) overrides paid/deployment prerequisites below.

**Architecture:** One Expo app with feature modules, shared contracts and Supabase. SQLite owns saved directions; encrypted private drafts and secure sessions remain separate.

**Stack:** The [confirmed native technology](sakay-lakad-mobile-prompt.md#fixed-technology), subject to [dependency verification](architecture/dependencies.md).

## Build sequence

Run commands from the project root. I00–I07 deliver local synthetic demonstrations. Continue on available hardware while tracking deferred iOS/hosted evidence separately. I08 is future work, outside the current project goal.

| Slice | Demonstrable result | Depends on |
| --- | --- | --- |
| [I00 Foundation](roadmap/00-foundation.md) | Local Android client, navigation and native checks; iOS when existing access permits. | Implementation approval |
| [I01 Offline traveler demo](roadmap/01-traveler-demo.md) | Sample destination → directions → save → offline restart. | I00 |
| [I02 Connected discovery](roadmap/02-discovery.md) | Published records from bounded backend reads, search/map and manual update checks. | I01 |
| [I03 Account and authority](roadmap/03-accounts.md) | Secure sign-in, profile and pending management claims. | I02 |
| [I04 Contribution drafts](roadmap/04-contributions.md) | Encrypted resumable editor, preview and reliable submission. | I03 |
| [I05 Photos](roadmap/05-media.md) | Private upload → sanitized derivative → usable listing image. | I04 |
| [I06 Review and reports](roadmap/06-review.md) | Independent approval publishes atomically; corrections enter review. | I05 |
| [I07 Rights and recovery](roadmap/07-privacy-recovery.md) | Verified rights requests, cleanup and restoration without resurrecting erased data. | I06 |
| [I08 Pilot release](roadmap/08-pilot.md) | Deferred public deployment and store release. | Future user request + release gates |

## Acceptance ownership

| Criterion | Implementation slices | Final evidence |
| --- | --- | --- |
| AC01 Discovery | I01–I02 | I08 |
| AC02 Directions | I01–I02, I04 | I08 |
| AC03 Summaries | I01–I02, I04 | I08 |
| AC04 Offline | I00–I02 | I08 |
| AC05 Recovery | I02–I04, I06–I07 | I08 |
| AC06 Publication | I02–I06 | I08 |
| AC07 Privacy | I00, I03–I08 | I08 |
| AC08 Accessibility | Every user-facing slice | I08 |

The [Phase 7 matrix](07-testing.md) supplies assertions. Record local passes separately from deferred release evidence; the final-evidence column describes a future public pilot.

## Execution and completion

Follow the [handoff](roadmap/handoff.md) for commands, evidence and unresolved decisions. Implement critical rules with failing behavioral assertions first; use native checks for native boundaries. Finish relevant checks and record a working demonstration before advancing. Add regression evidence when correcting failures; avoid tests for trivial wrappers.

I00 establishes available local tooling. Unavailable paid/cloud/iOS infrastructure does not block local slices under D35; failing implemented local behavior does. No deployment purchases or dates are implied.

Planning Phases 0–9 are documented. Complete **native verification and the offline traveler acceptance test** before moving to connected discovery. The [project guide](../AGENTS.md) records local implementation authorization and the no-spend constraint.
