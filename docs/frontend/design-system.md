# Design system baseline

Proposal D30 extends the [locked palette](../requirements/design-ux.md). This is the implementation baseline pending review; changes belong in the decision log, never scattered component literals.

## Semantic colors

Hex values are opaque sRGB. Paired status text uses its matching background.

| Token | Light | Dark |
| --- | --- | --- |
| ground | #F2F6F3 | #0D1C1E |
| surface | #FFFFFF | #15282B |
| ink | #10262D | #E8F2ED |
| muted | #5A6E72 | #AAC2BC |
| primary / onPrimary | #0B6B5F / #FFFFFF | #65D6BD / #0D1C1E |
| divider | #D5E0DA | #354F4C |
| controlBorder | #6C827B | #68857F |
| offerInk / offerGround | #9A4F00 / #FFF1D6 | #FFD08A / #382914 |
| successInk / successGround | #176046 / #E6F3EC | #90DDB6 / #15362A |
| errorInk / errorGround | #A3262C / #FCECEF | #FFB4B9 / #3B1D24 |
| disabledInk / disabledGround | #52666A / #E4EBE6 | #AAC2BC / #243B3C |

Warnings share the amber pair with explicit warning text/icon; informational offers never imply an alert. Focus/selected strokes use primary. Divider is decorative, unsuitable as the sole input boundary. Disabled states use semantic colors and an explanation, not reduced opacity alone. Press feedback uses a border/state change preserving text colors. Photographic content never sits behind essential text without an opaque surface.

## Type and geometry

Bundle Space Grotesk 600 for headings and Inter 400/600 for body/controls. Sizes below are scalable logical units, with baseline line height; never cap user font scaling to fit a card.

| Role | Size / line height |
| --- | --- |
| Screen title | 28 / 34 |
| Section title | 22 / 28 |
| Card title / key figure | 18 / 24 |
| Body / input / button | 16 / 24 |
| Metadata | 14 / 20 |

Spacing: 4/8/12/16/24/32. Screen gutters 16; cards 16; section gaps 24. Radius: 8 controls, 12 cards, 16 sheets. Pills only for categorical selection. Use flat surfaces and 1-unit dividers; reserve subtle platform elevation for overlaid sheets/bottom actions, never as the only boundary.

Default controls are at least 48 logical units high; icon targets 48 square with 8-unit separation. Minimum platform targets remain 44pt iOS/48dp Android. Use natural text height and wrapping; statistics become stacked label/value rows at large text sizes. Full prices, origins, errors and primary labels must remain readable.

## Adaptation and checks

Support narrow phones, landscape and larger windows with safe-area padding. Center long reading/forms to a maximum 640 logical units on wide screens; do not stretch fields across tablets. Chips wrap or provide a labeled overflow picker. Bottom actions add matching scroll padding and move with keyboard visibility. Theme defaults to System; user choice persists locally.

Check every allowed text/background pair at ≥4.5:1 and meaningful control boundaries at ≥3:1. Initial calculations use the [WCAG contrast method](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html); they do not establish native accessibility conformance. Recheck actual font weights, focus, map markers, images and disabled/pressed combinations on devices.

Calculated 24 baseline pairs: minimum text contrast 4.93:1; minimum control-boundary contrast 3.76:1. These checks cover opaque token pairs, not rendered native screens.
