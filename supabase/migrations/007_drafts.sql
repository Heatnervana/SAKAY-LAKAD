-- 007: online drafts. A manager opens a revision of their place, saves it as
-- often as they like, then discards it or submits it for review.
-- Plans: docs/backend/write-contracts.md, docs/backend/validation.md and
-- docs/database/content-model.md.
--
-- A draft may be incomplete, so nearly every field can be null. A save still
-- sends every field: a short body never clears something by leaving it out.

-- Reading -----------------------------------------------------------------------

-- The listing a revision holds, in the shape a save sends back. Routes come
-- to the place first, then by commute, so the order never depends on a save.
create function private.draft_content(p_revision uuid) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'place', jsonb_build_object(
      'name', r.name, 'category', r.category, 'kind', r.kind, 'description', r.description,
      'area', jsonb_build_object(
        'provinceCode', r.province_code, 'provinceName', r.province_name,
        'municipalityCode', r.municipality_code, 'municipalityName', r.municipality_name,
        'barangayCode', r.barangay_code, 'barangayName', r.barangay_name),
      'location', private.point_json(r.location),
      'hours', r.hours, 'contact', r.contact, 'sourceLabel', r.source_label),
    'routes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'routeId', v.route_id, 'direction', v.direction, 'variant', v.variant,
        'origin', jsonb_build_object(
          'name', v.origin_name, 'point', private.point_json(v.origin_point)),
        'destination', jsonb_build_object(
          'name', v.destination_name, 'point', private.point_json(v.destination_point)),
        'sourceLabel', v.source_label,
        'verifiedAt', private.iso(v.verified_at),
        'fareUpdatedAt', private.iso(v.fare_updated_at),
        'availability', v.availability, 'accessNotes', v.access_notes,
        'seasonalityNotes', v.seasonality_notes, 'parkingNotes', v.parking_notes,
        'legs', coalesce((
          select jsonb_agg(jsonb_build_object(
            'mode', l.mode, 'fromName', l.from_name, 'toName', l.to_name,
            'fromPoint', private.point_json(l.from_point),
            'toPoint', private.point_json(l.to_point),
            'signboard', l.signboard, 'meters', l.meters,
            'travelMinutes', l.travel_minutes, 'waitMinutes', l.wait_minutes,
            'effort', l.effort,
            'fare', jsonb_build_object(
              'minCentavos', l.fare_min_centavos, 'maxCentavos', l.fare_max_centavos,
              'basis', l.fare_basis, 'coversPeople', l.fare_covers_people),
            'operatingNotes', l.operating_notes, 'transferNotes', l.transfer_notes)
            order by l.sequence)
          from app.route_legs l
          where l.revision_id = v.revision_id and l.route_id = v.route_id), '[]'))
        order by v.direction desc, v.variant, v.route_id)
      from app.route_versions v
      where v.revision_id = r.id), '[]'),
    'prices', private.prices_json(r.id, null, true),
    'offers', private.offers_json(r.id),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('assetId', ph.asset_id, 'altText', ph.alt_text)
        order by ph.display_order)
      from app.photos ph
      where ph.revision_id = r.id), '[]'))
  from app.place_revisions r
  where r.id = p_revision
$$;

-- One revision with its review state. The workflow row is readable only by the
-- place's managers and by moderators, so a public revision stays hidden from
-- everyone else here.
create function api.get_draft_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  revision uuid;
  data jsonb;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_private_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['revisionId']);
    revision := private.as_uuid(request -> 'revisionId', 'revisionId');

    select jsonb_build_object(
      'placeId', w.place_id, 'revisionId', w.revision_id, 'status', w.status,
      'editVersion', w.edit_version, 'baseRevisionId', w.base_revision_id,
      'publishedRevisionId', p.published_revision_id,
      'ownerFeedback', w.owner_feedback,
      'submittedAt', private.iso(w.submitted_at),
      'reviewedAt', private.iso(w.reviewed_at),
      'content', private.draft_content(w.revision_id))
    into data
    from private.revision_workflows w
    join app.places p on p.id = w.place_id
    where w.revision_id = revision;

    if data is null then
      perform private.reject('NOT_FOUND');
    end if;
    return private.ok(data);
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Input checks ------------------------------------------------------------------

-- An object that carries exactly these fields.
create function private.exact_keys(value jsonb, keys text[], path text) returns void
language plpgsql set search_path = ''
as $$
begin
  perform private.check_keys(value, keys, path);
  perform private.need_keys(value, keys, path);
end $$;

-- A list within a size.
create function private.as_list(
  value jsonb, path text, longest integer, shortest integer default 0
) returns void
language plpgsql set search_path = ''
as $$
begin
  if value is null or jsonb_typeof(value) <> 'array' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  if jsonb_array_length(value) not between shortest and longest then
    perform private.reject('VALIDATION_FAILED', path, 'length');
  end if;
end $$;

-- A whole number that may be unknown.
create function private.as_count(value jsonb, path text, lowest integer, highest integer)
returns integer
language plpgsql set search_path = ''
as $$
begin
  if not private.present(value) then
    return null;
  end if;
  return private.as_int(value, path, lowest, highest);
end $$;

