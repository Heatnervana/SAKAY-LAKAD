# Sakay Lakad: Phase 5 frontend

2026-11-17 · Proposal D30 in [decisions](decisions.md). Native screen specifications and wireframes only; implementation remains unapproved.

## Design direction

Travelers need legible instructions while deciding where to go, often with weak signal. Contributors need to finish a detailed submission over several sessions. Preserve the supplied [four-screen reference](requirements/assets/sample.PNG): sage ground, teal actions, destination cards, compact summaries, numbered transport timeline and amber information panels. Treat its unreadable copy and fares as unspecified.

Use map-led Explore with an equally accessible list, a Place overview, a dedicated Getting there screen and a resumable listing wizard. A map-only design would hinder discovery during tile failure; a list-only default would lose the reference's geographic context. Progressive form steps preserve the supplied information groups while reducing the long form's navigation burden.

## Navigation

```mermaid
flowchart TD
  E[Explore] --> P[Place]
  P --> R[Getting there]
  R --> S[Saved routes]
  S --> O[Saved directions]
  A[Profile] --> L[My places]
  E --> N[List your place]
  N -->|When required| H[Sign in or confirm email]
  N -->|Already authorized| L
  H --> L
  L --> W[Draft steps and preview]
  W --> Q[Submission status]
  P --> C[Report or claim]
  A --> V[Account and privacy]
  A --> M[Moderation with MFA]
```

Explore, Saved and Profile are the three bottom tabs. Place, route, editor and review screens push onto stacks with native back behavior; tabs remain on root screens. Route filters, selected origin and scroll position survive returning from details. Direct links contain validated public IDs only; an unavailable destination offers Explore and any existing local save.

Visitors browse/save without authentication. Profile explains account benefits and offers sign-in. List your place is discoverable from Explore/Profile; management tools appear after authorization. Reports/claims preserve their intended destination through sign-in. Moderation requires online authorization and MFA; no administrative controls appear to visitors. Never restore private navigation after account change.

Use one primary action per screen. Small option pickers may use native sheets; complex route editing and long forms use full screens. Dismissal returns focus to the invoking control. Back/close preserves committed local drafts; failed persistence prompts an explicit stay/discard choice.

## Specification set

- [Screen and state matrix](frontend/screens.md): primary actions, content and recovery.
- [Design tokens](frontend/design-system.md): light/dark palette, typography and layout.
- [Components and accessibility](frontend/components-accessibility.md): reusable controls and acceptance checklist.
- [Contribution and moderation flows](frontend/contribution-flows.md): editing, authority and review.
- [Offline and synchronization states](frontend/offline-states.md): saves, retries and conflicts.
- [Annotated wireframes](frontend/wireframes.md): four reference screens and adaptation notes.

These proposals implement [AC01–AC08](01-spec.md) against the [backend contracts](04-backend.md), without adding routing, booking, live tracking or cross-device saves. Token contrast calculations and document checks can be verified now; native layout, screen-reader behavior, keyboard handling and restart recovery require implementation and Phase 7 tests. Phase 6 next reviews permissions, privacy and retention.
