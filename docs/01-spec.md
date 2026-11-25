# Sakay Lakad: Phase 1 specification

2026-11-17 · Planning proposal. D37 subsequently authorized local implementation. See the [setup log](setup-log.md) for current progress.

## Outcome and scope

Help travelers discover Philippine destinations, choose a documented starting point, understand transfers and save usable directions. Use the confirmed native stack in [D21](decisions.md) and the provisional [pilot assumptions](00-assumptions.md). Select the municipality before collecting production data; label demonstration records as fictional.

## MVP user stories

| Actor | Story and included experience |
| --- | --- |
| Traveler | Find places through search, categories, coordinated map/list views and optional near-me; inspect photos, location, hours, fees, informational offers and route choices. |
| Traveler | Follow documented commute or own-vehicle directions; understand origins, landmarks, transfers, cost, time, effort and freshness; save/remove routes without an account. |
| Contributor | Claim authorized management, create/edit a listing, resume drafts/uploads, reorder legs, preview, submit and respond to rejection feedback. |
| Signed-in traveler | Report closures or propose corrections for review. |
| Moderator | Review duplicates, management claims, submissions and reports; approve/reject revisions with an audit trail. |
| Account holder | Manage profile/session and request access, correction, export or deletion of personal data. |

## Measurable acceptance

- **AC01 Discovery:** Search/category changes produce matching pins/cards; switching views retains filters. Denying location permits manual area selection. Tile failure leaves a usable list and retry action.
- **AC02 Directions:** Each published route identifies origin, direction, variant, source, revision and verification/fare dates. Each ordered leg exposes boarding/drop-off landmarks, mode/signboard and fare basis. Switching available variants updates every summary; unavailable variants explain the gap. GPS never replaces the documented origin; return directions require their own verified record.
- **AC03 Summaries:** For one traveler, a synthetic ₱20/person leg plus ₱100/vehicle leg shows ₱120 transport; ₱30 entrance remains separate. Unknown fares produce an incomplete estimate. Travel/walk minutes 10+15+5 and known wait 5 yield 35 minutes; missing waits remain explicit. Efforts 1/3/2 yield 3. Label occupancy assumptions and the mode-bar basis.
- **AC04 Offline:** Complete a save, force-close, enable airplane mode and reopen all required directions without login, network requests or tiles. Show save progress, size, revision age and removal. Interrupting download/refresh never marks an incomplete snapshot complete or replaces the previous valid snapshot; photo failure cannot block text.
- **AC05 Recovery:** Online, offer explicit checks for route changes, closures and removals. Resume private drafts separately. Submission retries create one submission; expired sessions pause writes; conflicting revisions require resolution.
- **AC06 Publication:** Visitors cannot write privileged data; contributors cannot access another contributor's private records or approve themselves. Keep the published revision visible during review. Rejection returns actionable feedback; only an authorized moderator publishes a revision and creates an audit entry. Reports never overwrite published facts.
- **AC07 Privacy:** Exercise access/export/deletion with identity checks. Collect location only after near-me; do not retain movement history or upload saved-trip history by default. Public responses exclude account details, private uploads and reviewer notes.
- **AC08 Accessibility:** Complete discovery→save and draft→submit with VoiceOver/TalkBack on Android/iOS. Meet D12 targets/contrast in both themes; enlarged text must not clip fares or primary controls. Verify loading, empty, partial, error, retry, offline, stale, denied and conflict states.

## Later and non-goals

Later: booking/payments, chat, reviews, social feeds, cross-device saves, identity-document uploads, offline basemaps and wider coverage. Exclude inferred transit routing, live tracking, guaranteed schedules and safety claims.

## Remaining release gates

Retain the complete [security](requirements/security-privacy.md) and [quality](requirements/offline-quality.md) requirements. Resolve calculation/freshness rules in Phase 4, design states in Phase 5, privacy/retention in Phase 6, device/performance budgets in Phase 7 and operational readiness in Phase 8. This specification records targets, not test results.
