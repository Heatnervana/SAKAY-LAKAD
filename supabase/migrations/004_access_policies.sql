-- 004: who may read what. Plan: docs/database/access-policies.md.
-- Clients get SELECT only, always through row level security. Every write goes
-- through a reviewed RPC in a later migration.
--
-- P  the row belongs to a listed place's current publication
-- C  the caller manages the place: active membership, or provisional access
--    to a place they created that has never been published
-- M  the caller holds a current moderator or admin role and a second factor
-- A  M with the admin role
-- S  the row is the caller's own
-- C, M, A and S all need a live session that belongs to the token's subject.

-- A token claim read as a UUID, or null when it is absent or malformed.
create function private.jwt_uuid(claim text) returns uuid
language sql stable set search_path = ''
as $$
  select case
    when value ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$' then value::uuid
  end
  from (select auth.jwt() ->> claim as value) as token
$$;

-- The caller's user ID while their session is still valid on the server.
-- A revoked or expired session, or a banned or removed account, yields null
-- even if the access token has time left.
create function private.live_user_id() returns uuid
language sql stable security definer set search_path = ''
as $$
  select u.id
  from auth.sessions s
  join auth.users u on u.id = s.user_id
  where s.id = private.jwt_uuid('session_id')
    and u.id = private.jwt_uuid('sub')
    and (s.not_after is null or s.not_after > now())
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
$$;

-- Roles come from server rows only, and both the token and the session must
-- record the second factor.
create function private.has_role(required text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from private.user_roles r
    join auth.sessions s on s.user_id = r.user_id
    where r.user_id = private.live_user_id()
      and r.revoked_at is null
      and (required is null or r.role = required)
      and s.id = private.jwt_uuid('session_id')
      and s.aal = 'aal2'
      and auth.jwt() ->> 'aal' = 'aal2'
  )
$$;

create function private.is_moderator() returns boolean
language sql stable security definer set search_path = ''
as $$ select private.has_role(null) $$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select private.has_role('admin') $$;

create function private.can_manage_place(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
      select 1
      from private.place_members m
      where m.place_id = target
        and m.user_id = private.live_user_id()
        and m.revoked_at is null)
    or exists (
      select 1
      from private.place_intakes i
      join app.places p on p.id = i.place_id
      where i.place_id = target
        and i.creator_id = private.live_user_id()
        and i.access_active
        and p.status = 'unpublished')
$$;

-- P, C or M for one revision and everything that hangs off it.
create function private.can_read_revision(target uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from app.place_revisions r
    join app.places p on p.id = r.place_id
    where r.id = target
      and ((p.status = 'listed' and p.published_revision_id = r.id)
        or private.can_manage_place(p.id)
        or private.is_moderator())
  )
$$;

-- P, C or M for a route identity. A route nobody ever published stays hidden.
create function private.can_read_route(place uuid, route uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
      select 1
      from app.places p
      join app.route_versions v on v.place_id = p.id and v.revision_id = p.published_revision_id
      where p.id = place and p.status = 'listed' and v.route_id = route)
    or private.can_manage_place(place)
    or private.is_moderator()
$$;

grant execute on function
  private.jwt_uuid(text),
  private.live_user_id(),
  private.is_moderator(),
  private.is_admin(),
  private.can_manage_place(uuid),
  private.can_read_revision(uuid),
  private.can_read_route(uuid, uuid)
to anon, authenticated;

-- Listing content: P or C or M.
create policy places_select on app.places for select to anon, authenticated
  using (status = 'listed' or private.can_manage_place(id) or private.is_moderator());
create policy place_revisions_select on app.place_revisions for select to anon, authenticated
  using (private.can_read_revision(id));
create policy routes_select on app.routes for select to anon, authenticated
  using (private.can_read_route(place_id, id));
create policy route_versions_select on app.route_versions for select to anon, authenticated
  using (private.can_read_revision(revision_id));
