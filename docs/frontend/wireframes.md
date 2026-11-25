# Annotated native wireframes

Proposal D30; derived from the [supplied reference](../requirements/assets/sample.PNG). These are schematic content layouts, not screenshots of a running app. Brackets denote controls; vertical order denotes reading order. All demonstration names/fares are fictional.

## A · Explore

```text
SAKAY LAKAD              [List your place]
Where to next?
[Search destinations                  ]
[Pilot area] [Near me]     [Map | List]
[All] [Beach] [Waterfall] [More]
┌ Map: selected pin and nearby places ┐
│ [Search this area]     Attribution  │
└────────────────────────────────────┘
Places in this area
[DEMO Falls · from DEMO Terminal     ]
[Transport ₱120 · 35 min · Moderate  ]
[1 traveler · verification unknown  ]
[Load more]
[Explore]        [Saved]        [Profile]
```

A1: Keep search/area and filters identical between map/list views. Moving the map does not silently replace the search; Search this area explicitly updates the bounded viewport. A2: Near me requests location only after activation. A3: Cards name the route origin and assumptions; photos/tiles may fail independently. Pagination says when more results exist.

## B · Place

```text
[Back]                       [Report]
┌ Optional photo / labeled placeholder ┐
DEMO Falls
Area · description · hours or unknown
[From DEMO Terminal · to destination]
Commute · 1 traveler
Transport ₱120 | 35 min | Moderate
Travel minutes: walk / ride / walk
Source · verification and fare dates
Prices: entrance ₱30, separate
Amber offer panel, only when supplied
[Getting there]
```

B1: Preserve the reference's summary, mode bar, itemized fees and amber offers. B2: Statistics refer to one selected route; selecting another origin replaces all of them. B3: Getting there is the sole primary action, above safe-area padding; content scrolls clear of it. Report remains secondary.

## C · Getting there

```text
[Back] Getting to DEMO Falls
From DEMO Terminal · to destination
[Commute | Own vehicle] when both exist
[Travelers: 1] [Vehicle/group units]
₱120 transport · ₱30 entrance separate
35 min estimated · Moderate (3/5)
1 Walk: origin → boarding landmark
  Signboard/destination · fare basis
2 Ride: boarding → drop-off landmark
  Fare · travel/wait · stop instruction
3 Walk: drop-off → destination
Source · fare age · access notes
[Save offline]    size/status below
```

C1: Essential instructions never collapse. C2: A switch replaces the entire route; GPS never changes its origin. C3: Save status persists; offline mode replaces live-map expectations with saved text. Unknown charges/waits use explicit incomplete labels. Return directions require another published route.

## D · List your place

```text
[Back] List your place       [Steps]
Step 4 of 6 · Route legs
Draft saved on this device · 10:42
Route: DEMO Terminal → DEMO Falls
[1 Walk: edit]       [Up] [Down]
[2 Tricycle: edit]   [Up] [Down]
[Add leg]
Field error beside its labeled input
[Save online]                  [Next]
Preview step → [Submit for review]
```

D1: Split the reference's long form into six [resumable steps](contribution-flows.md). D2: Keep local save, online save and review status distinct. D3: Reordering supports controls as well as optional drag. Large text stacks rows; keyboard and safe areas never cover fields/actions.