-- True or false, never a word or a number standing in for one.
create function private.as_flag(value jsonb, path text) returns boolean
language plpgsql set search_path = ''
as $$
begin
  if not private.present(value) then
    perform private.reject('VALIDATION_FAILED', path, 'required');
  end if;
  if jsonb_typeof(value) <> 'boolean' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  return (value #>> '{}')::boolean;
end $$;

-- A calendar day written as 2026-11-27, or null.
create function private.as_date(value jsonb, path text) returns date
language plpgsql set search_path = ''
as $$
declare
  day date;
begin
  if not private.present(value) then
    return null;
  end if;
  if jsonb_typeof(value) <> 'string' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  if (value #>> '{}') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    begin
      day := (value #>> '{}')::date;
    exception when others then
      day := null;
    end;
  end if;
  if day is null then
    perform private.reject('VALIDATION_FAILED', path, 'format');
  end if;
  return day;
end $$;

-- A moment that has passed, or null. A sender's clock may run five minutes fast.
create function private.as_past(value jsonb, path text) returns timestamptz
language plpgsql set search_path = ''
as $$
declare
  moment timestamptz := private.as_time(value, path, false);
begin
  if moment > now() + interval '5 minutes' then
    perform private.reject('VALIDATION_FAILED', path, 'range');
  end if;
  return moment;
end $$;

-- A point that may be unknown.
create function private.as_spot(value jsonb, path text) returns extensions.geography
language plpgsql set search_path = ''
as $$
begin
  if not private.present(value) then
    return null;
  end if;
  return private.as_point(value, path);
end $$;

-- An amount range and what it is charged per. Both ends are unknown, or both
-- are known with the lower first, and a known amount names its basis.
create function private.as_money(
  item jsonb, path text, low_key text, high_key text, bases text[],
  out low integer, out high integer, out basis text, out covers integer
) returns record
language plpgsql set search_path = ''
as $$
begin
  low := private.as_count(item -> low_key, path || '.' || low_key, 0, 2000000000);
  high := private.as_count(item -> high_key, path || '.' || high_key, 0, 2000000000);
  basis := private.as_enum(item -> 'basis', path || '.basis', bases, false);
  covers := private.as_count(item -> 'coversPeople', path || '.coversPeople', 1, 20);
  if low is null and high is not null then
    perform private.reject('VALIDATION_FAILED', path || '.' || low_key, 'required');
  end if;
  if high is null and low is not null then
    perform private.reject('VALIDATION_FAILED', path || '.' || high_key, 'required');
  end if;
  if high < low then
    perform private.reject('VALIDATION_FAILED', path || '.' || high_key, 'range');
  end if;
  if low is not null and basis is null then
    perform private.reject('VALIDATION_FAILED', path || '.basis', 'required');
  end if;
end $$;

-- Opening hours in Manila time: seven days from Monday, each closed or with one
-- or two spans in minutes after midnight, in order and not overlapping. A span
-- past midnight is split across two days.
create function private.as_hours(value jsonb, path text) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  day jsonb;
  span jsonb;
  day_no integer;
  span_no integer;
  day_path text;
  span_path text;
  closed boolean;
  opens integer;
  closes integer;
  last_close integer;
begin
  if not private.present(value) then
    return null;
  end if;
  perform private.exact_keys(value, array['timezone', 'days'], path);
  perform private.as_enum(value -> 'timezone', path || '.timezone', array['Asia/Manila']);
  perform private.as_list(value -> 'days', path || '.days', 7, 7);
  for day, day_no in
    select e.element, e.n - 1
    from jsonb_array_elements(value -> 'days') with ordinality as e (element, n)
  loop
    day_path := path || '.days.' || day_no;
    perform private.exact_keys(day, array['closed', 'intervals'], day_path);
    closed := private.as_flag(day -> 'closed', day_path || '.closed');
    perform private.as_list(day -> 'intervals', day_path || '.intervals', 2);
    if closed <> (jsonb_array_length(day -> 'intervals') = 0) then
      perform private.reject('VALIDATION_FAILED', day_path || '.intervals', 'length');
    end if;
    last_close := 0;
    for span, span_no in
      select e.element, e.n - 1
      from jsonb_array_elements(day -> 'intervals') with ordinality as e (element, n)
    loop
      span_path := day_path || '.intervals.' || span_no;
      perform private.exact_keys(span, array['opens', 'closes'], span_path);
      opens := private.as_int(span -> 'opens', span_path || '.opens', 0, 1440);
      closes := private.as_int(span -> 'closes', span_path || '.closes', 0, 1440);
      if closes <= opens then
        perform private.reject('VALIDATION_FAILED', span_path || '.closes', 'range');
      end if;
      if opens < last_close then
        perform private.reject('VALIDATION_FAILED', span_path || '.opens', 'range');
      end if;
      last_close := closes;
    end loop;
  end loop;
  return value;
end $$;

-- Opening -----------------------------------------------------------------------

-- Copies the routes, legs, fees, offers and photos of one revision into
-- another revision of the same place. Routes and uploads keep their IDs;
-- fees, offers and photo rows get new ones.
create function private.copy_listing(p_source uuid, p_target uuid) returns void
language sql volatile set search_path = ''
as $$
  insert into app.route_versions (
    revision_id, route_id, place_id, direction, variant, origin_name, destination_name,
    origin_point, destination_point, source_label, verified_at, fare_updated_at,
    availability, access_notes, seasonality_notes, parking_notes)
  select p_target, v.route_id, v.place_id, v.direction, v.variant, v.origin_name,
    v.destination_name, v.origin_point, v.destination_point, v.source_label, v.verified_at,
    v.fare_updated_at, v.availability, v.access_notes, v.seasonality_notes, v.parking_notes
  from app.route_versions v where v.revision_id = p_source;
  insert into app.route_legs (
    revision_id, route_id, sequence, mode, from_name, to_name, from_point, to_point,
    signboard, meters, travel_minutes, wait_minutes, effort, fare_min_centavos,
    fare_max_centavos, fare_basis, fare_covers_people, operating_notes, transfer_notes)
  select p_target, l.route_id, l.sequence, l.mode, l.from_name, l.to_name, l.from_point,
    l.to_point, l.signboard, l.meters, l.travel_minutes, l.wait_minutes, l.effort,
    l.fare_min_centavos, l.fare_max_centavos, l.fare_basis, l.fare_covers_people,
    l.operating_notes, l.transfer_notes
  from app.route_legs l where l.revision_id = p_source;
  insert into app.prices (
    revision_id, route_id, kind, label, amount_min_centavos, amount_max_centavos, basis,
    covers_people, is_optional, unit_label, notes, updated_at)
  select p_target, p.route_id, p.kind, p.label, p.amount_min_centavos, p.amount_max_centavos,
    p.basis, p.covers_people, p.is_optional, p.unit_label, p.notes, p.updated_at
  from app.prices p where p.revision_id = p_source;
  insert into app.offers (
    revision_id, title, description, inclusions, exclusions, amount_min_centavos,
    amount_max_centavos, basis, covers_people, valid_from, valid_until, terms)
  select p_target, o.title, o.description, o.inclusions, o.exclusions, o.amount_min_centavos,
    o.amount_max_centavos, o.basis, o.covers_people, o.valid_from, o.valid_until, o.terms
  from app.offers o where o.revision_id = p_source;
  -- The approved image path stays behind: the copy is approved on its own.
  insert into app.photos (place_id, revision_id, asset_id, display_order, alt_text)
  select ph.place_id, p_target, ph.asset_id, ph.display_order, ph.alt_text
  from app.photos ph where ph.revision_id = p_source;
$$;

-- A place has one open revision at a time. A new one starts as a copy of the
-- published revision, or of a rejected revision that started from it, so no
-- draft is ever built on a listing the public no longer sees.
create function api.open_draft_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'open_draft_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  receipt jsonb;
  key uuid;
  place uuid;
  source uuid;
  expected uuid;
  pointer uuid;
  origin record;
  revision uuid;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_command(actor);
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['idempotencyKey', 'issuedAt', 'placeId',
      'sourceRevisionId', 'expectedPublishedRevisionId']);
    if not private.can_contribute() then
      perform private.reject('FORBIDDEN', 'email', 'unconfirmed');
    end if;
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      -- A receipt is not a pass: it is returned only while access still holds.
      if not private.can_manage_place((receipt ->> 'placeId')::uuid) then
        perform private.reject('NOT_FOUND');
      end if;
      return private.ok(receipt, true);
    end if;
    key := (request ->> 'idempotencyKey')::uuid;
    place := private.as_uuid(request -> 'placeId', 'placeId');
    -- Both are sent even when null: no source means an empty draft, and no
    -- expected revision means the sender believes nothing is published.
    perform private.need_keys(request, array['sourceRevisionId', 'expectedPublishedRevisionId']);
    source := private.as_uuid(request -> 'sourceRevisionId', 'sourceRevisionId', false);
    expected := private.as_uuid(
      request -> 'expectedPublishedRevisionId', 'expectedPublishedRevisionId', false);

    if private.lock_place(place) is null or not private.can_manage_place(place) then
      perform private.reject('NOT_FOUND');
    end if;
    select p.published_revision_id into pointer from app.places p where p.id = place;
    if pointer is distinct from expected then
      perform private.reject('CONFLICT', 'expectedPublishedRevisionId', 'stale');
    end if;
    if exists (
      select 1 from private.revision_workflows w
      where w.place_id = place and w.status in ('draft', 'submitted')) then
      perform private.reject('CONFLICT', 'placeId', 'open_revision');
    end if;
    if source is null then
      -- Only a place that was never published may start from nothing.
      if pointer is not null then
        perform private.reject('VALIDATION_FAILED', 'sourceRevisionId', 'required');
      end if;
    else
      select w.status, w.base_revision_id into origin
      from private.revision_workflows w
      where w.revision_id = source and w.place_id = place;
      if not found then
        perform private.reject('NOT_FOUND', 'sourceRevisionId', 'unknown');
      end if;
      if source is distinct from pointer and not (origin.status = 'rejected'
        and origin.base_revision_id is not distinct from pointer) then
        perform private.reject('CONFLICT', 'sourceRevisionId', 'outdated');
      end if;
    end if;
    perform private.check_stored_drafts(actor);

    -- The left join keeps one row when there is no source, with every field null.
    insert into app.place_revisions (
      place_id, revision_no, name, category, kind, description, province_code, province_name,
      municipality_code, municipality_name, barangay_code, barangay_name, location, hours,
      contact, source_label)
    select place,
      (select coalesce(max(r.revision_no), 0) + 1 from app.place_revisions r
        where r.place_id = place),
      s.name, s.category, s.kind, s.description, s.province_code, s.province_name,
      s.municipality_code, s.municipality_name, s.barangay_code, s.barangay_name, s.location,
      s.hours, s.contact, s.source_label
    from (select 1) one
    left join app.place_revisions s on s.id = source
    returning id into revision;
    perform private.copy_listing(source, revision);

    insert into private.revision_workflows (revision_id, place_id, author_id, base_revision_id)
    values (revision, place, actor, pointer);
    perform private.audit(actor, key, 'draft.create', 'revision', revision, null, 'draft');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'placeId', place, 'revisionId', revision, 'baseRevisionId', pointer, 'editVersion', 1));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Saving ------------------------------------------------------------------------

