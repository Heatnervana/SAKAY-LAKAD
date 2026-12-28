# I00: native foundation

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: in progress under D37 · See [setup evidence](../setup-log.md). The source shell exists; native launch passed on the Android emulator on 2026-12-22 ([note 29](../setup/29-android-native-run.md)). Sandbox probes passed ([note 34](../setup/34-native-security-probes.md)), and drafts are encrypted with SQLCipher and a SecureStore key ([note 36](../setup/36-encrypted-drafts.md)). The development-only [probe screen](../setup/37-native-probe-screen.md) passed its SQLCipher, session-size and interrupted-write probes and is left out of release builds ([note 38](../setup/38-release-without-probes.md)). Queries follow the device’s network and focus ([note 39](../setup/39-online-focus-state.md)); Auth refresh waits for sign-in. The [CI workflow](../setup/41-ci-workflow.md) passed its first GitHub run. I00 is not complete.

**Goal:** Open the same app shell on Android and iOS and establish that its native modules work before building features.

## Planned files

Create root `package.json`, `package-lock.json`, `app.config.ts`, `eas.json`, `tsconfig.json`, `eslint.config.js`, `jest.config.js`, `.gitignore` and `README.md`. Add `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, tab entry files `index.tsx`, `saved.tsx`, `profile.tsx`, `src/bootstrap/config.ts`, `src/bootstrap/providers.tsx`, and `src/shared/ui/theme.ts`.

Native adapters begin in `src/platform/sqlite.ts`, `secure-session.ts` and `connectivity.ts`. Put disposable native probes in `tests/native/readiness.tsx`; exclude them from distributable builds. Add `.github/workflows/checks.yml` and `supabase/config.toml` only with their runnable checks.

## Tasks

- [x] Inspect Git status and preserve existing files. Check Node/npm, Android SDK/JDK, Docker/Supabase CLI, Maestro and macOS/iOS access. Record exact versions and unavailable tools. Recheck official compatibility before installing the [proposed dependencies](../architecture/dependencies.md); never suppress peer errors.
- [x] Scaffold Expo Router with strict TypeScript and the existing folder convention. Define package entry, scripts, aliases and lockfile. Install shell packages and configure its plugins, local app identity and secret exclusions. Later native probes and environment identities remain deferred.
- [ ] Add Explore/Saved/Profile navigation, safe-area providers, bundled fonts, semantic themes and externalized strings. Show a clear demonstration environment. Connect network/app-state lifecycle without making Saved depend on authentication or network initialization.
- [ ] Build Android/iOS development clients. Render bundled synthetic map geometry; verify SQLCipher runtime/unreadable private files, public SQLite restart, large session persistence and interrupted SecureStore writes. Exercise refresh using isolated local Auth identities. Treat licensed hosted tiles as a separate I02/provider check.
- [ ] Define type, lint, format and Jest scripts from [AGENTS.md](../../AGENTS.md). Add one meaningful navigation/accessibility interaction check. Configure applicable CI jobs with synthetic fixtures and no production secrets. Record unavailable infrastructure as blocked, never passed.

## Definition of Done

The local Android client launches; back/tab navigation and fonts work. Expo dependency/doctor checks, strict types, lint, format and the interaction check pass. Native encryption/session/restart probes have actual device/emulator evidence; mocks cannot satisfy them. Add iOS evidence when existing access allows. No privileged credential or probe route appears in a distributable configuration.

Run `npx expo install --check`, `npx expo-doctor`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test -- --runInBand`. Build using the development commands in AGENTS.md. Record installed build identity and probe results.

If iOS access is unavailable, record that release evidence as deferred and continue to I01 after the local Android checks pass. Keep the native architecture; no paid hardware, runner or store enrollment is needed to advance the local project under D35.