create policy route_legs_select on app.route_legs for select to anon, authenticated
  using (private.can_read_revision(revision_id));
create policy prices_select on app.prices for select to anon, authenticated
  using (private.can_read_revision(revision_id));
create policy offers_select on app.offers for select to anon, authenticated
  using (private.can_read_revision(revision_id));
create policy photos_select on app.photos for select to anon, authenticated
  using (private.can_read_revision(revision_id));
-- A tombstone exists only for a route that was public, so it discloses nothing new.
create policy route_tombstones_select on app.route_tombstones for select to anon, authenticated
  using (true);

grant select on
  app.places, app.place_revisions, app.routes, app.route_versions, app.route_legs,
  app.prices, app.offers, app.photos, app.route_tombstones
to anon, authenticated;

-- Private rows: the caller's own, or a verified moderator's view.
create policy profiles_select on private.profiles for select to authenticated
  using (user_id = private.live_user_id());
create policy user_roles_select on private.user_roles for select to authenticated
  using (user_id = private.live_user_id() or private.is_moderator());
create policy place_intakes_select on private.place_intakes for select to authenticated
  using (creator_id = private.live_user_id() or private.is_moderator());
create policy place_members_select on private.place_members for select to authenticated
  using (user_id = private.live_user_id() or private.is_moderator());
create policy management_claims_select on private.management_claims for select to authenticated
  using (claimant_id = private.live_user_id() or private.is_moderator());
create policy revision_workflows_select on private.revision_workflows for select to authenticated
  using (private.can_manage_place(place_id) or private.is_moderator());
create policy reports_select on private.reports for select to authenticated
  using (reporter_id = private.live_user_id() or private.is_moderator());
create policy media_assets_select on private.media_assets for select to authenticated
  using (private.can_manage_place(place_id) or private.is_moderator());
create policy moderation_notes_select on private.moderation_notes for select to authenticated
  using (private.is_moderator());
create policy audit_events_select on private.audit_events for select to authenticated
  using (private.is_moderator());
-- Privacy cases are never ordinary moderation.
create policy privacy_requests_select on private.privacy_requests for select to authenticated
  using (subject_id = private.live_user_id() or private.is_admin());
create policy privacy_consents_select on private.privacy_consents for select to authenticated
  using (user_id = private.live_user_id() or private.is_admin());
-- request_dedup and rate_buckets have no policy and no grant on purpose.

grant select on
  private.profiles, private.user_roles, private.place_intakes, private.place_members,
  private.management_claims, private.revision_workflows, private.reports,
  private.media_assets, private.moderation_notes, private.audit_events,
  private.privacy_requests, private.privacy_consents
to authenticated;

-- Public reads go through these views, so a caller who may also see a draft
-- still gets the current publication. Columns are listed on purpose.
create view app.published_places with (security_invoker = true) as
select
  p.id as place_id,
  r.id as revision_id,
  r.name,
  r.category,
  r.kind,
  r.description,
  r.province_code,
  r.province_name,
  r.municipality_code,
  r.municipality_name,
  r.barangay_code,
  r.barangay_name,
  r.location,
  r.hours,
  r.contact,
  r.source_label,
  r.search_text,
  p.first_published_at,
  p.updated_at as published_at
from app.places p
join app.place_revisions r on r.place_id = p.id and r.id = p.published_revision_id
where p.status = 'listed';

create view app.published_routes with (security_invoker = true) as
select
  p.place_id,
  p.revision_id,
  v.route_id,
  v.direction,
  v.variant,
  v.origin_name,
  v.destination_name,
  v.origin_point,
  v.destination_point,
  v.source_label,
  v.verified_at,
  v.fare_updated_at,
  v.availability,
  v.access_notes,
  v.seasonality_notes,
  v.parking_notes
from app.published_places p
join app.route_versions v on v.place_id = p.place_id and v.revision_id = p.revision_id;

grant select on app.published_places, app.published_routes to anon, authenticated;
