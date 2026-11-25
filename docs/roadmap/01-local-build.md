# Offline traveler demo implementation plan

Follow [I01](01-traveler-demo.md) and the approved fictional journey. The Android toolchain is still absent, so build and check the local flow while keeping native acceptance open.

1. Audit existing place details, route entries, Saved and navigation tests. Replace the shell's directions placeholder and remove confirmed unused copy.
2. Extend `tests/navigation.test.tsx` with Explore → Demo Falls → Getting There → save → Saved → reopen. See it fail at the missing action before implementation. Unit-test incomplete prices, waits and effort in `src/features/routes/domain/route-summary.test.ts`.
3. Add a bounded, versioned Zod contract under `supabase/functions/_shared/contracts/` and fictional routes under `src/features/routes/data/`. Use integer centavos and explicit unknown amounts. Show one-traveler estimates, a commute and separately documented own-vehicle option. Leave return directions unavailable.
4. Add a guest SQLite store under `src/features/saved/data/`. Keep a validated text snapshot per route. Save with one atomic upsert, use bound parameters and retain a previous save on failure. Support reading, removal, visible errors, a 100-route cap and 64 KiB cap per snapshot. Reuse the SQLite store in the browser preview with Expo's local WebAssembly configuration.
5. Put the directions timeline in `src/features/routes/presentation/`, render saved copies from SQLite without a request, and link from Place and Saved through thin `src/app/` entries. Reuse shared styles and accessible controls.
6. Run types, lint, formatting, Jest, Expo dependency checks, Android bundle and the browser journey. Verify persisted data after a browser reload. Test force-stop and airplane-mode launch on a locally installed native binary once the toolchain is available. Update the setup log with commands and observed results.
