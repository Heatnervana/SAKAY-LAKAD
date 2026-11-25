# Implementation decisions

Continues [D01–D36](decisions.md). U = user-confirmed; P = implementation proposal; E = observed evidence.

- D37 [U] User authorized starting app implementation: “can we start building ?” Retain D35 no deployment spending and D36 step-by-step documentation.
- D38 [E] Initial tool check found Node 24.18.0, npm 11.16.0 and Git. Java, Android SDK, Docker and Maestro were absent from PATH and checked standard locations. Native execution remains unverified; continue available local setup/checks.
- D39 [E] The repository has no initial commit. Use `codex/native-foundation` in the existing workspace; preserve untracked planning files. A worktree cannot provide the existing uncommitted baseline.
- D40 [U] Test with an Android emulator on this PC. Read-only checks found approximately 8 GB RAM and Intel VT-x disabled in firmware; emulator launch remains pending that prerequisite and toolchain installation.
- D41 [U] Audit the affected area before every implementation, change, or new folder. Clean up confirmed dead code and stale artifacts and verify the result. See the [project guide](../AGENTS.md#pre-change-audit-and-cleanup-d41) for the workflow.
