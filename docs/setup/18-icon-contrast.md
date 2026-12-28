# 18 — Icon and control-edge contrast

Done on December 21, 2026 under D42: local files only, no commit or push. It follows up the last item in [stage 12](12-windows-browser-walks.md) section 5: “`controlBorder` icon contrast: 4.1 light, 3.83 dark; graphics need 3.”

## 1. Finding

No colour needed to change. That item measured `controlBorder` against the card colour only. It is drawn in more places: unticked checkboxes, the walking part of the route bar, step lines, and the edges of inputs, chips, the search box, step cards and secondary buttons. WCAG 1.4.11 asks for 3:1 against what sits next to them.

| Background | Light | Dark |
| --- | --- | --- |
| Page (`ground`) | 3.76 | 4.37 |
| Card (`surface`) | 4.10 | 3.83 |
| Pressed secondary button (`successGround`) | 3.60 | 3.30 |
| Disabled button (`disabledGround`) | 3.39 | 2.97 |

Every active control passes. The one value under 3 is a disabled secondary button’s edge on its own grey fill in dark mode. WCAG exempts inactive controls, and a disabled icon button draws on the page, not on that fill.

## 2. Change

New `src/shared/ui/theme.test.ts` computes WCAG contrast from the theme tokens. In both schemes it requires 3:1 for `controlBorder` on `ground`, `surface` and `successGround`, the backgrounds active controls use. A colour change that drops below that now fails `npm test`. No colour or component changed.

To prove the test bites, the dark `controlBorder` was briefly set to `#4A5F5A`. All three dark cases failed. The theme file was then restored, and `git diff` showed it unchanged.

## 3. Verification

| Check | Result |
| --- | --- |
| `npm test` | 141 tests in 24 suites passed. |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Passed. |
| Browser pane, 390 px, light and dark | On `/` and `/routes/demo-falls-commute`, every element drawn in `controlBorder` used the exact token colour at full opacity, on the page or card colour. So the rendered contrast equals the table above. |

The preview ran from a temporary `.claude/launch.json` that was removed afterwards. `git status` matched the state before the check.

## 4. Still open

- The pressed and disabled pairs were calculated, not seen pressed on screen.
- [Design system](../frontend/design-system.md) lists a minimum control-boundary contrast of 3.76 across its 24 baseline pairs. The pressed fill (3.60 light, 3.30 dark) is not one of those pairs and still passes.
- Not checked on a phone, as [devices and accessibility](../testing/devices-accessibility.md) asks.

## 5. How to rerun

In PowerShell run `npm.cmd test`.
