# Sakay Lakad: Phase 2 architecture

2026-11-17 · Proposed design; see D25–D27 in [decisions](decisions.md).

## Shape and packages

Use one Expo app with feature modules and Supabase. Put contributor/moderator screens in role-gated stacks within the app; enforce authorization on the backend. A monorepo or separate admin website would add deployment and maintenance work without serving the pilot scope.

Retain D21's stack. The [dependency review](architecture/dependencies.md) records proposed versions, native requirements and remaining verification. Use npm with one committed lockfile. Add folders and packages when their first feature needs them.

## Proposed folder map

| Path | Responsibility |
| --- | --- |
| `src/app/` | Expo Router entries/layouts only: `(tabs)` Explore/Saved/Profile, place/route stacks, contributor/moderator stacks, auth callback. |
| `src/bootstrap/` | Configuration validation, providers, repository wiring, session and connectivity lifecycle. |
| `src/features/<feature>/presentation/` | Screens, feature components, Query hooks; features: explore, places, routes, saved, contributions, moderation, account. |
| `src/features/<feature>/domain/` | Pure models, calculations, use cases and narrowly needed repository interfaces. |
| `src/features/<feature>/data/` | Supabase/SQLite adapters, DTO mapping, query keys and synchronization. |
| `src/platform/` | Supabase client, SQLite connections/migrations, secure session adapter and network integration. |
| `src/shared/` | Reused UI, StyleSheet tokens, localized strings and typed errors. |
| `supabase/` | Versioned migrations, synthetic seeds, functions and database policy tests. |
| `supabase/functions/_shared/contracts/` | Platform-free Zod request/response schemas; app imports via `@contracts/`, Edge functions via relative imports. |
| `assets/`, `.maestro/`, `.github/workflows/` | Bundled fonts/images, native journeys and CI. |

## Boundaries and data flow

Runtime flow: screen → use case → repository interface → data adapter → backend/local storage. Domain code imports neither React nor SDKs; adapters implement domain interfaces. Bootstrap supplies concrete adapters. Query hooks call use cases, never raw SQL/Supabase. Avoid generic repository classes or a dependency-injection framework.

Validate external responses, deep links and saved snapshots with Zod. Map database snake_case into domain camelCase at adapters. Backend validation, RLS, quotas and atomic RPCs remain authoritative; client calculations provide previews. Keep Deno-only imports outside shared contracts; pin their Zod dependency to the app's version.

Public discovery uses bounded, cancellable queries; explicit saves fetch a complete published revision, validate it, then commit locally. Saved screens read SQLite without waiting for authentication or network initialization. Contributor actions update private drafts/outbox; authenticated server transitions submit for review and publish atomically.

## State, caching and errors

TanStack Query owns in-memory server state; keys include environment, filters and user scope where private. Zustand holds only shared UI state such as filters, never sessions, drafts or server records. Prefer component state for local controls. SQLite owns saved snapshots and durable drafts/outbox; see [storage policy](architecture/local-data.md).

Use typed errors: validation, offline, unauthorized, forbidden, conflict, rate-limited, storage and unexpected. Preserve user input; offer actionable retry or reauthentication. Retry transient reads with bounded backoff; retry writes only through the idempotent outbox. Log correlation IDs and error codes without tokens, coordinates or draft payloads.

## Environments and conventions

Separate development, staging and production Supabase projects, app IDs, auth redirects, storage namespaces and EAS channels. Use synthetic nonproduction data. Validate configuration at startup; expose only public endpoint/publishable credentials. `EXPO_PUBLIC_*` values appear in client bundles. [Expo environment guidance](https://docs.expo.dev/guides/environment-variables/).

Use kebab-case files, PascalCase components/types, camelCase functions and colocated `.test.ts(x)` files outside `src/app/`. Keep route filenames compatible with Expo Router. [AGENTS.md](../AGENTS.md) defines commands and essential conventions. Phases 3–8 refine schemas, contracts, UI, security, tests and delivery.
