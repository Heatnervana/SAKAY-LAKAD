# Sakay Lakad contributor guide

## Status and scope

- Implementation authorized by the user (D37). Build the local native app incrementally under the roadmap; deployment remains deferred.
- D42: never run `git commit` or `git push`. Change local files only; the user commits manually. A working local app comes first.
- D35: local project first, no deployment spending; follow `docs/project-mode.md`. Defer paid services and unavailable iOS/cloud checks without blocking local development or claiming release readiness.
- Read the named phase and relevant requirements; avoid repository-wide scans.
- Start with `docs/decisions.md`, `docs/01-spec.md` and `docs/02-architecture.md` when relevant.
- Respect U/R/A/P/S decision status; proposals are not accepted user decisions.
- Keep each planning document below 600 words and this file below 80 lines.
- Record decisions once in `docs/decisions.md`; link supporting detail.
- D36: update `docs/setup-log.md` as work happens: actual commands, versions, changed files, problems/fixes, verification and run instructions. Redact credentials; separate completed steps from planned work.

## Pre-change audit and cleanup (D41)

- Before each implementation or edit, including creating a folder, check Git status and inspect the affected files and neighboring directories for dead code, duplicates, stale artifacts, and existing code you can reuse.
- Verify references before removing or moving anything. Check imports, Expo Router discovery, scripts, tests, and configuration as applicable. Preserve user changes and keep unrelated cleanup out of scope.
- Remove confirmed leftovers in the affected area before adding new code. Create folders only for files needed by the current change. Keep generated outputs ignored.
- Review the resulting diff and file list, run the relevant checks, and record any meaningful cleanup in `docs/setup-log.md`.

## Proposed folder map

- `src/app/`: Expo Router entries/layouts only; no tests or utilities here.
- `src/bootstrap/`: config, providers, lifecycle and concrete adapter wiring.
- `src/features/<feature>/{presentation,domain,data}/`: screens/hooks, pure rules/ports, adapters.
- `src/platform/`: Supabase, SQLite, secure sessions and connectivity.
- `src/shared/`: UI, StyleSheet tokens, strings and errors.
- `supabase/`: migrations, functions, synthetic seeds and policy tests.
- `supabase/functions/_shared/contracts/`: portable Zod contracts shared with the app.
- `assets/`, `.maestro/`, `.github/workflows/`: media, native E2E, CI.

## Development commands

Create scripts during scaffolding before invoking them; document verified commands in README.md and the setup log.

| Purpose | Command |
| --- | --- |
| Install locked dependencies | `npm ci` after a lockfile exists |
| Start development client | `npx expo start --dev-client` |
| Check native package alignment | `npx expo install --check` and `npx expo-doctor` |
| Strict types | `npm run typecheck` (route types, then `tsc --noEmit`) |
| Lint/format | `npm run lint` (`expo lint`); `npm run format:check` (`prettier --check .`) |
| Unit/component tests | `npm test -- --runInBand` (Jest with `jest-expo`) |
| Local backend | `npm run db:start` with a local Docker runtime; `npm run db:reset` reloads migrations and seed |
| Database tests and lint | `npm run db:test`; `npm run db:lint` against local synthetic data |
| API checks over HTTP | `npm run test:api` against the running local backend only |
| Native journeys | `maestro test .maestro` with a running target device/emulator |
| Local Android binary | `npx expo run:android` after scaffolding/toolchain setup |
| Other native builds | Use existing no-cost access only; cloud/store distribution is deferred under D35 |

## Conventions and boundaries

- Use strict TypeScript, kebab-case files, PascalCase types/components and camelCase functions.
- Preserve Expo Router filenames; colocate `.test.ts(x)` beside implementation outside `src/app/`.
- Domain imports no React/native/backend SDKs; data adapters implement domain interfaces.
- Screens use feature hooks/use cases, never raw SQL or Supabase clients.
- Use `@/` for `src/`; `@contracts/` for shared contracts; keep shared contracts platform-free.
- Map database snake_case at data boundaries; use integer centavos and explicit unknowns.
- Use TanStack Query for server state; Zustand only for shared UI state.
- Keep session secrets and private data out of public caches, logs and client credentials.
- Enforce authorization, roles, quotas and transitions server-side; hidden UI grants no permission.
- Validate external input/snapshots; parameterize SQL; preserve valid snapshots on failure.
- Follow `docs/architecture/local-data.md` for offline saves, private drafts and retries.
- Follow `docs/architecture/dependencies.md` before package/native changes; rebuild development clients.
- Use StyleSheet/shared semantic tokens, externalized strings and accessible native controls.
- Use synthetic fixtures; do not invent published fares, locations, safety or verification claims.
- Add meaningful tests for calculations, authorization and synchronization; verify native flows on both platforms.
- Local scaffolding and dependency installation are authorized. Do not deploy, activate paid services or commit secrets.
