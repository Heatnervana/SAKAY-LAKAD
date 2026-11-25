# 01 — Environment and Expo baseline

Executed 2026-11-17 in PowerShell from the project root.

## 1. Inspect before changing files

Read `AGENTS.md`, decisions, specification, architecture and I00. Inspected the user-supplied design reference. Ran `git status --short`, `git log -1`, `node --version`, `npm.cmd --version` and tool/path checks.

Observed Node **24.18.0**, npm **11.16.0**, Git, and no initial commit. Android SDK, Java, Docker and Maestro were absent from PATH and checked standard installation paths. No app existed.

Created the branch with `git switch -c codex/native-foundation`. The first sandboxed attempt could not write `.git/HEAD.lock`; the approved retry succeeded. Preserved all existing planning documents. An additional worktree would not contain this uncommitted baseline.

## 2. Select the current native baseline

Checked official [Expo compatibility](https://docs.expo.dev/versions/latest/) and [project setup](https://docs.expo.dev/get-started/create-a-project/). The installed Node meets the SDK minimum; no machine-wide Node change was needed.

The sandboxed npm registry request failed with EACCES. Repeated with approved network access:

```powershell
npm.cmd view expo dist-tags --json --fetch-timeout=20000 --fetch-retries=0 --cache .npm-cache
npm.cmd exec --yes --cache .npm-cache -- create-expo-app@latest .tools/scaffold --template blank-typescript@sdk-58 --no-install
```

The temporary scaffold preserved root documentation. Its core versions were Expo **58.0.25**, React Native **0.88.1**, React **19.3.0**, TypeScript **6.0.3** and React types **19.3.0**. Copied the configuration intent, not the template's agent instructions.

## 3. Initialize the actual root project

Created `package.json`, strict `tsconfig.json`, `.gitignore` and `.npmrc`; configured Expo Router as the entry. npm cache stays in the ignored `.npm-cache` directory. Native generated directories, credentials, local environment files and build outputs are ignored.

```powershell
npm.cmd install --fetch-timeout=30000 --fetch-retries=1
```

Result: 453 packages added; `package-lock.json` created. Initial audit reported three moderate findings; investigate against the final dependency tree rather than applying a breaking `--force` update. No backend credentials, cloud project or deployment were created.

## 4. Inspect emulator prerequisites

User selected **an emulator on this PC**. Read-only `Get-CimInstance` checks found Windows 10 Pro 22H2, Intel i7-6700, approximately 8 GB RAM and sufficient disk space. `VirtualizationFirmwareEnabled` was **False**; `HypervisorPresent` was False. Checking Windows optional features required administrator elevation and did not complete.

No firmware, Windows feature or restart action was performed. An accelerated Android emulator requires Intel VT-x enabled in BIOS and Windows Hypervisor Platform; see [Android's acceleration guide](https://developer.android.com/studio/run/emulator-acceleration). Native launch remains pending. JavaScript checks can proceed locally.
