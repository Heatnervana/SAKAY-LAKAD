# I01: offline traveler demonstration

Apply [D35 local project mode](../project-mode.md) to dependencies and completion checks; track deferred release evidence separately.

Proposal D34 · Status: in progress. Fictional routes and guest SQLite saves are implemented. See the [local build plan](01-local-build.md). The airplane-mode acceptance passed on the Android emulator on 2026-12-22 ([note 29](../setup/29-android-native-run.md)).

**Goal:** Demonstrate Explore → Place → Getting there → Save → offline restart without an account or live backend.

## Planned files

Add `src/features/places/data/demo-places.ts`, `src/features/places/domain/place.ts`, `src/features/routes/domain/route-summary.ts` and `route-summary.test.ts`, `src/features/routes/presentation/route-screen.tsx`, and `src/features/saved/data/snapshot-store.ts`.

Create `src/app/places/[placeId].tsx`, `src/app/routes/[routeId].tsx`, `src/features/saved/presentation/saved-screen.tsx`, `supabase/functions/_shared/contracts/route-snapshot.ts` and `tests/contracts/route-snapshot.test.ts`. Add `.maestro/traveler-demo.yaml` and `.maestro/offline-restart.yaml`; update the tab entries.

## Tasks

- [ ] Define one complete fictional destination and separately documented commute/vehicle variants. Include known, free and unknown amounts, source/freshness dates and a missing return option. Mark demonstration content visibly; isolate its adapter from production configuration.
- [ ] Implement shared snapshot validation and fare/time/effort/mode calculations using [independent D01–D06 fixtures](../testing/domain-components.md). Observe incorrect behavior fail before implementing it. Keep entrance/optional fees separate and use integer centavos.
- [ ] Build accessible destination cards, Place and route timeline with variant/origin selection and a complete summary. Apply [Phase 5 tokens and states](../05-frontend.md), preserving the reference identity. A map preview must not imply live coverage.
- [ ] Implement atomic validated SQLite saves, removal, timestamps and text-first availability. Provide progress/error states, previous-snapshot preservation and count/byte limits. Optional images fail independently; never evict directions silently.
- [ ] Exercise force-close, airplane-mode relaunch, interrupted save and disk failure. Use request instrumentation to prove no app network attempts. Implement large text, screen-reader labels and focus as part of each screen rather than postponing them.

## Definition of Done

A tester can select the fictional place, compare the documented variants, save a complete route, terminate the app and reopen all required directions offline without login. Unknown fare is never shown as zero. Interrupted replacement preserves the previous usable route.

Run `npm test -- --runInBand src/features/routes/domain/route-summary.test.ts tests/contracts/route-snapshot.test.ts` and the applicable common checks. Run `maestro test .maestro/traveler-demo.yaml` and `maestro test .maestro/offline-restart.yaml` on Android/iOS. Supplement automation with the native fault controls and actual reader/scaling checks.

Evidence covers D01–D06, relevant D08/C02/C04, N02–N04 and the implemented AC08 journey. Connected search, hosted map tiles, manual route refresh and private contributions remain later slices. Record those as not implemented; this is an internal synthetic demonstration, not pilot acceptance.
