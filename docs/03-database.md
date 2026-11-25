# Sakay Lakad: Phase 3 database

2026-11-17 · Proposal D28 in [decisions](decisions.md). Schema and policy specifications; no migrations applied.

## Publication model

Keep stable place/route identities and version complete listings. Each place revision contains its place details, route versions, legs, prices, offers and photo associations. Publishing changes one place pointer in a transaction. Visitors continue reading the previous revision during review.

One complete listing revision is simpler than coordinating independently approved prices, photos and routes. Its cost is copying small child records when editing; reuse immutable sanitized media assets. For the pilot, permit one open draft/submission per place.

## Content ERD

Aliases match table names; control tables are detailed in the [control model](database/control-model.md).

```mermaid
erDiagram
    places ||--o{ placeRevisions : versions
    places ||--o{ routes : identifies
    places o|..o| placeRevisions : publishes
    placeRevisions ||--o{ routeVersions : includes
    routes ||--o{ routeVersions : versions
    routeVersions ||--o{ routeLegs : orders
    placeRevisions ||--o{ prices : prices
    routeVersions o|..o{ prices : scopes
    placeRevisions ||--o{ offers : offers
    placeRevisions ||--o{ photos : illustrates
    places ||--o{ mediaAssets : contains
    mediaAssets ||--o{ photos : supplies
    placeRevisions ||--|| workflows : reviews

    places["app.places"] {
        uuid id PK
        uuid published_revision_id FK "nullable"
        text status
    }
    placeRevisions["app.place_revisions"] {
        uuid id PK
        uuid place_id FK
        int revision_no
    }
    routes["app.routes"] {
        uuid id PK
        uuid place_id FK
    }
    routeVersions["app.route_versions"] {
        uuid revision_id PK, FK
        uuid route_id PK, FK
        uuid place_id FK
    }
    routeLegs["app.route_legs"] {
        uuid revision_id PK, FK
        uuid route_id PK, FK
        int sequence PK
    }
    prices["app.prices"] {
        uuid id PK
        uuid revision_id FK
        uuid route_id FK "nullable"
    }
    offers["app.offers"] {
        uuid id PK
        uuid revision_id FK
    }
    photos["app.photos"] {
        uuid id PK
        uuid revision_id FK
        uuid asset_id FK
    }
    mediaAssets["private.media_assets"] {
        uuid id PK
        uuid place_id FK
    }
    workflows["private.revision_workflows"] {
        uuid revision_id PK, FK
        uuid base_revision_id FK "nullable"
        int edit_version
        text status
    }
```

The optional publication edge represents the current pointer, separate from revision ownership. A composite FK restricts that pointer to the same place. Drafts can have zero legs; submission requires complete ordered directions for each included route. Different directions/variants have distinct route IDs.

## Transaction invariants

1. Create an unpublished place, provisional access, management claim and initial draft together. Claiming an existing place grants no access until approval.
2. Draft mutations check current authorization and `edit_version`; increment it for every child edit. Freeze submitted/rejected/published revisions; revise by cloning. [Phase 6](security/privacy-requests.md) restricts exceptional privacy redaction to audited maintenance.
3. Submission validates the whole revision, including nonempty contiguous legs, ownership of media, required coordinates, source/freshness fields and explicit unknown prices.
4. Publication locks the place and workflow, requires an independent moderator with MFA, rechecks authorization, compares `base_revision_id` with the current pointer, then updates the pointer, listed status, publication timestamps and audit atomically. Mark the new workflow published and prior workflow superseded. Reject stale bases and unauthorized relisting.
5. Generate tombstones for previously published routes omitted from the new revision or withdrawn with their place; never expose unpublished route IDs. Clear tombstones only through reviewed republication. Closures/seasonality remain visible route content.

Assemble each public route snapshot in one SQL statement so publication cannot mix revisions within a response.

## Supporting specifications

- [Content tables and constraints](database/content-model.md).
- [Identity, review and operational tables](database/control-model.md).
- [Per-operation access policies and Storage](database/access-policies.md).
- [Indexes, migrations, synthetic seeds and verification](database/migrations-seeds.md).

Phase 4 defines request contracts and transaction functions against this model. Saved routes remain device-local under [D27](architecture/local-data.md); the backend stores no traveler movement history or saved-trip collection.
