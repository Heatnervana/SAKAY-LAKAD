# 14 — Problem links reach their field

Done on December 21, 2026 under D42: local files only, no commit or push. It fixes the second item that [stage 12](12-windows-browser-walks.md) saw on the way. Note 07 says each problem in the editor’s preview links to its field, but a link only opened the step, and the leg for a leg problem. The page stayed at the top, so a field lower down was out of sight and nothing had focus.

## 1. Cause

The preview passed the problem’s step, and for a leg its key, to the editor. The problem’s field name, such as `place.area` or `leg.leg-2.fare`, was only used to look up error messages. No field knew it was the one a link pointed at.

## 2. Change

- `src/shared/ui/primitives.tsx`: `Screen` keeps refs to its scroll view and content and offers `useReveal()`. It measures a node against the content and scrolls so the node starts at the top, below the usual 24 px padding. A field near the end of a short step scrolls as far as the page allows.
- `src/shared/ui/form.tsx`: `Field`, `Choice` and `Hint` take an optional `target`. When set, the field focuses itself, asks the screen to reveal it and calls `target.onReached()`. A text field focuses its input. A choice focuses its picked option, or the first, on the web only; on a phone it is brought into view and the screen reader keeps its place.
- `editor-screen.tsx`: the view state gains `target`, set from the problem’s field name when a link is followed. Reaching the field clears it, as does any other step change or opening a leg, so later typing never pulls the page back.
- `step-props.ts` and the step files: steps get `field(name)` instead of `error(name)`. It returns the error and, for the pointed-at field, the target, and is spread onto the field, so both come from the same name.

## 3. Tests

- New `src/shared/ui/field-target.web.test.tsx` (web project) renders `Screen` with fields: the target input and the picked or first chip take focus, `onReached` runs once, a field without a target leaves focus alone, and a field placed 900 px down is scrolled to. Three of its four tests failed before the change.
- `tests/contributions.test.tsx` checks which input was focused after following the Area, Starting point and Leg 1 fare links, and that typing afterwards focuses nothing. With the editor’s hand-off removed, these checks failed; with it restored, they pass.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm test` | 128 tests in 22 suites passed, in both projects. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| Browser pane, 390 px light, draft with one empty ride | “Leg 1 · Vehicle”: leg 1 opened, Vehicle focused, its label 24 px below the top of the scroll area. “About this place” and “Leg 1 · Effort”: field focused, page scrolled to its end. Typing in Board at afterwards kept focus and position. No console error. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded. `git status` matched the state before the browser check.

## 5. Still open

- Not tried on a phone or with a native screen reader. On a phone, focusing an input opens the keyboard.
- The other observations in stage 12 section 5 are unchanged.

## 6. How to rerun

In PowerShell run `npm.cmd test`. For the web part only run `npm.cmd test -- --selectProjects web`.