-- Nothing else points at the rows of a draft, so they can simply go.
create function private.clear_draft(p_revision uuid) returns void
language sql volatile set search_path = ''
as $$
  delete from app.photos ph where ph.revision_id = p_revision;
  delete from app.prices p where p.revision_id = p_revision;
  delete from app.offers o where o.revision_id = p_revision;
  delete from app.route_legs l where l.revision_id = p_revision;
  delete from app.route_versions v where v.revision_id = p_revision;
$$;

-- A route nobody ever published lives only while a revision uses it. A route
-- that was published keeps that revision for good, so this never removes one.
create function private.drop_unused_routes(p_place uuid) returns void
language sql volatile set search_path = ''
as $$
  delete from app.routes r
  where r.place_id = p_place
    and not exists (select 1 from app.route_versions v where v.route_id = r.id)
$$;

-- Replaces everything a draft holds with the listing sent. It raises on the
-- first rule the listing breaks, which undoes the whole save. Lists keep their
-- order: a leg's place in its list is its sequence, and a photo's its position.
create function private.replace_draft(p_place uuid, p_revision uuid, content jsonb) returns void
language plpgsql volatile set search_path = ''
as $$
declare
  part jsonb;
  area jsonb;
  item jsonb;
  leg jsonb;
  item_no integer;
  leg_no integer;
  path text;
  leg_path text;
  item_id uuid;
  route uuid;
  holder uuid;
  heading text;
  choice text;
  fee text;
  starts date;
  ends date;
  known record;
  money record;
