-- 003: identity, authority, review and operational tables.
-- Plan: docs/database/control-model.md. All of these are private.
-- Attribution columns become null when an account is removed, so published
-- facts never depend on a user row.

create table private.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  locale text not null default 'en' check (locale in ('en', 'fil')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trusted roles. Never read a role from editable profile or token metadata.
create table private.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('moderator', 'admin')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, role)
);

-- Provisional access to a place its creator has never had published.
create table private.place_intakes (
  place_id uuid primary key references app.places (id),
  creator_id uuid references auth.users (id) on delete set null,
  access_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table private.place_members (
  place_id uuid not null references app.places (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('owner', 'tourism_desk')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (place_id, user_id)
);

-- A claim grants nothing until a moderator approves it.
create table private.management_claims (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references app.places (id),
  claimant_id uuid references auth.users (id) on delete set null,
  requested_kind text not null check (requested_kind in ('owner', 'tourism_desk')),
  evidence text not null check (char_length(evidence) between 1 and 2000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  owner_feedback text check (char_length(owner_feedback) between 1 and 2000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users (id) on delete set null
);

create table private.revision_workflows (
  revision_id uuid primary key,
  place_id uuid not null,
  author_id uuid references auth.users (id) on delete set null,
  base_revision_id uuid,
  edit_version integer not null default 1 check (edit_version > 0),
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'rejected', 'published', 'superseded')),
  owner_feedback text check (char_length(owner_feedback) between 1 and 2000),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users (id) on delete set null,
  foreign key (place_id, revision_id) references app.place_revisions (place_id, id),
  foreign key (place_id, base_revision_id) references app.place_revisions (place_id, id)
);

-- Reports never edit public content. A moderator triages them.
create table private.reports (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references app.places (id),
  route_id uuid,
  observed_revision_id uuid,
  reporter_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('closure', 'fare', 'access', 'other')),
  description text not null check (char_length(description) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (place_id, route_id) references app.routes (place_id, id),
  foreign key (place_id, observed_revision_id) references app.place_revisions (place_id, id)
);

-- Reviewer-only notes. Never returned to contributors.
create table private.moderation_notes (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  revision_id uuid references app.place_revisions (id),
  claim_id uuid references private.management_claims (id),
  report_id uuid references private.reports (id),
  constraint moderation_notes_one_target check (num_nonnulls(revision_id, claim_id, report_id) = 1)
);

-- Upload reservations and the processing queue. Paths are server-owned.
create table private.media_assets (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references app.places (id),
  uploader_id uuid references auth.users (id) on delete set null,
  original_path text check (char_length(original_path) between 1 and 512),
  derivative_path text check (char_length(derivative_path) between 1 and 512),
  rights_confirmed boolean not null default false,
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  mime_type text check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size integer check (byte_size between 1 and 8388608),
  width integer check (width between 1 and 4096),
  height integer check (height between 1 and 4096),
  state text not null default 'reserved'
    check (state in ('reserved', 'quarantined', 'ready', 'rejected', 'expired')),
  reserved_bytes integer not null default 0 check (reserved_bytes >= 0),
  expires_at timestamptz,
  ticket_count integer not null default 0 check (ticket_count between 0 and 3),
  ticket_issued_at timestamptz,
  ticket_deadline timestamptz,
  lease_token uuid,
  lease_expires_at timestamptz,
  attempts integer not null default 0 check (attempts between 0 and 3),
  last_error text check (char_length(last_error) between 1 and 160),
  original_deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (place_id, id)
);

alter table app.photos
  add constraint photos_asset_fkey
  foreign key (place_id, asset_id) references private.media_assets (place_id, id);
create index photos_place_asset_idx on app.photos (place_id, asset_id);

-- One receipt per actor, operation and key. A reused key with another payload fails.
create table private.request_dedup (
  actor_id uuid not null references auth.users (id) on delete cascade,
  operation text not null check (char_length(operation) between 1 and 64),
  idempotency_key uuid not null,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  -- The receipt a replay returns: IDs, state and version, never listing content.
  result jsonb not null check (octet_length(result::text) <= 16384),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (actor_id, operation, idempotency_key)
);

-- Fixed-window counters. The subject is a hash or a fixed name, never a raw IP.
create table private.rate_buckets (
  subject_hash text not null check (char_length(subject_hash) between 1 and 64),
  action text not null check (char_length(action) between 1 and 64),
  window_start timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  reserved_bytes bigint not null default 0 check (reserved_bytes >= 0),
  primary key (subject_hash, action, window_start)
);

-- Append-only. No tokens and no submitted payloads.
create table private.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) between 1 and 64),
  resource_type text not null check (char_length(resource_type) between 1 and 64),
  resource_id uuid not null,
  prior_status text check (char_length(prior_status) between 1 and 32),
  new_status text check (char_length(new_status) between 1 and 32),
  correlation_id uuid,
  created_at timestamptz not null default now()
);

