# Content tables and constraints

Proposed under [D28](../decisions.md). All tables use schema `app`; control metadata belongs in `private`.

IDs/FKs are UUID; timestamps are UTC `timestamptz`; distances/meters and minutes are nonnegative integers; effort is `smallint` 1–5. `?` means nullable. Draft content may be incomplete; controlled submission/publication validates completeness. Identity, ownership, ordering and monetary constraints apply during drafting too.

## Tables

| Table | Key and fields |
| --- | --- |
| `places` | PK `id`; `published_revision_id?`, `status` unpublished/listed/withdrawn, `first_published_at?`, `created_at`, `updated_at`. |
| `place_revisions` | PK `id`; `place_id`, integer `revision_no`, name, category, kind business/public_attraction, description, province/municipality/barangay codes and labels, location, structured hours, reviewed public-contact fields, source label, `created_at`. |
| `routes` | PK `id`; `place_id`, `created_at`; immutable identity and parent. |
| `route_versions` | PK `(revision_id,route_id)`; `place_id`, direction to_place/from_place, variant commute/own_vehicle, origin/destination names and points, source label, `verified_at?`, `fare_updated_at?`, availability unknown/open/seasonal/closed, access/seasonality/parking notes. |
| `route_legs` | PK `(revision_id,route_id,sequence)`; positive sequence; mode, from/to names, endpoint points?, boarding/drop-off landmarks, signboard?, meters?, travel/wait minutes?, effort?, fare fields, operating constraints and stop/transfer notes. |
| `prices` | PK `id`; `revision_id`, `route_id?`, kind entrance/guide/rental/fuel/toll/parking/other, label, money fields, optional flag, unit label, notes, `updated_at`. |
| `offers` | PK `id`; `revision_id`, title, description, inclusions/exclusions, optional money fields, validity dates?, terms. Informational; never automatically added to totals. |
| `photos` | PK `id`; `place_id`, `revision_id`, `asset_id`, positive display order, alt text, approved derivative path. Originals/uploader metadata remain private. |
| `route_tombstones` | PK/FK `route_id`; `place_id`, `last_published_revision_id`, reason removed/withdrawn, `removed_at`. Only previously public routes qualify. |

## Money and geography

Money fields: `amount_min_centavos?`, `amount_max_centavos?` as integers; `basis?` person/vehicle/group/item, required for known amounts; `covers_people?` as positive integer. Leg fares exclude item basis. Require both amounts null for unknown, or both present with `0 ≤ min ≤ max`. Equal zero means explicitly free. Currency is PHP. Unknown basis/capacity must not imply a per-person allocation. Validate traveler assumptions in Phase 4.

Use `geography(Point,4326)` for locations/endpoints; validate longitude −180…180 and latitude −90…90 before constructing points. Draft place/route endpoints may be null; published origins/destinations and place locations may not. Leg coordinates may remain unknown. [PostGIS guidance](https://supabase.com/docs/guides/database/extensions/postgis).

## Relational integrity

- Unique `(place_id,id)` and `(place_id,revision_no)` on revisions; unique `(place_id,id)` on routes.
- Listed/withdrawn places retain a nonnull publication pointer and first-publication timestamp; unpublished places have neither. Never clear publication history or reuse identity IDs.
- Composite FKs constrain `places(id,published_revision_id)` and workflow `(place_id,revision_id/base_revision_id)` to that place's revisions.
- Route versions reference both `(place_id,revision_id)` and `(place_id,route_id)`. Legs reference their exact route version.
- Prices always reference a revision; a nonnull route additionally references `(revision_id,route_id)`. Fuel/toll/parking require a route; remaining fees apply at place level.
- Photos reference matching `(place_id,revision_id)` and `(place_id,asset_id)`; unique `(revision_id,display_order)`. Publication checks derivative readiness/rights and approved paths.
- Tombstones reference matching place/route keys and `(last_published_revision_id,route_id)` in route versions; their publication-history condition requires the controlled transaction.

Categories: restaurant/cafe/beach/resort/waterfall/viewpoint/attraction. Modes: walk/jeepney/tricycle/habal_habal/bus/van/boat/train/car/other. Bound names at 160 characters, descriptions at 5,000, notes at 2,000, hours/contact JSON at 8 KiB each; validate JSON shapes server-side. Reject reversed validity dates, nonpositive sequence and invalid categorical values. Use FKs/uniques for cross-row integrity; ordinary CHECK constraints cannot enforce other rows. [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html).
