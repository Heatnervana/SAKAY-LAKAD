# Product requirements

## Purpose and boundaries

Sakay Lakad combines destination discovery with practical “how to get there” guidance. The critical journey is: discover → choose a documented starting point → understand each transfer → save directions → travel.

Include restaurants, cafés, beaches, resorts, waterfalls, viewpoints and other tourist attractions. Listing management supports owners and authorized barangay/tourism desks. Public natural attractions must not imply private ownership.

Reference: [VisitZambosur](https://www.visitzambosur.com/). Its observed public interface already includes restaurants and beaches. We have not verified owner self-submission. Position the product around its value, not unsupported exclusivity claims.

## Required experiences

| Experience | Required behavior |
|---|---|
| Explore | Search, category chips, map/list switch, coordinated pins/cards, optional near-me. Cards show named route origin, starting fare, time, effort and freshness. |
| Place details | Photos, description, location, hours when supplied, mode-split bar, entrance/guide/rental fees, offers, route choices, report/correction action. |
| Getting there | Commute/Own vehicle toggle; ordered timeline; clear boarding, transfer and drop-off landmarks; route summary; offline save. |
| List your place | Place data, pin, photos, routes, legs, prices and offers; resumable draft; preview; submit; status and rejection feedback. |
| Supporting flows | Saved routes, permissions, owner listing management, profile/privacy controls and a role-restricted moderation queue. |

## Route contract

- Owner/tourism-desk submissions become public only after moderation. Community reports propose corrections; they never directly overwrite published data.
- No routing engine, automatic jeepney/tricycle/habal-habal inference, live vehicle tracking or guaranteed schedules.
- Each route has a named starting point and coordinates, destination, direction, travel variant, revision, status, source and last verification/fare-update dates.
- Each leg records sequence, vehicle/mode, from/to, coordinates where known, boarding/drop-off landmarks, distance, travel minutes, waiting estimate, fare basis, effort 1–5 and notes.
- Name the route/signboard to look for, where to transfer, when to tell the driver to stop, operating constraints and final walking access when known.
- Own-vehicle instructions cover access limits, parking and the remaining walk. Unknown fuel/toll/parking costs stay unknown.
- “Near me” discovers destinations; a documented route origin must never be silently replaced by the user’s location.
- Return directions require a separate verified route when different. Do not assume reversing the legs works.

## Honest summaries

- Store monetary values as integer centavos; display PHP/₱.
- Distinguish per-person, per-vehicle, per-group and optional charges; show the traveler/occupancy assumptions.
- Separate transport from entrance, guide, rentals and offers. Unknown is never zero; avoid false precision and double counting.
- Define “starting fare” against a named route, direction and traveler basis.
- Total time includes available travel/walking/waiting estimates; disclose missing waits.
- Hardest-leg effort is the maximum, never an average. Propose a consistent 1–5 to Easy/Moderate/Tough rubric.
- Define and label the mode-split bar’s basis, such as estimated journey minutes.
- Flag outdated fares, seasonal access and reported closures. Display offline freshness honestly.

## Scope assumptions to confirm

- Pilot one manageable area; support Philippine expansion in the data model.
- Browsing and local route saving need no account; submissions/corrections require authentication.
- Offers are informational in the MVP. Booking, payments, chat, reviews, social feeds and owner identity-document uploads are later unless explicitly approved.
- Prototype names, fares and coordinates are illustrative, not verified production data.
- Detect duplicate places and review ownership claims before granting management access; support authorized tourism-desk management.
