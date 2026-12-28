# 13 — Selected and ticked state on the web

Done on December 10, 2026 under D42: local files only, no commit or push. It fixes the first item that [stage 12](12-windows-browser-walks.md) saw on the way: on the web, a selected chip, the chosen route variant, the current editor step and a ticked checkbox told screen readers nothing.

## 1. Cause

The app described these states with `accessibilityState`. React Native passes that prop to native screen readers. react-native-web 0.21.4 ignores it, so the page had no `aria-pressed`, `aria-current` or `aria-checked` attribute. Disabled buttons were unaffected, because the `disabled` prop already sets `aria-disabled`.

## 2. Change

| Control | File | Now on the page |
| --- | --- | --- |
| Category and form chips | `src/shared/ui/primitives.tsx` | `aria-pressed` true or false |
| Commute / Own vehicle switch | `src/features/routes/presentation/route-screen.tsx` | `aria-pressed` true or false |
| Editor step dots | `src/features/contributions/presentation/editor-screen.tsx` | `aria-current="step"` on the open step |
| Checkbox | `src/shared/ui/form.tsx` | `aria-checked` true or false |
| Save offline, Start a new listing while working | `route-screen.tsx`, `my-places-screen.tsx` | `aria-busy` |

Chips, variants and step dots keep `accessibilityState={{ selected }}` for native screen readers and add the web attribute. Browsers do not announce `aria-selected` on a button, so the toggle state is `aria-pressed`, and the step position is `aria-current`. React Native reads `aria-checked` and `aria-busy` itself, so those replace `accessibilityState` on both platforms.

## 3. Tests

- `jest.config.js` now has two projects. `native` is the existing `jest-expo` run. `web` uses `jest-expo/web` for files named `*.web.test.tsx`.
- New `src/shared/ui/web-state.web.test.tsx` renders the chips, a choice, the checkbox and a busy button through react-native-web into a jsdom page and reads the attributes. Before the fix, the chip, choice and checkbox tests failed. The busy-button test passed from the start, because it hands `aria-busy` to `Button` directly.
- `tests/navigation.test.tsx` checks the variant switch’s `aria-pressed`. `tests/contributions.test.tsx` checks `aria-current` on the open step. Both failed before the fix.
- The project has no `react-dom` type declarations, so the test loads `react-dom/client` through `jest.requireActual` with a small local type. No package was added.

## 4. Verification

| Check | Result |
| --- | --- |
| `npm test` | 124 tests in 21 suites passed, in both projects. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| Browser pane, 390 px light | Explore: “All places” pressed, then only “Viewpoints” after a click. `/routes/demo-ihawan-commute`: Commute pressed, then Own vehicle after switching. New draft: step 1 current, then step 5. Price checkbox false, then true after a click. No console error. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. The test draft was discarded; no draft or saved copy remains. `git status` matched the state before the browser check.

## 5. Still open

- Native screen readers were not tried. React Native’s `Pressable` folds `aria-checked` and `aria-busy` into the same `accessibilityState`, and the native tests still pass.
- The other observations in stage 12 section 5 are unchanged.
- Chip names, checked 2026-12-21: a chip is a native `<button>` named by its text. The pane’s full tree prints that text as a child line, leaving the button line unnamed, as for “List your place”; its interactive listing names every chip. Nothing to fix.

## 6. How to rerun

In PowerShell run `npm.cmd test`. To check only the web attributes run `npm.cmd test -- --selectProjects web`.
