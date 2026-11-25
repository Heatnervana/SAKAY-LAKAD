# Indexes, migrations and synthetic verification

Proposal D28; supports the [database model](../03-database.md). Names below describe planned migrations, not existing runnable files.

## Index plan

| Workload | Index/constraint |
| --- | --- |
| Stable identities | UUID/composite PKs from both model documents; unique revision `(place_id,id)` and `(place_id,revision_no)`, route `(place_id,id)`, media `(place_id,id)`. |
| Current publication | `places(published_revision_id)` where nonnull; `(status,id)` for listing pagination. |
| Location/search | GiST on revision location; GIN on a generated `to_tsvector('simple', name/description/area)` vector; B-tree `(municipality_code,category,id)`. |
| Routes and children | Route-version PK `(revision_id,route_id)`, history index `(route_id,revision_id)`; leg PK `(revision_id,route_id,sequence)`; child revision FKs indexed. |
| Moderation | Workflow `(status,submitted_at,revision_id)`; unique `place_id` where status in draft/submitted. Claims `(status,submitted_at,id)`; reports `(status,created_at,id)`. |
| Authorization | Member `(user_id,place_id)` where not revoked; role `(user_id,role)`; intake creator/place; report reporter/time and privacy subject/time. |
| Media | Unique original/derivative paths when nonnull; photos `(revision_id,display_order)` unique and `asset_id` indexed; asset `(state,expires_at)`. |
| Operations | Dedup and quota composite PKs; expiry indexes for bounded cleanup; audit `(resource_type,resource_id,created_at)`; tombstone `(removed_at,route_id)`. |

Index referencing FK columns not already covered by a suitable leading-column index. Do not claim measured performance yet. For geography radius filters use index-aware `ST_DWithin`; bound radius, viewport, result count and pagination. [PostGIS indexing](https://postgis.net/workshops/postgis-intro/indexing.html).

Duplicate detection compares normalized names, municipality and proximity; return candidates for review, never auto-merge distinct businesses or public attractions.

## Migration sequence

1. `001_schemas_extensions`: `app`, `private`, `api`; install PostGIS in the selected extension schema; revoke broad defaults. Record actual hosted Postgres/PostGIS versions.
2. `002_identity_content`: tables, checks, keys and indexes. Create places with nullable publication pointers; add composite pointer FK after revisions exist. Enable RLS before grants.
3. `003_control_operations`: workflow, authority, claims/reports, media, privacy, quotas/idempotency and audit tables; add their FKs and deny-by-default RLS.
4. `004_access_contracts`: private predicates, SELECT policies, unexposed invoker views and bounded RPC grants. [Phase 4](../04-backend.md) defines contracts; require grant/policy tests before exposing endpoints.
5. `005_storage_rules`: private bucket configuration, object policies, reservation/signing integration and cleanup permissions.
6. `006_synthetic_seed`: local/staging fixture loader guarded against production; use test Auth identities provisioned through supported local Auth setup.
7. `007_privacy_controls`: Phase 6 request states, consent evidence, admin-only grants, deletion freeze, retention jobs and restore-ledger integration; test interruption and access denial.

Keep migrations immutable after application. Add compatible columns/contracts first, backfill in bounded batches, then enforce constraints; destructive contraction waits until old clients no longer depend on it. Verify empty-database creation and upgrade paths. Roll back failed transactional DDL; repair applied changes with forward migrations. Storage objects require separate backup/cleanup procedures.

## Seed and verification matrix

Use deterministic IDs, fictional names prefixed `DEMO`, illustrative coordinates, fake contact domains and synthetic timestamps; never label them field-verified. Include two unrelated owners, one authorized desk, a revoked member and moderators with/without MFA.

Fixtures cover: published place plus pending revision; rejected claim; public natural attraction; separate commute/vehicle/return routes; unknown/free/mixed-basis fares; missing waits; seasonal closure; removed route; quarantined/ready photos; retry keys and conflicting versions. Include AC03's calculation fixture.

For every table/operation test anon, owner, other owner, desk, revoked member and moderator. Verify child-parent mismatch denial, private-field/join leakage, role/status tampering, direct-write denial, upload quota bypass, duplicate retries, atomic publish failure and stale-base rejection. Tests run against real local PostgreSQL/Supabase, then staging; include query-plan checks on larger synthetic data. None have run during this planning phase.
