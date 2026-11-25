# Design and UX requirements

## Visual source of truth

Use [sample.PNG](assets/sample.PNG), the user’s four-screen mockup, as the layout reference. It shows a light sage background, teal actions, rounded cards, compact route statistics, a vertical transport timeline and amber offer/information panels.

Preserve its hierarchy and tone while adapting to native mobile behavior. The screenshot is small: do not infer unreadable copy, exact fares or pixel measurements. Its long owner form may become progressive steps, preserving the same information groups.

## Locked visual tokens

| Token | Light-theme value |
|---|---|
| Primary | #0B6B5F |
| Ground | #F2F6F3 |
| Ink | #10262D |
| Muted text | #5A6E72 |
| Border | #D5E0DA |
| Offer text/background | #9A4F00 / #FFF1D6 |
| Heading/body fonts | Space Grotesk / Inter, bundled |

Define semantic light/dark tokens for surfaces, text, borders, success, warning, error and disabled states. Derive and test dark colors; do not invert blindly. Establish a small spacing, radius, elevation and typography scale. Freeze the token/component specification at Phase 5 before implementation.

## Screen composition

| Screen | Preserve and improve |
|---|---|
| Explore | “Where to next?” hierarchy; search; category chips; map; nearby cards. Offer a usable list when maps fail. Keep filters synchronized across views. |
| Place | Back control; photo hero; name/location; summary statistics; mode breakdown; itemized prices; amber offers; clear “Getting there” action. |
| Getting there | Destination heading; travel-mode toggle; cost/time/effort summary; readable numbered timeline with mode icons; notes; persistent save/offline status. |
| List your place | Sections for place information, photos, getting-there legs, prices/offers; draft saving; preview; “Submit for review,” with a clear outcome. |

Use restrained bottom navigation for Explore, Saved and Profile; expose listing management to eligible users. Keep detailed-route and place screens in navigation stacks. Avoid presenting admin controls to visitors.

## Interaction safeguards

- Show boarding point, vehicle/signboard, destination and fare together at each step; expand optional notes without hiding essential travel directions.
- Switching route/mode must update every summary consistently and retain a clear starting point.
- Use a segmented control only when both variants exist; explain unavailable directions instead of inventing them.
- Request location only after a near-me action; support manual area/origin selection after denial.
- Keep one clear primary action per view. Account creation must not block discovery.
- Use appropriate keyboards, explicit units, inline validation, leg reordering, unsaved-change handling and resumable uploads.
- Prevent duplicate submission; show saved/pending/published/rejected states with next steps.
- Cover loading, empty, partial, error, retry, offline, stale, permission-denied and conflict states.
- Do not add decorative animation, fabricated ratings or misleading “verified/safe” badges.

## Accessibility and validation

- Targets: at least 44pt iOS and 48dp Android; adequate spacing.
- Text contrast ≥4.5:1; test icons/control boundaries and focus visibility appropriately.
- Support VoiceOver/TalkBack, logical focus order, descriptive labels and text scaling without clipped fares or controls.
- Communicate mode, effort and errors with text/icons as well as color.
- Respect reduced motion, native back gestures, safe areas, keyboard avoidance and system themes.
- Validate map/list, place-to-route, offline-save and owner-submission flows on small Android and iOS screens.
- Produce annotated wireframes and a component/state checklist in Phase 5; evaluate against this mockup, not a generic dashboard.
