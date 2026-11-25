# Components and accessibility checklist

Proposed under [Phase 5](../05-frontend.md); use the [token baseline](design-system.md). Each component exposes a small explicit state contract rather than screen-specific colors or duplicated calculations.

## Component inventory

| Component | Required content/states |
| --- | --- |
| ScreenShell / ActionBar | Heading, safe areas, scroll/keyboard clearance, optional primary action; busy/disabled explanation. |
| SearchField / FilterChip | Persistent labels, clear action, selected state, result status; loading/empty/error. |
| PlaceCard / MapSelection | Destination plus named origin, documented fare/time/effort/freshness; unknown/closed/selected; matching stable place ID. |
| RoutePicker | Origin, direction, variant; selected/loading/unavailable. Use two-option segments only when both variants exist for the chosen origin/direction. |
| TripSummary / ModeBreakdown | Transport separately from fees, assumptions and unknowns; travel-minute basis, text legend, maximum effort. Consume the shared calculation result. |
| RouteLeg | Number, mode, from/to, boarding/signboard/drop-off, fare basis, travel/wait and effort; essentials always visible, optional notes expandable. |
| FreshnessNotice / StatusNotice | Icon, explicit status, date and recovery; current/unverified/outdated/offline/closed/removed/conflict. |
| SaveControl / UploadRow | Progress, bytes when known, retry/cancel, confirmed completion; interrupted/storage failure/optional photo missing. |
| FormField / MoneyField | Visible label, units, help, null/unknown option, error and count; correct keyboard, required/optional status. |
| LegEditor / StepNavigation | Add/edit/remove, numbered order, move up/down and optional drag; incomplete/valid/error, local save status. |
| ReviewPanel / DecisionDialog | Published/submitted values, authority, public feedback vs private note; pending/stale/rejected/published. |

## Native accessibility

- Give every control a role, label and selected/expanded/busy/disabled state; announce meaningful status changes once. Group a route leg's readable content without hiding its actionable children. Hide decorative icons from the accessibility tree. React Native exposes these semantics through its [accessibility APIs](https://reactnative.dev/docs/accessibility).
- Preserve logical reading order: heading, route identity/assumptions, summary, ordered legs, action. On validation failure, focus the error summary with links to fields; after navigation, focus the screen heading. Restore focus after dismissing a picker/dialog.
- Provide a list equivalent to all destination pins and an accessible manual coordinate/area option. Never require dragging a map pin or route leg; expose move controls. A mode bar also has a plain text legend and values.
- Respect system text/display scaling, bold text, reduced motion and keyboard focus. Use platform transitions; reduce optional transitions to immediate changes. React Native provides [motion/status accessibility information](https://reactnative.dev/docs/accessibilityinfo). Do not rely on timed toast dismissal for essential information.
- Preserve 44pt iOS/48dp Android minimum targets; the default shared 48-unit control provides margin. Android's official [touch-target guidance](https://developer.android.com/guide/topics/ui/accessibility/apps#large-controls) recommends 48dp.

## Acceptance checklist

- [ ] AC01–AC04: Explore→Place→route→save using VoiceOver/TalkBack, without map gestures or color interpretation.
- [ ] AC05–AC06: edit/reorder/validate/upload/submit and resolve conflicts using focusable controls.
- [ ] AC07–AC08: permission denial, privacy controls, largest supported text/display settings, both themes and orientation changes.
- [ ] Every inventory component exercised in applicable loading, empty, partial, error, offline, stale, denied and conflict states.

Checklist items remain unverified until native builds exist. Automated semantics checks supplement device testing; they do not replace it.