begin
  perform private.exact_keys(
    content, array['place', 'routes', 'prices', 'offers', 'photos'], 'content');

  part := content -> 'place';
  perform private.exact_keys(part, array['name', 'category', 'kind', 'description', 'area',
    'location', 'hours', 'contact', 'sourceLabel'], 'content.place');
  area := part -> 'area';
  perform private.exact_keys(area, array['provinceCode', 'provinceName', 'municipalityCode',
    'municipalityName', 'barangayCode', 'barangayName'], 'content.place.area');
  -- Public contact details are personal data. They wait for the notice and
  -- the consent record of the privacy phase.
  if private.present(part -> 'contact') then
    perform private.reject('VALIDATION_FAILED', 'content.place.contact', 'unavailable');
  end if;
  update app.place_revisions r set
    name = private.as_text(part -> 'name', 'content.place.name', 160),
    category = private.as_enum(part -> 'category', 'content.place.category', array[
      'restaurant', 'cafe', 'beach', 'resort', 'waterfall', 'viewpoint', 'attraction'], false),
    kind = private.as_enum(part -> 'kind', 'content.place.kind',
      array['business', 'public_attraction'], false),
    description = private.as_prose(part -> 'description', 'content.place.description', 5000),
    province_code = private.as_text(
      area -> 'provinceCode', 'content.place.area.provinceCode', 32),
    province_name = private.as_text(
      area -> 'provinceName', 'content.place.area.provinceName', 160),
    municipality_code = private.as_text(
      area -> 'municipalityCode', 'content.place.area.municipalityCode', 32),
    municipality_name = private.as_text(
      area -> 'municipalityName', 'content.place.area.municipalityName', 160),
    barangay_code = private.as_text(
      area -> 'barangayCode', 'content.place.area.barangayCode', 32),
    barangay_name = private.as_text(
      area -> 'barangayName', 'content.place.area.barangayName', 160),
    location = private.as_spot(part -> 'location', 'content.place.location'),
    hours = private.as_hours(part -> 'hours', 'content.place.hours'),
    contact = null,
    source_label = private.as_text(part -> 'sourceLabel', 'content.place.sourceLabel', 160)
  where r.id = p_revision;

  perform private.clear_draft(p_revision);

  perform private.as_list(content -> 'routes', 'content.routes', 8);
  for item, item_no in
    select e.element, e.n - 1
    from jsonb_array_elements(content -> 'routes') with ordinality as e (element, n)
  loop
    path := 'content.routes.' || item_no;
    perform private.exact_keys(item, array['routeId', 'direction', 'variant', 'origin',
      'destination', 'sourceLabel', 'verifiedAt', 'fareUpdatedAt', 'availability',
      'accessNotes', 'seasonalityNotes', 'parkingNotes', 'legs'], path);
    route := private.as_uuid(item -> 'routeId', path || '.routeId');
    heading := private.as_enum(
      item -> 'direction', path || '.direction', array['to_place', 'from_place']);
    choice := private.as_enum(
      item -> 'variant', path || '.variant', array['commute', 'own_vehicle']);

    -- A route keeps its ID, direction and variant for life, because the copies
    -- travelers saved point at it. An ID is new, or already this place's. The
    -- draft's own rows are gone by now, so any version found is another
    -- revision's, and none found leaves both fields null and the route free.
    select r.place_id into holder from app.routes r where r.id = route;
    if not found then
      insert into app.routes (id, place_id) values (route, p_place);
    elsif holder <> p_place then
      perform private.reject('VALIDATION_FAILED', path || '.routeId', 'taken');
    elsif exists (
      select 1 from app.route_tombstones t
      where t.route_id = route and t.reason = 'removed') then
      -- Travelers were told this route is gone. A new route takes a new ID.
      perform private.reject('VALIDATION_FAILED', path || '.routeId', 'removed');
    elsif exists (
      select 1 from app.route_versions v
      where v.revision_id = p_revision and v.route_id = route) then
      perform private.reject('VALIDATION_FAILED', path || '.routeId', 'duplicate');
    else
      select v.direction, v.variant into known
      from app.route_versions v where v.route_id = route limit 1;
      if known.direction <> heading then
        perform private.reject('VALIDATION_FAILED', path || '.direction', 'immutable');
      end if;
      if known.variant <> choice then
        perform private.reject('VALIDATION_FAILED', path || '.variant', 'immutable');
      end if;
    end if;

    perform private.exact_keys(item -> 'origin', array['name', 'point'], path || '.origin');
    perform private.exact_keys(
      item -> 'destination', array['name', 'point'], path || '.destination');
    insert into app.route_versions (
      revision_id, route_id, place_id, direction, variant, origin_name, destination_name,
      origin_point, destination_point, source_label, verified_at, fare_updated_at,
      availability, access_notes, seasonality_notes, parking_notes)
    values (
      p_revision, route, p_place, heading, choice,
      private.as_text(item #> '{origin,name}', path || '.origin.name', 160),
      private.as_text(item #> '{destination,name}', path || '.destination.name', 160),
      private.as_spot(item #> '{origin,point}', path || '.origin.point'),
      private.as_spot(item #> '{destination,point}', path || '.destination.point'),
      private.as_text(item -> 'sourceLabel', path || '.sourceLabel', 160),
      private.as_past(item -> 'verifiedAt', path || '.verifiedAt'),
      private.as_past(item -> 'fareUpdatedAt', path || '.fareUpdatedAt'),
      private.as_enum(item -> 'availability', path || '.availability',
        array['unknown', 'open', 'seasonal', 'closed']),
      private.as_prose(item -> 'accessNotes', path || '.accessNotes', 2000),
      private.as_prose(item -> 'seasonalityNotes', path || '.seasonalityNotes', 2000),
      private.as_prose(item -> 'parkingNotes', path || '.parkingNotes', 2000));

    perform private.as_list(item -> 'legs', path || '.legs', 20);
    for leg, leg_no in
      select e.element, e.n - 1
      from jsonb_array_elements(item -> 'legs') with ordinality as e (element, n)
    loop
      leg_path := path || '.legs.' || leg_no;
      perform private.exact_keys(leg, array['mode', 'fromName', 'toName', 'fromPoint',
        'toPoint', 'signboard', 'meters', 'travelMinutes', 'waitMinutes', 'effort', 'fare',
        'operatingNotes', 'transferNotes'], leg_path);
      perform private.exact_keys(leg -> 'fare',
        array['minCentavos', 'maxCentavos', 'basis', 'coversPeople'], leg_path || '.fare');
      select * into money from private.as_money(leg -> 'fare', leg_path || '.fare',
        'minCentavos', 'maxCentavos', array['person', 'vehicle', 'group']);
      insert into app.route_legs (
        revision_id, route_id, sequence, mode, from_name, to_name, from_point, to_point,
        signboard, meters, travel_minutes, wait_minutes, effort, fare_min_centavos,
        fare_max_centavos, fare_basis, fare_covers_people, operating_notes, transfer_notes)
      values (
        p_revision, route, leg_no + 1,
        private.as_enum(leg -> 'mode', leg_path || '.mode', array['walk', 'jeepney',
          'tricycle', 'habal_habal', 'bus', 'van', 'boat', 'train', 'car', 'other']),
        private.as_text(leg -> 'fromName', leg_path || '.fromName', 160),
        private.as_text(leg -> 'toName', leg_path || '.toName', 160),
        private.as_spot(leg -> 'fromPoint', leg_path || '.fromPoint'),
        private.as_spot(leg -> 'toPoint', leg_path || '.toPoint'),
        private.as_text(leg -> 'signboard', leg_path || '.signboard', 160),
        private.as_count(leg -> 'meters', leg_path || '.meters', 0, 1000000),
        private.as_count(leg -> 'travelMinutes', leg_path || '.travelMinutes', 0, 1440),
        private.as_count(leg -> 'waitMinutes', leg_path || '.waitMinutes', 0, 1440),
        private.as_count(leg -> 'effort', leg_path || '.effort', 1, 5),
        money.low, money.high, money.basis, money.covers,
        private.as_prose(leg -> 'operatingNotes', leg_path || '.operatingNotes', 2000),
        private.as_prose(leg -> 'transferNotes', leg_path || '.transferNotes', 2000));
    end loop;
  end loop;

  perform private.as_list(content -> 'prices', 'content.prices', 40);
  for item, item_no in
    select e.element, e.n - 1
    from jsonb_array_elements(content -> 'prices') with ordinality as e (element, n)
  loop
    path := 'content.prices.' || item_no;
    perform private.exact_keys(item, array['priceId', 'routeId', 'kind', 'label',
      'amountMinCentavos', 'amountMaxCentavos', 'basis', 'coversPeople', 'optional',
      'unitLabel', 'notes'], path);
    item_id := private.as_uuid(item -> 'priceId', path || '.priceId');
    -- The draft's old rows are gone, so a hit is an earlier row of this save or
    -- a row of another revision.
    select p.revision_id into holder from app.prices p where p.id = item_id;
    if found then
      perform private.reject('VALIDATION_FAILED', path || '.priceId',
        case when holder = p_revision then 'duplicate' else 'taken' end);
    end if;
    fee := private.as_enum(item -> 'kind', path || '.kind',
      array['entrance', 'guide', 'rental', 'fuel', 'toll', 'parking', 'other']);
    route := private.as_uuid(item -> 'routeId', path || '.routeId', false);
    -- Fuel, toll and parking belong to one route. Any other fee is the place's.
    if route is null and fee in ('fuel', 'toll', 'parking') then
      perform private.reject('VALIDATION_FAILED', path || '.routeId', 'required');
    end if;
    if route is not null and fee not in ('fuel', 'toll', 'parking') then
      perform private.reject('VALIDATION_FAILED', path || '.routeId', 'not_allowed');
    end if;
    if route is not null and not exists (
      select 1 from app.route_versions v
      where v.revision_id = p_revision and v.route_id = route) then
      perform private.reject('VALIDATION_FAILED', path || '.routeId', 'unknown');
    end if;
    select * into money from private.as_money(item, path, 'amountMinCentavos',
      'amountMaxCentavos', array['person', 'vehicle', 'group', 'item']);
    insert into app.prices (
      id, revision_id, route_id, kind, label, amount_min_centavos, amount_max_centavos,
      basis, covers_people, is_optional, unit_label, notes)
    values (
      item_id, p_revision, route, fee,
      private.as_text(item -> 'label', path || '.label', 160, true),
      money.low, money.high, money.basis, money.covers,
      private.as_flag(item -> 'optional', path || '.optional'),
      private.as_text(item -> 'unitLabel', path || '.unitLabel', 160),
      private.as_prose(item -> 'notes', path || '.notes', 2000));
  end loop;

  perform private.as_list(content -> 'offers', 'content.offers', 12);
  for item, item_no in
    select e.element, e.n - 1
    from jsonb_array_elements(content -> 'offers') with ordinality as e (element, n)
  loop
    path := 'content.offers.' || item_no;
    perform private.exact_keys(item, array['offerId', 'title', 'description', 'inclusions',
      'exclusions', 'amountMinCentavos', 'amountMaxCentavos', 'basis', 'coversPeople',
      'validFrom', 'validUntil', 'terms'], path);
    item_id := private.as_uuid(item -> 'offerId', path || '.offerId');
    select o.revision_id into holder from app.offers o where o.id = item_id;
    if found then
      perform private.reject('VALIDATION_FAILED', path || '.offerId',
        case when holder = p_revision then 'duplicate' else 'taken' end);
    end if;
    select * into money from private.as_money(item, path, 'amountMinCentavos',
      'amountMaxCentavos', array['person', 'vehicle', 'group', 'item']);
    starts := private.as_date(item -> 'validFrom', path || '.validFrom');
    ends := private.as_date(item -> 'validUntil', path || '.validUntil');
    if ends < starts then
      perform private.reject('VALIDATION_FAILED', path || '.validUntil', 'range');
    end if;
    insert into app.offers (
      id, revision_id, title, description, inclusions, exclusions, amount_min_centavos,
      amount_max_centavos, basis, covers_people, valid_from, valid_until, terms)
    values (
      item_id, p_revision,
      private.as_text(item -> 'title', path || '.title', 160, true),
      private.as_prose(item -> 'description', path || '.description', 5000),
      private.as_prose(item -> 'inclusions', path || '.inclusions', 2000),
      private.as_prose(item -> 'exclusions', path || '.exclusions', 2000),
      money.low, money.high, money.basis, money.covers, starts, ends,
      private.as_prose(item -> 'terms', path || '.terms', 2000));
  end loop;

  -- A photo points at an upload of the same place. Whether the upload is ready
  -- to show is asked when the draft is submitted.
  perform private.as_list(content -> 'photos', 'content.photos', 12);
  for item, item_no in
    select e.element, e.n - 1
    from jsonb_array_elements(content -> 'photos') with ordinality as e (element, n)
  loop
    path := 'content.photos.' || item_no;
    perform private.exact_keys(item, array['assetId', 'altText'], path);
    item_id := private.as_uuid(item -> 'assetId', path || '.assetId');
    if not exists (
      select 1 from private.media_assets a where a.id = item_id and a.place_id = p_place) then
      perform private.reject('VALIDATION_FAILED', path || '.assetId', 'unknown');
    end if;
    if exists (
      select 1 from app.photos ph
      where ph.revision_id = p_revision and ph.asset_id = item_id) then
      perform private.reject('VALIDATION_FAILED', path || '.assetId', 'duplicate');
    end if;
    insert into app.photos (place_id, revision_id, asset_id, display_order, alt_text)
    values (p_place, p_revision, item_id, item_no + 1,
      private.as_text(item -> 'altText', path || '.altText', 500));
  end loop;

  perform private.drop_unused_routes(p_place);
end $$;

-- What every command on a draft starts with: the place's lock, the draft's
-- own lock, then the sender's authority, the draft's state and its version.
-- A draft that is missing and one the sender may not touch look the same.
create function private.lock_draft(p_revision uuid, p_expected integer) returns uuid
language plpgsql volatile set search_path = ''
as $$
declare
  place uuid;
  draft record;
begin
  select w.place_id into place
  from private.revision_workflows w where w.revision_id = p_revision;
  perform private.lock_place(place);
  select w.status, w.edit_version into draft
  from private.revision_workflows w where w.revision_id = p_revision for update;
  if not found or not private.can_manage_place(place) then
    perform private.reject('NOT_FOUND');
  end if;
  if draft.status <> 'draft' then
    perform private.reject('CONFLICT', 'revisionId', 'not_draft');
  end if;
  if draft.edit_version <> p_expected then
    perform private.reject('CONFLICT', 'expectedEditVersion', 'stale');
  end if;
  return place;
end $$;

-- A save replaces the whole draft, so reordering legs is one step and a field
-- left out can never linger. It applies only to the version the sender read.
create function api.save_draft_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'save_draft_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  receipt jsonb;
  key uuid;
  revision uuid;
  expected integer;
  place uuid;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_command(actor);
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request,
      array['idempotencyKey', 'issuedAt', 'revisionId', 'expectedEditVersion', 'content']);
    -- The listing is the one large field. The limit is on the body as parsed.
    if octet_length(request::text) > 524288 then
      perform private.reject('TOO_LARGE');
    end if;
    if not private.can_contribute() then
      perform private.reject('FORBIDDEN', 'email', 'unconfirmed');
    end if;
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      -- A receipt is not a pass: it is returned only while access still holds.
      if not private.can_manage_place((receipt ->> 'placeId')::uuid) then
        perform private.reject('NOT_FOUND');
      end if;
      return private.ok(receipt, true);
    end if;
    key := (request ->> 'idempotencyKey')::uuid;
    revision := private.as_uuid(request -> 'revisionId', 'revisionId');
    expected := private.as_int(
      request -> 'expectedEditVersion', 'expectedEditVersion', 1, 2147483647);
    perform private.need_keys(request, array['content']);

    place := private.lock_draft(revision, expected);
    perform private.replace_draft(place, revision, request -> 'content');
    update private.revision_workflows w set edit_version = w.edit_version + 1
    where w.revision_id = revision;
    perform private.audit(actor, key, 'draft.save', 'revision', revision, 'draft', 'draft');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'placeId', place, 'revisionId', revision, 'editVersion', expected + 1));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Discarding --------------------------------------------------------------------

-- Removes a draft and everything only it holds. Uploads stay, and so does
-- every route that another revision still uses.
create function api.discard_draft_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'discard_draft_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  receipt jsonb;
  key uuid;
  revision uuid;
  expected integer;
  place uuid;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_command(actor);
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request,
      array['idempotencyKey', 'issuedAt', 'revisionId', 'expectedEditVersion']);
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      -- A receipt is not a pass: it is returned only while access still holds.
      if not private.can_manage_place((receipt ->> 'placeId')::uuid) then
        perform private.reject('NOT_FOUND');
      end if;
      return private.ok(receipt, true);
    end if;
    key := (request ->> 'idempotencyKey')::uuid;
    revision := private.as_uuid(request -> 'revisionId', 'revisionId');
    expected := private.as_int(
      request -> 'expectedEditVersion', 'expectedEditVersion', 1, 2147483647);

    place := private.lock_draft(revision, expected);
    perform private.clear_draft(revision);
    delete from private.revision_workflows w where w.revision_id = revision;
    delete from app.place_revisions r where r.id = revision;
    perform private.drop_unused_routes(place);
    perform private.audit(actor, key, 'draft.discard', 'revision', revision, 'draft', 'discarded');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'placeId', place, 'revisionId', revision, 'status', 'discarded'));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Submitting --------------------------------------------------------------------