-- Rights requests. Phase 6 adds the review, lease and effect columns.
create table private.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in (
    'access', 'export', 'correction', 'deletion', 'objection', 'consent_withdrawal', 'restriction')),
  status text not null default 'pending' check (status in (
    'pending', 'needs_verification', 'verified', 'approved', 'processing',
    'completed', 'denied', 'canceled')),
  version integer not null default 1 check (version > 0),
  details text check (char_length(details) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table private.privacy_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  resource_type text check (char_length(resource_type) between 1 and 64),
  resource_id uuid,
  purpose text not null check (char_length(purpose) between 1 and 64),
  notice_version text not null check (char_length(notice_version) between 1 and 32),
  granted boolean not null,
  recorded_at timestamptz not null default now()
);

-- One open revision per place.
create unique index revision_workflows_one_open_idx on private.revision_workflows (place_id)
  where status in ('draft', 'submitted');
create index revision_workflows_queue_idx
  on private.revision_workflows (status, submitted_at, revision_id);
create index revision_workflows_place_revision_idx
  on private.revision_workflows (place_id, revision_id);
create index revision_workflows_base_idx
  on private.revision_workflows (place_id, base_revision_id);
create index revision_workflows_author_idx on private.revision_workflows (author_id);
create index revision_workflows_reviewer_idx on private.revision_workflows (reviewer_id);
create index management_claims_queue_idx on private.management_claims (status, submitted_at, id);
create index management_claims_claimant_idx on private.management_claims (claimant_id, submitted_at);
create index management_claims_place_idx on private.management_claims (place_id);
create index management_claims_reviewer_idx on private.management_claims (reviewer_id);
create index reports_queue_idx on private.reports (status, created_at, id);
create index reports_reporter_idx on private.reports (reporter_id, created_at);
create index reports_route_idx on private.reports (place_id, route_id);
create index reports_revision_idx on private.reports (place_id, observed_revision_id);
create index place_members_user_idx on private.place_members (user_id, place_id)
  where revoked_at is null;
create index place_members_granted_by_idx on private.place_members (granted_by);
create index user_roles_granted_by_idx on private.user_roles (granted_by);
create index place_intakes_creator_idx on private.place_intakes (creator_id, place_id);
create index moderation_notes_revision_idx on private.moderation_notes (revision_id);
create index moderation_notes_claim_idx on private.moderation_notes (claim_id);
create index moderation_notes_report_idx on private.moderation_notes (report_id);
create index moderation_notes_actor_idx on private.moderation_notes (actor_id);
create unique index media_assets_original_path_idx on private.media_assets (original_path)
  where original_path is not null;
create unique index media_assets_derivative_path_idx on private.media_assets (derivative_path)
  where derivative_path is not null;
create index media_assets_expiry_idx on private.media_assets (state, expires_at);
create index media_assets_uploader_idx on private.media_assets (uploader_id);
create index request_dedup_expiry_idx on private.request_dedup (expires_at);
create index rate_buckets_window_idx on private.rate_buckets (window_start);
create index audit_events_resource_idx
  on private.audit_events (resource_type, resource_id, created_at);
create index audit_events_actor_idx on private.audit_events (actor_id);
create index privacy_requests_subject_idx on private.privacy_requests (subject_id, created_at);
create index privacy_consents_user_idx on private.privacy_consents (user_id, recorded_at);

alter table private.profiles enable row level security;
alter table private.user_roles enable row level security;
alter table private.place_intakes enable row level security;
alter table private.place_members enable row level security;
alter table private.management_claims enable row level security;
alter table private.revision_workflows enable row level security;
alter table private.reports enable row level security;
alter table private.moderation_notes enable row level security;
alter table private.media_assets enable row level security;
alter table private.request_dedup enable row level security;
alter table private.rate_buckets enable row level security;
alter table private.audit_events enable row level security;
alter table private.privacy_requests enable row level security;
alter table private.privacy_consents enable row level security;
