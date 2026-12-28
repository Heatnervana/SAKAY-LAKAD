# Sakay Lakad: step-by-step setup log

User requirement D36 in [decisions](decisions.md): record setup steps as they happen.

## Current status

Implementation started on 2026-11-17 under D37. The local app supports search, seven sample destinations with fare, time and effort summaries, prices and offers, step-by-step directions, and guest SQLite saves. A contributor can draft a listing on the device and preview it unpublished. The [README](../README.md) explains running it. Checks passed on Windows on 2026-12-22; the stage 06 and 07 walks on 2026-12-21. The Android release build passed its airplane-mode test on 2026-12-22. Deployment spending is deferred under [local project scope](project-mode.md).

Under D42 the agent changes local files only. The user commits manually. Under D45 and D46 the Supabase backend is being built in the agent’s cloud workspace first. Its database, access rules, public reads, member accounts, place claims, online drafts and Demo seed are in `supabase/` and pass their tests there. They have not run on this PC. The app keeps its on-device data until the user chooses where the backend runs.

## Completed setup stages

1. [Environment inspection and Expo baseline](setup/01-environment.md).
2. [Dependencies, configuration and first screens](setup/02-app-shell.md).
3. [Verification results](setup/03-verification.md).
4. [Demo directions, SQLite saves and offline browser check](setup/05-offline-traveler-demo.md).
5. [Traveler screens on sample data](setup/06-traveler-screens.md).
6. [List your place drafts](setup/07-listing-drafts.md).
7. [Backend foundation](setup/08-backend-foundation.md).
8. [Accounts, new places and management claims](setup/09-accounts-claims.md).
9. [Online drafts: open, save, discard and submit](setup/10-online-drafts.md).
10. [Checks rerun on Windows](setup/11-windows-recheck.md).
11. [Browser walks on Windows](setup/12-windows-browser-walks.md).
12. [Selected and ticked state on the web](setup/13-web-control-state.md).
13. [Problem links reach their field](setup/14-problem-link-focus.md).
14. [Way back after a reload](setup/15-back-after-reload.md).
15. [Saved state after a reload](setup/16-saved-after-reload.md).
16. [Isolation headers everywhere](setup/17-isolation-on-root.md).
17. [Icon and edge contrast](setup/18-icon-contrast.md).
18. [Browser walks after the fixes](setup/19-walks-after-fixes.md).
19. [Field help and errors on the web](setup/20-field-descriptions.md).
20. [Back label names the tab](setup/21-back-label.md).
21. [No stray query going back](setup/22-stray-queries.md).
22. [Step ticks survive a reload](setup/23-step-ticks.md).
23. [Choice help reaches its chips](setup/24-choice-descriptions.md).
24. [Section problems reach buttons](setup/25-section-hints.md).
25. [Walks after notes 20–25](setup/26-walks-again.md).
26. [Android toolchain and release build](setup/27-android-toolchain.md).
27. [Swarm run](setup/28-swarm-run.md), [results](setup/31-swarm-results.md), [choices](setup/33-swarm-choices.md), [reviews](setup/35-swarm-reviews.md).
28. Android: [native run, offline](setup/29-android-native-run.md), [Metro](setup/30-metro-dev-client.md), [Expo update](setup/32-expo-patch-update.md), [security probes](setup/34-native-security-probes.md), [encrypted drafts](setup/36-encrypted-drafts.md), [probes](setup/37-native-probe-screen.md), [release](setup/38-release-without-probes.md), [lifecycle](setup/39-online-focus-state.md), [patches](setup/40-expo-patch-update-2.md).
29. [CI workflow](setup/41-ci-workflow.md).
30. [MacBook setup, planned](setup/42-macbook-setup.md).

[Emulator steps](setup/04-android-emulator.md) repeat the native checks.

## What each completed step will record

1. **Purpose and prerequisites:** what the step achieves, required tools and what was already available.
2. **Exact action:** commands in execution order, working directory, relevant tool/package versions and any manual configuration.
3. **Files and settings:** which files were created or changed, the important settings and why they were chosen.
4. **Result:** what appeared or changed, with verification commands and observed outcomes. Label failed, blocked and deferred checks accurately.
5. **Problems and fixes:** the error, its cause when established, the correction and the successful retry. Keep useful failed attempts distinguishable from the final reproducible steps.
6. **How to use it:** how to start, stop and rerun the app or tests, what should appear, and remaining limitations.

Explain commands in plain language and retain exact paths where needed. Record credential names/setup locations without their values. Avoid copying private data into examples or logs.

## Keeping the guide useful

Update notes immediately after each setup/build milestone. Describe executed work rather than presenting planned commands as completed steps. Document later corrections without silently erasing the earlier result.

As the log grows, link numbered stage notes under `docs/setup/` from this index, keeping individual documents within the project's size limit. Include environment setup, Expo scaffolding, navigation/screens, local backend/storage, offline behavior and testing as each is actually implemented.

The [implementation roadmap](09-roadmap.md) remains the plan; this log will be the record of what was done.