-- Everything a draft still lacks before a reviewer can read it as a listing,
-- as field errors, or null when it lacks nothing. A route is named by its ID
-- and a photo by its upload, because a draft reads back in an order of its
-- own; a leg keeps its place in the list. Fares, times, distances, hours and
-- notes may stay unknown.
create function private.submission_problems(p_revision uuid) returns jsonb
language sql stable set search_path = ''
as $$
  with route as (
    select v.route_id, v.variant, 'content.routes.' || v.route_id as path, v.origin_name,
      v.origin_point, v.destination_name, v.destination_point, v.source_label
    from app.route_versions v
    where v.revision_id = p_revision
  ),
  problem (path, reason) as (
    select 'content.place.' || f.name, 'required'
    from app.place_revisions r
    cross join lateral (values
      ('name', r.name is null), ('category', r.category is null), ('kind', r.kind is null),
      ('area.municipalityCode', r.municipality_code is null),
      ('area.municipalityName', r.municipality_name is null),
      ('location', r.location is null), ('sourceLabel', r.source_label is null)
    ) as f (name, missing)
    where r.id = p_revision and f.missing
    union all
    select 'content.routes', 'required'
    where not exists (select 1 from route)
    union all
    select t.path || '.' || f.name, 'required'
    from route t
    cross join lateral (values
      ('origin.name', t.origin_name is null), ('origin.point', t.origin_point is null),
      ('destination.name', t.destination_name is null),
      ('destination.point', t.destination_point is null),
      ('sourceLabel', t.source_label is null),
      ('legs', not exists (
        select 1 from app.route_legs l
        where l.revision_id = p_revision and l.route_id = t.route_id))
    ) as f (name, missing)
    where f.missing
    union all
    select t.path || '.legs.' || (l.sequence - 1) || '.' || f.name, 'required'
    from route t
    join app.route_legs l on l.revision_id = p_revision and l.route_id = t.route_id
    cross join lateral (values
      ('fromName', l.from_name is null), ('toName', l.to_name is null),
      ('effort', l.effort is null)
    ) as f (name, missing)
    where f.missing
    union all
    -- A drive states its fuel, toll and parking, each as an amount, a zero or
    -- an unknown. A missing entry would read as no cost at all.
    select t.path || '.prices.' || k.kind, 'required'
    from route t
    cross join unnest(array['fuel', 'toll', 'parking']) as k (kind)
    where t.variant = 'own_vehicle' and not exists (
      select 1 from app.prices p
      where p.revision_id = p_revision and p.route_id = t.route_id and p.kind = k.kind)
    union all
    select 'content.photos.' || ph.asset_id,
      case when a.state <> 'ready' then 'not_ready' else 'rights_unconfirmed' end
    from app.photos ph
    join private.media_assets a on a.id = ph.asset_id
    where ph.revision_id = p_revision and (a.state <> 'ready' or not a.rights_confirmed)
  )
  select jsonb_object_agg(path, reason) from problem
