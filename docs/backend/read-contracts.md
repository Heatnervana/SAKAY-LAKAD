# Read contracts

All names below belong to `api` and end in `_v1`; Edge operations use the same names. UUIDs identify resources. All responses use the [common envelope](../04-backend.md).

## Public operations

| RPC | Input | Successful data |
| --- | --- | --- |
| `search_places_v1` | query?, categories?, areaCode?, center/radiusMeters? OR bbox?, cursor?, limit=20 | `items`, `nextCursor`, `hasMore`; each card: place/revision ID, name, category, location, hero asset ID?, representative route and its summary. |
| `get_place_v1` | placeId, partySize=1 | Published place fields, photo metadata, itemized prices/offers, route choices with IDs/origins/directions/variants/summaries and freshness. |
| `get_route_snapshot_v1` | routeId, expectedRevisionId?, partySize=1, unitsByCharge? | `schemaVersion=1`, `calculationVersion=1`, place/route/revision IDs, origin/destination, direction/variant, all ordered legs, prices/bases, offers, summaries, source, verification/fare dates, `syncedAt`, optional photo metadata. |
| `get_route_statuses_v1` | up to 50 `{routeId,revisionId}` pairs | Per item: current/changed/removed/unavailable, current revision?, reviewed availability, relevant timestamp; no unpublished identity disclosure. |
| `authorize_photos_v1` | up to 10 asset IDs | Current approved derivative paths for the Edge signer; not original paths. Edge returns signed URLs/expiry keyed by asset ID. |

Public RPCs explicitly select the current published revision, even for owners/moderators whose RLS permits drafts. Hidden and nonexistent place/route IDs both return 404. Status checks distinguish removals only when a public tombstone exists. A mismatched expected revision returns 409 so callers can review updates before saving. Route snapshots are complete or rejected; never paginate/truncate their legs.

Cards choose the newest verified available commute/to_place route, breaking ties by route ID; otherwise show another documented route or unavailable directions. Label its actual origin, variant and party assumptions. Do not imply a cheapest journey across origins or substitute GPS for the origin.

## Private operations

| RPC | Input | Successful data |
| --- | --- | --- |
| `get_my_profile_v1` | none | Own profile, updatedAt?, capabilities; absent profiles return null displayName/updatedAt and English locale. |
| `list_my_places_v1` | cursor?, limit? | Authorized place cards, current draft/submission IDs, state and feedback. |
| `get_draft_v1` | revisionId | Complete editable listing content, baseRevisionId, editVersion and workflow state; C/M authorization. |
| `list_my_requests_v1` | kind claim/report/privacy, cursor?, limit? | Own request IDs, subjects, status and permitted feedback. |
| `list_review_queue_v1` | kind revision/claim/report, cursor?, limit? | Queue items with submission time and identifiers; M only. |
| `get_review_item_v1` | kind, id | Review content, authority evidence and private notes; M only. |

Private asset preview uses the separately authorized [signing flow](uploads.md). Capabilities do not replace server checks.

[Phase 6](../security/privacy-requests.md) adds admin-only privacy review and subject-authorized export downloads; ordinary moderators receive no case access.

## Pagination and query bounds

Limit 1–50; query ≤80 characters; category values follow the content model. Require an area, radius ≤50 km or bbox diagonal ≤100 km; use the configured pilot area if omitted. Reject wrapping/invalid boxes. Native map clustering operates on the fetched points; map/list share the same page and disclose `hasMore`.

Keysets: `(normalizedName,placeId)` for area searches; `(roundedDistanceMeters,placeId)` for near-me; `(submittedAt,id)` for queues. Other private lists use `(createdAt,id)`; normalize request/submission timestamps into those DTO keys. A base64url cursor contains version, sort key, ID and normalized-filter fingerprint; validate fields and cap at 1 KiB. Cursors convey no authorization. Changing filters restarts pagination. Concurrent edits can move items; deduplicate by ID and refresh. No unbounded counts or raw SQL/filter expressions.
