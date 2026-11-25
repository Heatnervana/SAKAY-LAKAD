# Offline, quality and delivery requirements

## Offline contract

- A user explicitly saves a route; show progress, size, completion and removal controls.
- Persist a versioned snapshot containing all required legs, landmarks, coordinates, prices/bases, summaries, revision and update dates. Optional photos must not block text directions.
- A completed save must reopen after force-close/restart in airplane mode, without login, network requests or map tiles.
- Commit snapshots atomically. Interrupted saves must not appear complete; preserve the previous valid revision during refresh.
- Label offline/stale data and its last synchronization time. Never imply that an offline route’s availability or safety was checked live.
- Separate selected route/origin from GPS position. Location denial must not break saved directions.
- Check for closures, removed routes and updates when connected; refresh atomically and surface material changes.
- Persist owner drafts separately; queue authorized writes with idempotency, bounded backoff and visible status. Revalidate auth on retry; never auto-publish.
- Resolve conflicting revisions explicitly; do not overwrite newer owner/admin changes silently.
- Define cache size limits, eviction, SQLite migrations and logout/account-deletion behavior. Distinguish public saved routes from private drafts and secrets.
- Treat public route snapshots and private local data differently; minimize private persistence and specify verified encryption/key handling where required.

[Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) and [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) document relevant storage limitations.

## Maps and performance

- Native MapLibre requires an [Expo development build](https://maplibre.org/maplibre-react-native/docs/setup/expo/).
- Separate OSM data licensing from tile-hosting permission. Retain attribution and verify production-provider terms, quotas and costs.
- Offline text directions are mandatory. Offline basemaps are optional and require explicit provider permission; do not bulk-download standard OSM tiles ([policy](https://operations.osmfoundation.org/policies/tiles/)).
- Use bounded viewport queries, PostGIS indexes, clustering, request cancellation, pagination, image resizing and lazy loading.
- Define measurable budgets for cold launch, saved-route opening, search responsiveness, download size, memory and mobile data. State test device/network conditions.
- Measure on a modest Android device and an iPhone; avoid unexplained performance claims.

## Verification

| Layer | Critical checks |
|---|---|
| Domain | Mixed fare bases, unknown values, time sums, hardest-leg effort, ordering, freshness |
| Database/API | RLS by role/operation, cross-owner denial, unauthenticated writes, rejected payloads, atomic publishing |
| Components | Screen-reader labels, text scaling, theme contrast, validation, unavailable-route states |
| Native E2E | Discover → route → save → restart offline; permission denial; owner draft → submit → moderation |
| Failure/recovery | Connectivity loss, duplicate retries, expired sessions, corrupt/old snapshots, upload interruption, conflicts |

Use TDD for critical calculations, policy boundaries and synchronization rules. Prefer meaningful behavior tests over brittle snapshots or arbitrary coverage targets.

## Delivery and operations

- Keep development, staging and production isolated; use synthetic staging data and environment-specific credentials.
- CI gates: formatting/lint, strict types, critical tests, database policy tests, migration checks and secret/dependency scans.
- Sequence backward-compatible database/API changes before mobile releases; older installed clients must keep working.
- Document EAS runtime compatibility, preview channels, staged rollout and rollback. Native changes require a compatible binary; OTA is not a database rollback.
- Estimate free-tier limits separately from unavoidable store accounts, domains, maps, email, backups and scale costs; verify current prices.
- Define database and Storage backups separately, restore drills, recovery objectives, crash monitoring and redacted logs.
- Release only with accepted design/accessibility checks, tested critical flows, resolved high-risk security findings, privacy controls, monitoring and recovery procedures.