$$;

-- Sends the draft to review exactly as the sender last read it. From here it
-- is frozen: a reviewer publishes it or rejects it, and the place takes no
-- other draft meanwhile.
create function api.submit_revision_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'submit_revision_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  failure_hint text;
  receipt jsonb;
  key uuid;
  revision uuid;
  expected integer;
  place uuid;
  problems jsonb;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_command(actor);
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request,
      array['idempotencyKey', 'issuedAt', 'revisionId', 'expectedEditVersion']);
    if not private.can_contribute() then
      perform private.reject('FORBIDDEN', 'email', 'unconfirmed');
    end if;
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      -- A receipt is not a pass: it is returned only while access still holds.
      if not private.can_manage_place((receipt ->> 'placeId')::uuid) then
        perform private.reject('NOT_FOUND');
      end if;
      return private.ok(receipt, true);
    end if;
    key := (request ->> 'idempotencyKey')::uuid;
    revision := private.as_uuid(request -> 'revisionId', 'revisionId');
    expected := private.as_int(
      request -> 'expectedEditVersion', 'expectedEditVersion', 1, 2147483647);

    place := private.lock_draft(revision, expected);
    -- A reviewer needs someone to answer for the place: a member, or a creator
    -- whose claim is still waiting. Provisional access alone lets nothing
    -- reach review.
    if not exists (
        select 1 from private.place_members m
        where m.place_id = place and m.user_id = actor and m.revoked_at is null)
      and not exists (
        select 1 from private.management_claims c
        where c.place_id = place and c.claimant_id = actor and c.status = 'pending') then
      perform private.reject('CONFLICT', 'placeId', 'claim_required');
    end if;
    problems := private.submission_problems(revision);
    if problems is not null then
      raise exception using
        errcode = 'SL000', message = 'VALIDATION_FAILED', detail = problems::text;
    end if;
    perform private.use_daily_quota(actor, 'submit_revision', 20, 'submissions_per_day');

    update private.revision_workflows w set status = 'submitted', submitted_at = now()
    where w.revision_id = revision;
    perform private.audit(
      actor, key, 'revision.submit', 'revision', revision, 'draft', 'submitted');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'placeId', place, 'revisionId', revision, 'status', 'submitted',
      'editVersion', expected, 'submittedAt', private.iso(now())));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail,
      failure_hint = pg_exception_hint;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb,
      nullif(failure_hint, '')::integer);
  end;
end $$;

-- Grants. Nothing here is callable until listed, and visitors get none of it.
grant execute on function
  api.get_draft_v1(jsonb),
  api.open_draft_v1(jsonb),
  api.save_draft_v1(jsonb),
  api.discard_draft_v1(jsonb),
  api.submit_revision_v1(jsonb)
to authenticated;

-- The read runs as the caller, so the caller needs the helper it uses.
grant execute on function
  private.draft_content(uuid)
to authenticated;
