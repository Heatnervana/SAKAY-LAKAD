# I02: connected discovery and saved-route updates

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: in progress · Dependency: I01. The database part was built on 2026-11-27; see [setup note 08](../setup/08-backend-foundation.md).

**Goal:** Browse real backend publications and explicitly refresh saved directions without exposing unpublished records.

## Planned files

Create `supabase/migrations/001_schemas_extensions.sql` through `005_storage_rules.sql` using the [migration specification](../database/migrations-seeds.md). Keep fixtures in `supabase/seed.sql` with a production guard.

Add `supabase/functions/public-v1/index.ts`, shared public contracts, `supabase/tests/database/access.test.sql`, `tests/api/public.test.mjs`, `scripts/test-migrations.mjs`, `src/platform/supabase.ts`, `src/features/explore/presentation/explore-screen.tsx`, `src/features/places/data/place-repository.ts`, and `src/features/saved/domain/check-updates.ts`. Extend `.maestro/traveler-demo.yaml` and add `.maestro/saved-updates.yaml`.

## Tasks

- [x] Build schema, same-place keys, indexes, revision model and deny-by-default grants/RLS. Keep client mutation grants disabled until their implementing slice passes. Load deterministic fictional identities/publications into disposable local/staging data only. Done except seeded identities, which arrive with accounts.
- [ ] Implement bounded published reads, stable pagination, response allowlists, public snapshot consistency and route tombstones. Enforce validation/quotas through Edge and direct RPC. Reuse the summary contract; check app/Edge compilation and fixture parity. Direct RPC and the shared read contracts are done; Edge, the app/Edge compile check and parity remain.
- [ ] Connect search, categories and map/list state with cancellation. Add optional foreground Near me and manual area selection; denial must remain usable. Integrate licensed styles, attribution, permitted cache limits and tile failure fallback under [provider conditions](../deployment/providers.md).
- [ ] Replace the demo repository with the backend adapter for connected builds. Add explicit selected-route update checks, changed/closed/removed notices, user choice and atomic replacement. Reconnection alone must not transmit saved IDs. The pure update-check rules are done; the adapter, the call, storage and notices remain.
- [ ] Define `test:api`, `test:contracts` and `test:migrations` using the [handoff contracts](handoff.md). Exercise empty/upgrade schemas, public/hidden ID behavior and maximum response sizes on synthetic fixtures. `test:api` exists with public and account checks; the other two remain.

## Definition of Done

Search/category changes produce matching cards/pins; manual area and list fallback work. Public callers see only the committed publication. Native saves work with actual server responses; accepted refresh is atomic and declined refresh preserves the labeled saved copy. Provider denial never blocks offline text.

Run `npx supabase test db`, `npm run test:api`, `npm run test:contracts`, `npm run test:migrations`, common checks and the two Maestro flows. Require B01/B03/B04/B11 read-scope evidence, C01/C02, N01–N05 and S01 collection boundaries on both platforms.

For the current project, local Supabase and bundled synthetic map geometry establish the local demonstration. Record live tiles/hosted integration as deferred and continue without purchasing a provider plan. A synthetic renderer cannot prove real basemap coverage. I02 introduces no public contribution writes or production personal-data collection.
