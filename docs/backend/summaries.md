# Trip summaries and freshness

Proposal D29; calculate from one immutable published revision. Use `calculationVersion=1`; repeat the same rules locally for saved routes and verify parity with server fixtures.

## Cost

Inputs: partySize 1–20 and optional unitsByCharge. Return transport, otherFees and optionalCharges separately; informational offers never enter any sum. Each group returns knownSubtotalMin/Max, totalMin/Max or null, complete flag, missing charge IDs and explicit assumptions. Currency is PHP; arithmetic uses integer centavos with checked wide intermediates, then rejects results outside JavaScript's safe integer range.

Charge keys are `leg:<routeId>:<sequence>`, `price:<priceId>` or `required:<kind>`, scoped to the response revision. Use these keys for quantity overrides and missing charges; never carry overrides across revisions automatically.

| Basis | Charge units |
| --- | --- |
| Person | partySize. |
| Vehicle/group, known coversPeople | Ceiling(partySize/coversPeople), or an explicit greater unit count. State that capacity/availability still needs confirmation. |
| Vehicle/group, unknown capacity | For one traveler, explicitly assume one vehicle/group; for larger parties require a user-supplied unit count and label capacity unchecked. |
| Item | Explicit quantity; absent quantity keeps required fees incomplete. |

Multiply each known price range by its units, then sum its group. Transport includes leg fares and required route-scoped fuel/toll/parking. Place entrance/guide/rental/other fees remain separate. Optional fees stay itemized and excluded from required totals. Unknown amount, basis or required units makes the corresponding total null; expose only its labeled known subtotal. Do not infer free walking, tolls or parking. Preserve original per-person/vehicle/group units; show party totals without invented per-person allocation.

“Starting fare” is the complete transport lower bound for that named route, direction and one-traveler assumptions. Suppress it when transport is incomplete; show “fare incomplete” with dated known charges. Never advertise an unknown-cost route as ₱0 or compare unrelated origins as a cheapest trip.

## Time, mode and effort

Known time sums travel/walking and waits. TotalMinutes is null if any required estimate is unknown; return knownMinutes and missing leg/field IDs. Include explicit zero waits only when documented. These are estimates, not schedules.

The mode bar uses travel minutes excluding waits. Aggregate repeated modes; break equal remainders by the content model's enum order. Show shares only when all travel estimates exist and their sum is positive; otherwise list modes with “duration incomplete.” Round display percentages with a largest-remainder allocation to 100; retain unrounded values for calculations.

Effort is the maximum leg score. Labels: 1–2 Easy, 3 Moderate, 4–5 Tough. Review rubric: 1 level/simple access; 2 minor steps/walking; 3 sustained uneven walking/climbing; 4 steep/rough access; 5 prolonged strenuous/technical access. This is a reviewed accessibility description, not a safety assurance. Missing effort makes the summary unknown.

## Freshness

Provisional elapsed-time thresholds: fares become outdated after 90 days; route verification after 180 days. Missing dates mean unverified. Keep fare age, verification age and last synchronization separate. Closed/seasonal access takes priority over favorable cost/time presentation. Only reviewed revisions or withdrawal change public availability; reports await triage.

Offline, retain server sync time; use device time cautiously. A clock earlier than the last trusted timestamp yields uncertain freshness rather than “current.” Never imply a live closure check offline.

## Synthetic acceptance examples

- One traveler: ₱20/person + ₱100/vehicle with one vehicle assumed = ₱120 transport; ₱30 entrance remains separate.
- Two travelers with one explicitly selected vehicle: ₱40 + ₱100 = ₱140 transport, capacity unchecked if unknown.
- Unknown second fare: known subtotal ₱20, transport total null.
- Travel 10+15+5 plus waits 5+0+0 = 35 minutes; an unknown wait makes total null.
- Efforts 1/3/2 produce 3, Moderate; travel shares 10/15/5 produce 33/50/17 percent when those legs use different modes.
