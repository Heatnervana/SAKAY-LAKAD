# Sakay Lakad: Phase 0

2026-11-17 · Native mobile planning · No remaining blocking questions.

The user confirmed the native mobile stack from the [prompt pack](sakay-lakad-mobile-prompt.md), replacing the earlier web/PWA choice. See D21 in [decisions.md](decisions.md). This confirmation covers the technology direction; assumptions below remain provisional.

## Five working assumptions

Provisional defaults; fixed constraints live in [decisions.md](decisions.md).

| ID | Assumption | Reason / boundary |
| --- | --- | --- |
| A01 | Pilot in one municipality with 10–20 locally verified spots; expand coverage later. | Manageable moderation for one developer. Select the municipality before production seed collection; demonstration records must be visibly fictional. |
| A02 | Visitors browse and save without login; contributors sign in; one admin moderates. | Device-only saves avoid account friction. Owners and tourism desks submit listings; signed-in visitors submit corrections, never edit published facts directly. |
| A03 | Each itinerary starts at a named transport hub and describes one direction. | No routing from arbitrary GPS positions. Fare estimates disclose per-person, per-vehicle or per-group basis; admission and optional purchases stay separate. Unknown amounts, fuel and waiting time are never silently zero. Calculation rules follow in Phase 4. |
| A04 | Explicitly saved itineraries reopen after restart in airplane mode, without login, with legs, landmarks, coordinates, fares, time, effort and update dates. | Save complete SQLite snapshots atomically; photos optional, basemap online. Preserve the previous valid revision during refresh. Contributors can resume private drafts offline; queued submissions require valid authentication and connectivity, then moderation. |
| A05 | Offers/packages are informational listings, with an authorized public contact method. | Booking, payment, chat, live tracking and cross-device save sync are later work. |

## Reference and improvement direction

- Inspected the pack's [mockup](requirements/assets/sample.PNG): four narrow screens, teal navigation, spot cards, travel-mode summary, leg timeline and a long listing form.
- Preserve that recognizable structure and the supplied tokens. Propose clearer cost units, prominent fare freshness, reachable save controls, and a listing wizard with draft recovery in Phase 5.
- The low-resolution composite establishes structure; typography and contrast need measurement at actual phone widths.
- No Figma file was supplied; design import is unnecessary for planning.

## Checks to resolve during planning

- Phase 2: verify Expo, React Native and MapLibre native compatibility, development-build requirements and SecureStore limitations against current official documentation before selecting package versions.
- Phase 6: verify applicable Philippine privacy duties and document release evidence. Reading the pack does not establish legal compliance.
- Phase 8: verify tile-provider permissions, native store/EAS costs, Supabase limits and backup options. Offline basemaps remain outside the pilot assumption. The earlier Vercel hosting assumption is superseded.

## Remaining planning sequence

Follow the [master brief's planning sequence](sakay-lakad-mobile-prompt.md#planning-sequence) for Phases 1–9. Keep deliverables under `docs/`; add root `AGENTS.md` in Phase 2.

## Planning status

- Next deliverable: Phase 1, `01-spec.md`; see D01–D05 for the supplied planning workflow.
- Read all six pack documents and the mockup; imported the brief, requirements and image, and reconciled the decision log.
- Dependency versions, provider terms and launch costs remain unverified. No application code, dependency installation or runtime tests form part of this intake.
