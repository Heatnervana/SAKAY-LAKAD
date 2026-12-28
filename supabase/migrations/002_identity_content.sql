-- 002: stable identities and versioned listing content.
-- Plan: docs/03-database.md and docs/database/content-model.md.
-- A draft may be incomplete. Identity, ordering and money rules always hold.
-- Row level security is on with no policies yet, so no client can read or write.

create table app.places (
  id uuid primary key default gen_random_uuid(),
  published_revision_id uuid,
  status text not null default 'unpublished'
    check (status in ('unpublished', 'listed', 'withdrawn')),
  first_published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Publication history is never cleared once a place has been listed.
  constraint places_publication_state check (
    (status = 'unpublished' and published_revision_id is null and first_published_at is null)
    or (status <> 'unpublished' and published_revision_id is not null and first_published_at is not null)
  )
);

create table app.place_revisions (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references app.places (id),
  revision_no integer not null check (revision_no > 0),
  name text check (char_length(name) between 1 and 160),
  category text check (category in (
    'restaurant', 'cafe', 'beach', 'resort', 'waterfall', 'viewpoint', 'attraction')),
  kind text check (kind in ('business', 'public_attraction')),
  description text check (char_length(description) <= 5000),
  province_code text check (char_length(province_code) between 1 and 32),
  province_name text check (char_length(province_name) between 1 and 160),
  municipality_code text check (char_length(municipality_code) between 1 and 32),
  municipality_name text check (char_length(municipality_name) between 1 and 160),
  barangay_code text check (char_length(barangay_code) between 1 and 32),
  barangay_name text check (char_length(barangay_name) between 1 and 160),
  location extensions.geography (point, 4326),
  hours jsonb check (octet_length(hours::text) <= 8192),
  contact jsonb check (octet_length(contact::text) <= 8192),
  source_label text check (char_length(source_label) between 1 and 160),
  created_at timestamptz not null default now(),
  -- Search matches the name and area the traveler sees, ignoring case.
  search_text text generated always as (lower(
    coalesce(name, '') || ' ' || coalesce(barangay_name, '') || ' ' || coalesce(municipality_name, '')
  )) stored,
  unique (place_id, id),
  unique (place_id, revision_no)
);

-- The publication pointer can only name a revision of the same place.
alter table app.places
  add constraint places_published_revision_fkey
  foreign key (id, published_revision_id) references app.place_revisions (place_id, id);

create table app.routes (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references app.places (id),
  created_at timestamptz not null default now(),
  unique (place_id, id)
);

create table app.route_versions (
  revision_id uuid not null,
  route_id uuid not null,
  place_id uuid not null,
  direction text not null check (direction in ('to_place', 'from_place')),
  variant text not null check (variant in ('commute', 'own_vehicle')),
  origin_name text check (char_length(origin_name) between 1 and 160),
  destination_name text check (char_length(destination_name) between 1 and 160),
  origin_point extensions.geography (point, 4326),
  destination_point extensions.geography (point, 4326),
  source_label text check (char_length(source_label) between 1 and 160),
  verified_at timestamptz,
  fare_updated_at timestamptz,
  availability text not null default 'unknown'
    check (availability in ('unknown', 'open', 'seasonal', 'closed')),
  access_notes text check (char_length(access_notes) <= 2000),
  seasonality_notes text check (char_length(seasonality_notes) <= 2000),
  parking_notes text check (char_length(parking_notes) <= 2000),
  primary key (revision_id, route_id),
  foreign key (place_id, revision_id) references app.place_revisions (place_id, id),
  foreign key (place_id, route_id) references app.routes (place_id, id)
);

-- Money: both bounds null means unknown. Equal zero means explicitly free.
-- A known amount names what it is charged per and stays within 2,000,000,000
-- centavos, so party totals never leave the safe integer range of a client.
-- Currency is PHP centavos.
-- The checks spell out "is not null" because a CHECK passes on a null result.
create table app.route_legs (
  revision_id uuid not null,
  route_id uuid not null,
  sequence integer not null check (sequence > 0),
  mode text not null check (mode in (
    'walk', 'jeepney', 'tricycle', 'habal_habal', 'bus', 'van', 'boat', 'train', 'car', 'other')),
  -- The landmark where this leg starts and the one where it ends.
  from_name text check (char_length(from_name) between 1 and 160),
  to_name text check (char_length(to_name) between 1 and 160),
  from_point extensions.geography (point, 4326),
  to_point extensions.geography (point, 4326),
  signboard text check (char_length(signboard) between 1 and 160),
  meters integer check (meters between 0 and 1000000),
  travel_minutes integer check (travel_minutes between 0 and 1440),
  wait_minutes integer check (wait_minutes between 0 and 1440),
  effort smallint check (effort between 1 and 5),
  fare_min_centavos integer,
  fare_max_centavos integer,
  fare_basis text check (fare_basis in ('person', 'vehicle', 'group')),
  fare_covers_people integer check (fare_covers_people between 1 and 20),
  operating_notes text check (char_length(operating_notes) <= 2000),
  transfer_notes text check (char_length(transfer_notes) <= 2000),
  primary key (revision_id, route_id, sequence),
  foreign key (revision_id, route_id) references app.route_versions (revision_id, route_id),
  constraint route_legs_fare check (
    (fare_min_centavos is null and fare_max_centavos is null)
    or (fare_min_centavos is not null and fare_max_centavos is not null
      and fare_min_centavos >= 0 and fare_max_centavos >= fare_min_centavos
      and fare_max_centavos <= 2000000000 and fare_basis is not null)
  )
);

