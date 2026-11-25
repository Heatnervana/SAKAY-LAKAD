# Screen and state matrix

Proposed under [Phase 5](../05-frontend.md). Every remote surface uses the shared states below; saved directions read local storage immediately. Empty/error copy must identify the next useful action.

## Screens

| Screen | Content and primary action | Specific recovery/state behavior |
| --- | --- | --- |
| Explore | Heading, search, area/near-me, category chips, map/list switch, matching pins/cards; open a place. | Initial skeleton; no matches offers clear filters; tile failure retains list. Cancel obsolete searches; paginate matching map/list results with “Load more.” |
| Place | Photo, name/location, description, hours, named route choice, statistics/mode bar, fees/offers; Getting there. | Photo failure shows a labeled placeholder. Missing hours/prices say unknown. No directions explains the gap. Unlisted content offers back/Saved. |
| Getting there | Origin, destination/direction, available variant, party assumptions, totals, ordered legs and freshness; Save offline. | Selecting another route replaces every summary/leg together. Keep old content labeled while loading; block save until the selected route loads. Failed switch permits retry/revert. |
| Saved | Device-local routes with origin, date, size and update status; open directions. | First use explains saving from a route. Per-item progress/retry/removal; damaged entries offer redownload online without silently erasing evidence. |
| Saved directions | Complete snapshot, essential timeline, cost assumptions, save/sync dates; read directions. | No required network/tiles/login. Persistent outdated/removed/closed notice when known; optional photos may be absent. Refresh is explicit. |
| Profile/account | Theme System/Light/Dark, sign-in or profile, My places, requests, privacy and logout; separate admin-only privacy queue under Phase 6. | Session expiry preserves public access. Offline account actions explain connection requirement. Pending requests never imply completed deletion. |
| Authentication | Email/password sign-in/register, email confirmation, reset flow and moderator MFA. | Inline errors, resend cooldown, expired-link recovery; retain only safe return destination. Failed auth never reveals private screens. |
| My places/claims | Authorized drafts/submissions, publication state, feedback; Resume or List your place. | Empty state explains ownership/tourism authority. Pending claim is separate from listing status. Revoked permission locks editing and sending. |
| Editor/preview | Progressive steps, local/server save status, field errors, upload state; Next, then Submit for review. | Offline draft work, interrupted uploads, rejected feedback and version conflicts follow [contribution rules](contribution-flows.md). Preview is labeled unpublished. |
| Report/claim | Category/authority, bounded evidence, optional route reference; Send for review. | Require sign-in; explicit offline queue, receipt/status and retry. No immediate public change. |
| Moderation | Revision/claim/report queues, submitted/current comparison, evidence and separate feedback/notes; decide. | Empty queue, stale decision conflict, MFA expiry, offline read restrictions. Publication/relisting requires a fresh online check. |

## Shared states

| State | Required presentation |
| --- | --- |
| Loading/refresh | Stable skeleton on first load; retain labeled previous data on refresh. Announce completion once. |
| Empty | Explain no saved items, matches or submissions; offer a relevant action. |
| Partial | Keep usable text; identify unavailable images, tiles, fees or estimates beside the affected content. |
| Error/retry | Preserve filters/input; specific recovery and request reference for support; no raw provider errors. |
| Offline/stale | Persistent status with last-known date; route availability is not live. |
| Permission denied | Manual area selection for location; photo reselection for media; reauthenticate for sessions. |
| Conflict | Preserve local input, fetch authorized current content and require explicit resolution. |

No blocking spinner over a valid saved route, global toast as the only error, or color-only status. Closed/seasonal notices precede favorable price/time summaries.
