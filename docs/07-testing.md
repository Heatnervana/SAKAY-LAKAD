# Sakay Lakad: Phase 7 testing

2026-11-17 · Proposal D32 in [decisions](decisions.md). Test design only: no runnable test suites, device runs or performance measurements exist yet.

## Test pyramid and boundaries

Use many focused rule tests, fewer integration/component tests, and a small set of critical native journeys. Coverage follows behavior and risk; an arbitrary percentage or screenshot count is not an acceptance criterion.

| Layer | Tool and proof |
| --- | --- |
| Domain/contracts | Jest with deterministic fixtures: calculations, validation, dates, retry/conflict transitions and serialization. |
| Components | React Native Testing Library: accessible interaction, visible states, forms and route switching. Mock only external/native boundaries. |
| Database/API | Local Supabase/PostgreSQL/PostGIS, pgTAP and HTTP callers: grants/RLS, constraints, concurrency, transactions, Auth and Storage integration. |
| Native journeys | Maestro against installed Android/iOS builds: navigation, real persistence, restart, permissions and connectivity changes. |
| Release evidence | Physical devices, accessibility review, profiling, hosted-service checks and recovery/privacy drills. |

`jest-expo` mocks native Expo behavior; passing Jest tests cannot establish native encryption or restart behavior. [Expo test guidance](https://docs.expo.dev/develop/unit-testing/). Supabase supports SQL/pgTAP and client-based database testing. [Database testing](https://supabase.com/docs/guides/database/testing).

## Acceptance traceability

IDs below refer to concrete cases in the linked specifications.

| Acceptance | Required evidence |
| --- | --- |
| AC01 Discovery | C01, B04, N01, UX01: matching filters/pins/cards, cancellation, pagination, location denial and tile fallback. |
| AC02 Directions | D03–D06, C02, N02: origin/direction/variant coherence, essential leg details, unknowns and freshness. |
| AC03 Summaries | D01–D06: independently calculated expected results, app/server parity, exact bounds. |
| AC04 Offline | N03–N05, B11, P01: atomic save, cold offline restart, image independence, migration and capacity failures. |
| AC05 Recovery | D07, B05–B06, N05–N07: explicit update check, idempotency, frozen submission, auth pause and conflict handling. |
| AC06 Publication | B01–B03, B07, N07: authority, independent review, immutable ordinary revisions and atomic publication. |
| AC07 Privacy | B08–B10, N08, S01–S06: limited collection, role isolation, erasure, retention, backup and incident evidence. |
| AC08 Accessibility | C01–C05, UX01–UX04: native readers, scaling, themes, focus, targets and every applicable state. |

## Detailed test specifications

- [Domain and component cases](testing/domain-components.md).
- [Database, API and authorization cases](testing/backend-security.md).
- [Native journeys and recovery](testing/native-recovery.md).
- [Device and accessibility matrix](testing/devices-accessibility.md).
- [Performance and data budgets](testing/performance.md).
- [Privacy, media and operational evidence](testing/privacy-release.md).
- [CI gates and result records](testing/ci-gates.md).

Use red→green→refactor for critical calculations, authorization and synchronization: first observe the intended assertion fail, implement the smallest correction, then rerun relevant regressions. Missing tools/imports or an unreachable backend are setup failures, not a valid red test.

Every failure fix gets a regression at the lowest useful layer; add native reproduction when the defect depends on a native boundary. Do not test trivial wrappers or duplicate every assertion at every layer. No app code, dependencies or workflow files are created during this phase. Phase 8 defines deployment and operational tooling.
