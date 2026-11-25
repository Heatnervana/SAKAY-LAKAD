# Sakay Lakad: step-by-step setup log

User requirement D36 in [decisions](decisions.md): document how the project is set up while doing the work, so the steps can be understood and repeated.

## Current status

Implementation started on 2026-11-17 under D37. The local app supports search, sample destinations, step-by-step Demo Falls directions, and guest SQLite saves. The [README](../README.md) explains how to run the preview. Native launch and airplane-mode acceptance still need the Android toolchain and firmware virtualization. Deployment spending is deferred under [local project scope](project-mode.md).

Run setup commands from the project root, the folder containing `package.json`.

## Completed setup stages

1. [Environment inspection and Expo baseline](setup/01-environment.md).
2. [Dependencies, configuration and first app screens](setup/02-app-shell.md).
3. [Verification results](setup/03-verification.md).
4. [Demo directions, SQLite saves and offline browser check](setup/05-offline-traveler-demo.md).

Follow the [pending Android emulator steps](setup/04-android-emulator.md) for the first native launch and offline acceptance test.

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
