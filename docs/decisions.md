# Sakay Lakad decisions

2026-11-17 · U = user-confirmed; R = supplied requirement; A = assumption; P = proposal; S = superseded.

Reference: [mobile pack](sakay-lakad-mobile-prompt.md). Native platform: D21. [Implementation decisions](decisions-implementation.md) continue this log.

- D01 [R] Plan Phases 0–9 one per reply; implementation requires explicit approval after Phase 9.
- D02 [R] Deliver under `docs/`, below 600 words except SQL; at most six chat lines.
- D03 [R] Planning permits SQL, interfaces and pseudocode; defer scaffolding, dependencies, deployment and app code.
- D04 [R] Read named files; avoid repository-wide scans; ask at most five blocking questions; record decisions once.
- D05 [R] In Phase 2, create root `AGENTS.md` below 80 lines with commands, folders and essential conventions.
- D06 [S] Earlier Next.js/PWA, Tailwind, Vitest, Playwright and Vercel stack; D21 replaces this choice.
- D07 [R] Support one developer, constrained costs, unstable signal, PHP currency, English then Filipino; investigate Philippine privacy duties.
- D08 [R] Deliver Explore, Place, Getting there and List your place, plus supporting flows in [Product](requirements/product.md).
- D09 [R] Publish owner/tourism-desk route submissions after moderation; community reports propose corrections; exclude a transit-routing engine.
- D10 [R] Support documented Commute/Own vehicle variants; effort equals the hardest leg; follow the [route contract](requirements/product.md).
- D11 [R] Keep the supplied teal/sage palette and amber offer colors in [Design](requirements/design-ux.md).
- D12 [R] Bundle Space Grotesk/Inter; support light/dark themes, 44pt iOS/48dp Android targets and text contrast ≥4.5:1.
- D13 [A01] Pilot one municipality, 10–20 verified spots; separate fictional demonstrations from publications.
- D14 [A02] Allow anonymous browsing/device saves; require contributor login and admin review for listings and community corrections.
- D15 [A03] Publish directional itineraries from named origins; disclose fare basis and exclusions; unknown cost/time is not zero.
- D16 [A04] Save route snapshots for offline restart; resume private drafts separately; authenticate queued writes before sending; require moderation.
- D17 [A05] Offers provide information/contact only; defer transactions, chat, tracking and cross-device sync.
- D18 [P] Preserve mockup identity; defer Figma/image-to-code until implementation approval.
- D19 [S] Vercel budget; native distribution replaces it under D21.
- D20 [P] Pilot basemaps online; verify licensing, attribution, quotas and costs.
- D21 [U] User confirmed native Android/iOS on 2026-11-17; use the [master brief's technology contract](sakay-lakad-mobile-prompt.md#fixed-technology).
- D22 [R] Use VisitZambosur as discovery inspiration; make original interfaces and avoid unsupported exclusivity claims.
- D23 [R] Treat [security/privacy](requirements/security-privacy.md), accessibility and [offline/quality](requirements/offline-quality.md) acceptance as release requirements.
- D24 [P] Use [Phase 1](01-spec.md) pilot scope/acceptance; assumptions remain provisional.
- D25 [P] Use one Expo app, feature modules and in-app moderation; follow [Phase 2](02-architecture.md).
- D26 [P] Verify the [dependency baseline](architecture/dependencies.md) on Android/iOS before adoption.
- D27 [P] Separate public saves, encrypted private drafts/outbox and secure sessions; follow [local-data policy](architecture/local-data.md).
- D28 [P] Use [Phase 3](03-database.md) listing revisions, controlled publication, access policies and migration/policy verification.
- D29 [P] Use [Phase 4](04-backend.md) contracts, validation, quotas, summaries and transactions; expose only bounded RPCs.
- D30 [P] Use [Phase 5](05-frontend.md) screens, wireframes, tokens, accessible components and offline/contributor states.
- D31 [P] Adopt [Phase 6](06-security.md) controls, manual saved-route checks, restricted rights workflows and retention; require verified release evidence.
- D32 [P] Follow [Phase 7](07-testing.md) cases, device/accessibility checks, proposed performance/CI gates; require measured passes.
- D33 [P] Retain [Phase 8](08-deployment.md) future deployment options; defer pilot OTA provisionally; D35 overrides current spending/scope.
- D34 [P] Follow [Phase 9](09-roadmap.md) slices I00–I08 and completion gates; scaffolding requires explicit implementation approval.
- D35 [U] Project only for now: no deployment spending. Follow [local project mode](project-mode.md); paid services/public release are deferred.
- D36 [U] Maintain [step-by-step setup notes](setup-log.md): actual commands, versions, changes, fixes, verification and run instructions.