create table app.prices (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.place_revisions (id),
  route_id uuid,
  kind text not null check (kind in (
    'entrance', 'guide', 'rental', 'fuel', 'toll', 'parking', 'other')),
  label text not null check (char_length(label) between 1 and 160),
  amount_min_centavos integer,
  amount_max_centavos integer,
  basis text check (basis in ('person', 'vehicle', 'group', 'item')),
  covers_people integer check (covers_people between 1 and 20),
  is_optional boolean not null default false,
  unit_label text check (char_length(unit_label) between 1 and 160),
  notes text check (char_length(notes) <= 2000),
  updated_at timestamptz not null default now(),
  foreign key (revision_id, route_id) references app.route_versions (revision_id, route_id),
  constraint prices_amount check (
    (amount_min_centavos is null and amount_max_centavos is null)
    or (amount_min_centavos is not null and amount_max_centavos is not null
      and amount_min_centavos >= 0 and amount_max_centavos >= amount_min_centavos
      and amount_max_centavos <= 2000000000 and basis is not null)
  ),
  -- Fuel, toll and parking belong to one route. Other fees belong to the place.
  constraint prices_scope check ((kind in ('fuel', 'toll', 'parking')) = (route_id is not null))
);

-- Informational only. An offer never enters a total.
create table app.offers (
  id uuid primary key default gen_random_uuid(),
  revision_id uuid not null references app.place_revisions (id),
  title text not null check (char_length(title) between 1 and 160),
  description text check (char_length(description) <= 5000),
  inclusions text check (char_length(inclusions) <= 2000),
  exclusions text check (char_length(exclusions) <= 2000),
  amount_min_centavos integer,
  amount_max_centavos integer,
  basis text check (basis in ('person', 'vehicle', 'group', 'item')),
  covers_people integer check (covers_people between 1 and 20),
  valid_from date,
  valid_until date,
  terms text check (char_length(terms) <= 2000),
  constraint offers_amount check (
    (amount_min_centavos is null and amount_max_centavos is null)
    or (amount_min_centavos is not null and amount_max_centavos is not null
      and amount_min_centavos >= 0 and amount_max_centavos >= amount_min_centavos
      and amount_max_centavos <= 2000000000 and basis is not null)
  ),
  constraint offers_validity check (valid_until >= valid_from)
);

-- The asset reference gains its foreign key in 003, once assets exist.
create table app.photos (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null,
  revision_id uuid not null,
  asset_id uuid not null,
  display_order integer not null check (display_order > 0),
  alt_text text check (char_length(alt_text) between 1 and 500),
  derivative_path text check (char_length(derivative_path) between 1 and 512),
  foreign key (place_id, revision_id) references app.place_revisions (place_id, id),
  unique (revision_id, display_order)
);

-- Only a route that was once public gets a tombstone. The publication and
-- withdrawal transactions write these; nothing else does.
create table app.route_tombstones (
  route_id uuid primary key,
  place_id uuid not null,
  last_published_revision_id uuid not null,
  reason text not null check (reason in ('removed', 'withdrawn')),
  removed_at timestamptz not null default now(),
  foreign key (place_id, route_id) references app.routes (place_id, id),
  foreign key (last_published_revision_id, route_id)
    references app.route_versions (revision_id, route_id)
);

-- Indexes. Primary and unique keys already cover the identity lookups.
create index places_published_revision_idx on app.places (published_revision_id)
  where published_revision_id is not null;
create index places_status_idx on app.places (status, id);
create index place_revisions_location_idx on app.place_revisions using gist (location);
create index place_revisions_search_idx on app.place_revisions
  using gin (search_text extensions.gin_trgm_ops);
create index place_revisions_area_idx on app.place_revisions (municipality_code, category, id);
create index route_versions_history_idx on app.route_versions (route_id, revision_id);
create index route_versions_place_route_idx on app.route_versions (place_id, route_id);
create index prices_revision_idx on app.prices (revision_id, route_id);
create index offers_revision_idx on app.offers (revision_id);
create index photos_asset_idx on app.photos (asset_id);
create index photos_place_revision_idx on app.photos (place_id, revision_id);
create index route_tombstones_removed_idx on app.route_tombstones (removed_at, route_id);
create index route_tombstones_place_idx on app.route_tombstones (place_id, route_id);
create index route_tombstones_revision_idx
  on app.route_tombstones (last_published_revision_id, route_id);

alter table app.places enable row level security;
alter table app.place_revisions enable row level security;
alter table app.routes enable row level security;
alter table app.route_versions enable row level security;
alter table app.route_legs enable row level security;
alter table app.prices enable row level security;
alter table app.offers enable row level security;
alter table app.photos enable row level security;
alter table app.route_tombstones enable row level security;
