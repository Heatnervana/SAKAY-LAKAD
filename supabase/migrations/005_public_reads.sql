-- 005: the public read RPCs. Plans: docs/04-backend.md, docs/backend/read-contracts.md,
-- docs/backend/summaries.md and docs/backend/transactions.md.
--
-- Each RPC takes the JSON body as its one argument, so unknown fields are
-- rejected here and not by the transport. Each returns the common envelope:
--   { ok: true, data, meta }  or  { ok: false, error, meta }
-- Reads run as the caller (SECURITY INVOKER) and always go through the
-- published views. They are VOLATILE because every call spends shared budget.

-- One row of project settings. Only migrations and operators write it.
create table private.settings (
  singleton boolean primary key default true check (singleton),
  pilot_municipality_code text check (char_length(pilot_municipality_code) between 1 and 32)
);
insert into private.settings default values;
alter table private.settings enable row level security;

create function private.pilot_municipality_code() returns text
language sql stable security definer set search_path = ''
as $$ select pilot_municipality_code from private.settings $$;

-- Envelope ------------------------------------------------------------------

create function private.iso(moment timestamptz) returns text
language sql stable set search_path = ''
as $$ select to_char(moment at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') $$;

create function private.meta(replayed boolean default false) returns jsonb
language sql volatile set search_path = ''
as $$
  select jsonb_build_object(
    'requestId', gen_random_uuid(),
    'serverTime', to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'replayed', replayed)
$$;

create function private.ok(data jsonb, replayed boolean default false) returns jsonb
language sql volatile set search_path = ''
as $$ select jsonb_build_object('ok', true, 'data', data, 'meta', private.meta(replayed)) $$;

-- Messages are fixed and safe to show. Clients translate by code.
create function private.failure(
  code text, field_errors jsonb default null, retry_after integer default null
) returns jsonb
language sql volatile set search_path = ''
as $$
  select jsonb_build_object(
    'ok', false,
    'error', jsonb_strip_nulls(jsonb_build_object(
      'code', code,
      'message', case code
        when 'BAD_REQUEST' then 'The request could not be read.'
        when 'VALIDATION_FAILED' then 'The request is not valid.'
        when 'UNAUTHENTICATED' then 'Sign in to continue.'
        when 'FORBIDDEN' then 'You do not have access to this.'
        when 'NOT_FOUND' then 'Not found.'
        when 'CONFLICT' then 'This changed since you last loaded it.'
        when 'KEY_REUSE' then 'This request key was already used for a different request.'
        when 'REQUEST_EXPIRED' then 'This request is too old to apply.'
        when 'TOO_LARGE' then 'The request is too large.'
        when 'RATE_LIMITED' then 'Too many requests. Try again later.'
        when 'UNAVAILABLE' then 'The service is busy. Try again.'
        else 'Something went wrong.'
      end,
      'fieldErrors', field_errors,
      'retryAfterSeconds', retry_after)),
    'meta', private.meta())
$$;

-- An expected failure. The RPC that catches SQLSTATE SL000 rolls back its
-- business work and answers with the code and the one field at fault.
-- This and every check that calls it stay VOLATILE, so the planner never runs
-- one ahead of time with constant arguments.
create function private.reject(code text, field text default null, reason text default null)
returns void
language plpgsql set search_path = ''
as $$
begin
  raise exception using
    errcode = 'SL000',
    message = code,
    detail = case when field is null then '' else jsonb_build_object(field, reason)::text end;
end $$;

-- Input checks. No coercion: a number sent as text is a type error. ---------

-- True when a field was sent with a value. Missing and null mean the same.
create function private.present(value jsonb) returns boolean
language sql immutable set search_path = ''
as $$ select value is not null and jsonb_typeof(value) <> 'null' $$;

create function private.check_keys(value jsonb, allowed text[], path text default '')
returns void
language plpgsql set search_path = ''
as $$
declare
  extra text;
begin
  if value is null or jsonb_typeof(value) <> 'object' then
    if path = '' then
      perform private.reject('BAD_REQUEST');
    end if;
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  select key into extra from jsonb_object_keys(value) as key
  where key <> all (allowed) order by key limit 1;
  if extra is not null then
    perform private.reject('VALIDATION_FAILED',
      case when path = '' then extra else path || '.' || extra end, 'unknown');
  end if;
end $$;

create function private.as_uuid(value jsonb, path text, required boolean default true)
returns uuid
language plpgsql set search_path = ''
as $$
begin
  if not private.present(value) then
    if required then
      perform private.reject('VALIDATION_FAILED', path, 'required');
    end if;
    return null;
  end if;
  if jsonb_typeof(value) <> 'string'
    or (value #>> '{}') !~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$' then
    perform private.reject('VALIDATION_FAILED', path, 'format');
  end if;
  return (value #>> '{}')::uuid;
end $$;

create function private.as_int(
  value jsonb, path text, lowest integer, highest integer, fallback integer default null
) returns integer
language plpgsql set search_path = ''
as $$
declare
  amount numeric;
begin
  if not private.present(value) then
    if fallback is null then
      perform private.reject('VALIDATION_FAILED', path, 'required');
    end if;
    return fallback;
  end if;
  if jsonb_typeof(value) <> 'number' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  amount := (value #>> '{}')::numeric;
  if amount <> trunc(amount) then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  if amount < lowest or amount > highest then
    perform private.reject('VALIDATION_FAILED', path, 'range');
  end if;
  return amount::integer;
end $$;

create function private.as_number(
  value jsonb, path text, lowest double precision, highest double precision
) returns double precision
language plpgsql set search_path = ''
as $$
declare
  amount double precision;
begin
  if not private.present(value) then
    perform private.reject('VALIDATION_FAILED', path, 'required');
  end if;
  if jsonb_typeof(value) <> 'number' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  amount := (value #>> '{}')::double precision;
  if amount < lowest or amount > highest then
    perform private.reject('VALIDATION_FAILED', path, 'range');
  end if;
  return amount;
end $$;

-- Trimmed text, or null when optional and blank. Control characters fail.
create function private.as_text(
  value jsonb, path text, longest integer, required boolean default false
) returns text
language plpgsql set search_path = ''
as $$
declare
  content text;
begin
  if not private.present(value) then
    if required then
      perform private.reject('VALIDATION_FAILED', path, 'required');
    end if;
    return null;
  end if;
  if jsonb_typeof(value) <> 'string' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  content := btrim(value #>> '{}', E' \t\n\r');
  if content ~ '[\x01-\x1F\x7F]' then
    perform private.reject('VALIDATION_FAILED', path, 'format');
  end if;
  if char_length(content) > longest then
    perform private.reject('VALIDATION_FAILED', path, 'length');
  end if;
  if content = '' then
    if required then
      perform private.reject('VALIDATION_FAILED', path, 'required');
    end if;
    return null;
  end if;
  return content;
end $$;

-- A point arrives with named fields and becomes longitude, latitude for PostGIS.
create function private.as_point(value jsonb, path text) returns extensions.geography
language plpgsql set search_path = ''
as $$
begin
  perform private.check_keys(value, array['latitude', 'longitude'], path);
  return extensions.st_setsrid(extensions.st_makepoint(
    private.as_number(value -> 'longitude', path || '.longitude', -180, 180),
    private.as_number(value -> 'latitude', path || '.latitude', -90, 90)), 4326)::extensions.geography;
end $$;

-- Chosen unit counts by charge key. A key must look like a charge key, so an
-- answer never repeats arbitrary text. Whether it belongs to the route is
-- checked against the publication later.
create function private.as_units(value jsonb, path text) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  choice record;
begin
  if not private.present(value) then
    return '{}'::jsonb;
  end if;
  if jsonb_typeof(value) <> 'object' then
    perform private.reject('VALIDATION_FAILED', path, 'type');
  end if;
  -- A route has at most 20 legs and a revision at most 40 prices.
  if (select count(*) from jsonb_object_keys(value)) > 60 then
    perform private.reject('VALIDATION_FAILED', path, 'length');
  end if;
  for choice in select e.name, e.amount from jsonb_each(value) as e (name, amount) order by e.name loop
    if choice.name !~ ('^(leg:[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}:[1-9][0-9]{0,2}'
      || '|price:[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12})$') then
      perform private.reject('VALIDATION_FAILED', path, 'format');
    end if;
    perform private.as_int(choice.amount, path || '.' || choice.name, 1, 20);
  end loop;
  return value;
end $$;

create function private.point_json(point extensions.geography) returns jsonb
language sql immutable set search_path = ''
as $$
  select case when point is not null then jsonb_build_object(
    'latitude', extensions.st_y(point::extensions.geometry),
    'longitude', extensions.st_x(point::extensions.geometry)) end
$$;

create function private.like_escape(term text) returns text
language sql immutable set search_path = ''
as $$ select replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') $$;

-- A cursor is base64url JSON: version, filter fingerprint, sort key and last
-- ID. It grants nothing; it only says where the next page of one search starts.
create function private.encode_cursor(fingerprint text, sort_key jsonb, last_id uuid) returns text
language sql stable set search_path = ''
as $$
  select translate(replace(encode(convert_to(jsonb_build_object(
    'v', 1, 'f', fingerprint, 'k', sort_key, 'id', last_id)::text, 'UTF8'), 'base64'), E'\n', ''),
    '+/=', '-_')
$$;

create function private.decode_cursor(token text) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  body jsonb;
begin
  begin
    body := convert_from(decode(
      rpad(translate(token, '-_', '+/'), 4 * ceil(length(token) / 4.0)::integer, '='), 'base64'),
      'UTF8')::jsonb;
  exception when others then
    body := null;
  end;
  if body is null or jsonb_typeof(body) <> 'object'
    or body -> 'v' is distinct from '1'::jsonb
    or jsonb_typeof(body -> 'f') is distinct from 'string'
    or jsonb_typeof(body -> 'id') is distinct from 'string'
    or (body ->> 'id') !~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$'
    or not coalesce(
      (jsonb_typeof(body -> 'k') = 'string' and char_length(body ->> 'k') <= 160)
      or (jsonb_typeof(body -> 'k') = 'number' and (body ->> 'k') ~ '^[0-9]{1,8}$'), false)
  then
    perform private.reject('VALIDATION_FAILED', 'cursor', 'format');
  end if;
  return body;
end $$;

-- Budgets -------------------------------------------------------------------

-- One atomic step: count the request unless the window is already full.
create function private.take(p_subject text, p_action text, p_bucket text, p_cap integer)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  taken integer;
begin
  insert into private.rate_buckets as b (subject_hash, action, window_start, request_count)
  values (p_subject, p_action || ':' || p_bucket, date_trunc(p_bucket, now(), 'UTC'), 1)
  on conflict (subject_hash, action, window_start) do update
    set request_count = b.request_count + 1
    where b.request_count < p_cap
  returning b.request_count into taken;
  return taken is not null;
end $$;

-- All public reads share one budget. Returns null when the read may go on,
-- or the seconds to wait. It takes no arguments, so a caller cannot pick a bucket.
create function private.charge_public_read() returns integer
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not private.take('global', 'public_read', 'minute', 600) then
    return greatest(1, 60 - floor(extract(second from clock_timestamp()))::integer);
  end if;
  if not private.take('global', 'public_read', 'day', 10000) then
    return greatest(1, ceil(extract(epoch from
      date_trunc('day', now(), 'UTC') + interval '1 day' - clock_timestamp()))::integer);
  end if;
  return null;
end $$;

-- Summaries -----------------------------------------------------------------

-- Every charge a traveler on one route may meet, with the units that apply.
-- A leg always carries a fare: null is unknown and zero is free. A place with
-- no entrance entry, or an own-vehicle route with no fuel, toll or parking
-- entry, has an unknown charge there, never a free one.
create function private.route_charges(
  p_revision uuid, p_route uuid, p_party integer, p_units jsonb
) returns table (
  key text, grp text, lo bigint, hi bigint, basis text, covers integer,
  chosen integer, units integer, solo_units integer, known boolean, assumption text,
  rank integer, ord integer, label text
)
language sql stable set search_path = ''
as $$
  with charges as (
    select 'leg:' || l.route_id || ':' || l.sequence as key, 'transport' as grp,
      l.fare_min_centavos::bigint as lo, l.fare_max_centavos::bigint as hi,
      l.fare_basis as basis, l.fare_covers_people as covers,
      0 as rank, l.sequence as ord, '' as label
    from app.route_legs l
    where l.revision_id = p_revision and l.route_id = p_route
    union all
    select 'price:' || p.id,
      case when p.is_optional then 'optionalCharges'
        when p.route_id is not null then 'transport' else 'otherFees' end,
      p.amount_min_centavos, p.amount_max_centavos, p.basis, p.covers_people,
      1, array_position(
        array['entrance', 'guide', 'rental', 'fuel', 'toll', 'parking', 'other'], p.kind), p.label
    from app.prices p
    where p.revision_id = p_revision and (p.route_id is null or p.route_id = p_route)
    union all
    select 'required:' || needed.kind,
      case when needed.kind = 'entrance' then 'otherFees' else 'transport' end,
      null, null, null, null, 2, needed.ord, ''
    from (values ('entrance', 1), ('fuel', 4), ('toll', 5), ('parking', 6)) as needed (kind, ord)
    join app.route_versions v on v.revision_id = p_revision and v.route_id = p_route
    where (needed.kind = 'entrance' or v.variant = 'own_vehicle')
      and not exists (
        select 1 from app.prices p
        where p.revision_id = p_revision and p.kind = needed.kind
          and (p.route_id is null or p.route_id = p_route))
  ),
  counted as (
    select c.*,
      case when jsonb_typeof(p_units -> c.key) = 'number' then (p_units ->> c.key)::integer end
        as chosen
    from charges c
  ),
  applied as (
    select c.*,
      case
        when c.basis = 'person' then p_party
        when c.basis in ('vehicle', 'group') and c.covers is not null
          then greatest(ceil(p_party::numeric / c.covers)::integer, coalesce(c.chosen, 0))
        when c.basis in ('vehicle', 'group')
          then coalesce(c.chosen, case when p_party = 1 then 1 end)
        when c.basis = 'item' then c.chosen
      end as units,
      case when c.basis in ('person', 'vehicle', 'group') then 1 end as solo_units
    from counted c
  )
  select a.key, a.grp, a.lo, a.hi, a.basis, a.covers, a.chosen, a.units, a.solo_units,
    a.lo is not null and (a.units is not null or a.hi = 0) as known,
    case
      when a.lo is null or a.hi = 0 or a.units is null then null
      when a.basis in ('vehicle', 'group') and a.covers is not null then 'capacity_needs_confirmation'
      when a.basis in ('vehicle', 'group') and a.chosen is not null then 'capacity_unchecked'
      when a.basis in ('vehicle', 'group') then 'one_unit_assumed'
    end as assumption,
    a.rank, a.ord, a.label
  from applied a
$$;

-- Why a chosen unit count cannot apply to this route, or null when all can.
create function private.unit_choice_error(
  p_revision uuid, p_route uuid, p_party integer, p_units jsonb
) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('unitsByCharge.' || choice.key, case
    when c.key is null then 'foreign'
    when c.basis = 'person' then 'person_basis'
    else 'capacity' end)
  from jsonb_object_keys(p_units) as choice (key)
  left join private.route_charges(p_revision, p_route, p_party, '{}') c on c.key = choice.key
  where c.key is null or c.basis = 'person'
    or (c.covers is not null
      and (p_units ->> choice.key)::integer < ceil(p_party::numeric / c.covers))
  order by choice.key
  limit 1
$$;

-- calculationVersion 1. The app repeats these rules for saved routes.
create function private.route_summary(
  p_revision uuid, p_route uuid, p_party integer default 1, p_units jsonb default '{}'
) returns jsonb
language sql stable set search_path = ''
as $$
  with charges as (
    select * from private.route_charges(p_revision, p_route, p_party, p_units)
  ),
  legs as (
    select l.sequence, l.mode, l.travel_minutes, l.wait_minutes, l.effort,
      'leg:' || l.route_id || ':' || l.sequence as key
    from app.route_legs l
    where l.revision_id = p_revision and l.route_id = p_route
  ),
  cost as (
    select jsonb_object_agg(g.name, jsonb_build_object(
      'knownSubtotalMin', g.known_min, 'knownSubtotalMax', g.known_max,
      'totalMin', case when g.complete then g.known_min end,
      'totalMax', case when g.complete then g.known_max end,
      'complete', g.complete, 'missing', g.missing, 'assumptions', g.assumptions)) as body
    from (
      select groups.name,
        coalesce(sum(c.lo * coalesce(c.units, 0)) filter (where c.known), 0) as known_min,
        coalesce(sum(c.hi * coalesce(c.units, 0)) filter (where c.known), 0) as known_max,
        coalesce(bool_and(c.known), true) as complete,
        coalesce(jsonb_agg(c.key order by c.rank, c.ord, c.label, c.key)
          filter (where not c.known), '[]') as missing,
        coalesce(jsonb_agg(jsonb_build_object('chargeKey', c.key, 'assumption', c.assumption)
          order by c.rank, c.ord, c.label, c.key)
          filter (where c.assumption is not null), '[]') as assumptions
      from (values ('transport'), ('otherFees'), ('optionalCharges')) as groups (name)
      left join charges c on c.grp = groups.name
      group by groups.name
    ) g
  ),
  travel as (
    select count(*) as leg_count,
      coalesce(bool_and(l.travel_minutes is not null), false) as complete,
      coalesce(sum(l.travel_minutes), 0) as total
    from legs l
  ),
  modes as (
    select l.mode, sum(l.travel_minutes) as minutes,
      array_position(array['walk', 'jeepney', 'tricycle', 'habal_habal', 'bus', 'van', 'boat',
        'train', 'car', 'other'], l.mode) as ord
    from legs l
    group by l.mode
  ),
  shares as (
    -- Largest remainder, so the rounded shares always add up to 100.
    select m.mode, m.ord,
      case when t.complete and t.total > 0 then
        (m.minutes * 100 / nullif(t.total, 0))::integer
        + case when row_number() over (
              order by (m.minutes * 100) % nullif(t.total, 0) desc, m.ord)
            <= 100 - sum(m.minutes * 100 / nullif(t.total, 0)) over ()
          then 1 else 0 end
      end as percent
    from modes m cross join travel t
  )
  select jsonb_build_object(
    'calculationVersion', 1,
    'partySize', p_party,
    'cost', (select body from cost),
    'startingFareCentavos', (
      select case when bool_and(c.lo is not null and (c.solo_units is not null or c.hi = 0))
        then sum(c.lo * coalesce(c.solo_units, 0)) end
      from charges c where c.grp = 'transport'),
    'time', (
      select jsonb_build_object(
        'totalMinutes', case
          when count(*) > 0 and bool_and(l.travel_minutes is not null and l.wait_minutes is not null)
          then sum(l.travel_minutes + l.wait_minutes) end,
        'knownMinutes', coalesce(sum(coalesce(l.travel_minutes, 0) + coalesce(l.wait_minutes, 0)), 0),
        'missing', coalesce((
          select jsonb_agg(gap.key order by gap.sequence, gap.part)
          from (
            select m.key || ':travel' as key, m.sequence, 1 as part from legs m
            where m.travel_minutes is null
            union all
            select m.key || ':wait', m.sequence, 2 from legs m where m.wait_minutes is null
          ) gap), '[]'))
      from legs l),
    'modes', coalesce((
      select jsonb_agg(jsonb_build_object('mode', s.mode, 'percent', s.percent) order by s.ord)
      from shares s), '[]'),
    'effort', (
      select jsonb_build_object('score', e.score, 'label', case
        when e.score <= 2 then 'easy' when e.score = 3 then 'moderate'
        when e.score >= 4 then 'tough' end)
      from (
        select case when count(*) > 0 and bool_and(l.effort is not null) then max(l.effort) end
          as score
        from legs l) e),
    'freshness', (
      select jsonb_build_object(
        'fareUpdatedAt', private.iso(v.fare_updated_at),
        'verifiedAt', private.iso(v.verified_at),
        'fare', case when v.fare_updated_at is null then 'unverified'
          when v.fare_updated_at < now() - interval '90 days' then 'outdated' else 'current' end,
        'verification', case when v.verified_at is null then 'unverified'
          when v.verified_at < now() - interval '180 days' then 'outdated' else 'current' end)
      from app.route_versions v
      where v.revision_id = p_revision and v.route_id = p_route))
$$;

-- Shared projections --------------------------------------------------------

create function private.prices_json(p_revision uuid, p_route uuid, every_route boolean)
returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'priceId', p.id, 'routeId', p.route_id, 'kind', p.kind, 'label', p.label,
    'amountMinCentavos', p.amount_min_centavos, 'amountMaxCentavos', p.amount_max_centavos,
    'basis', p.basis, 'coversPeople', p.covers_people, 'optional', p.is_optional,
    'unitLabel', p.unit_label, 'notes', p.notes)
    order by array_position(
      array['entrance', 'guide', 'rental', 'fuel', 'toll', 'parking', 'other'], p.kind),
      p.label, p.id), '[]')
  from app.prices p
  where p.revision_id = p_revision
    and (every_route or p.route_id is null or p.route_id = p_route)
$$;

create function private.offers_json(p_revision uuid) returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'offerId', o.id, 'title', o.title, 'description', o.description,
    'inclusions', o.inclusions, 'exclusions', o.exclusions,
    'amountMinCentavos', o.amount_min_centavos, 'amountMaxCentavos', o.amount_max_centavos,
    'basis', o.basis, 'coversPeople', o.covers_people,
    'validFrom', o.valid_from, 'validUntil', o.valid_until, 'terms', o.terms)
    order by o.title, o.id), '[]')
  from app.offers o
  where o.revision_id = p_revision
$$;

create function private.photos_json(p_revision uuid) returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'assetId', ph.asset_id, 'displayOrder', ph.display_order, 'altText', ph.alt_text)
    order by ph.display_order), '[]')
  from app.photos ph
  where ph.revision_id = p_revision
$$;

-- The route view gains the card order and the publication time. A card shows
-- the first choice: a route that is not closed, to the place, by commute, most
-- recently verified. Any other documented route follows in the same order.
create or replace view app.published_routes with (security_invoker = true) as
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
  v.parking_notes,
  p.published_at,
  row_number() over (
    partition by p.place_id
    order by v.availability <> 'closed' desc, v.direction = 'to_place' desc,
      v.variant = 'commute' desc, v.verified_at desc nulls last, v.route_id
  ) as choice_rank
from app.published_places p
join app.route_versions v on v.place_id = p.place_id and v.revision_id = p.revision_id;

-- RPCs ----------------------------------------------------------------------

create function api.search_places_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  categories constant text[] := array[
    'restaurant', 'cafe', 'beach', 'resort', 'waterfall', 'viewpoint', 'attraction'];
  retry integer;
  failure_code text;
  failure_detail text;
  page_size integer;
  term text;
  wanted text[];
  category text;
  area text;
  center extensions.geography;
  radius integer;
  boxed boolean := false;
  west double precision;
  south double precision;
  east double precision;
  north double precision;
  fingerprint text;
  token text;
  keyset jsonb;
  after_name text;
  after_distance integer;
  after_id uuid;
  items jsonb;
  fetched integer;
  last_item jsonb;
begin
  retry := private.charge_public_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array[
      'query', 'categories', 'areaCode', 'center', 'radiusMeters', 'bbox', 'cursor', 'limit']);
    page_size := private.as_int(request -> 'limit', 'limit', 1, 50, 20);
    term := lower(private.as_text(request -> 'query', 'query', 80));

    if private.present(request -> 'categories') then
      if jsonb_typeof(request -> 'categories') <> 'array' then
        perform private.reject('VALIDATION_FAILED', 'categories', 'type');
      end if;
      if jsonb_array_length(request -> 'categories') not between 1 and array_length(categories, 1) then
        perform private.reject('VALIDATION_FAILED', 'categories', 'length');
      end if;
      wanted := '{}';
      for i in 0 .. jsonb_array_length(request -> 'categories') - 1 loop
        category := request -> 'categories' ->> i;
        if jsonb_typeof(request -> 'categories' -> i) <> 'string'
          or category <> all (categories) then
          perform private.reject('VALIDATION_FAILED', 'categories.' || i, 'enum');
        end if;
        if category = any (wanted) then
          perform private.reject('VALIDATION_FAILED', 'categories.' || i, 'duplicate');
        end if;
        wanted := wanted || category;
      end loop;
      wanted := array(select unnest(wanted) order by 1);
    end if;

    -- Exactly one kind of area: a code, a center with a radius, or a box.
    area := private.as_text(request -> 'areaCode', 'areaCode', 32);
    if private.present(request -> 'center') or private.present(request -> 'radiusMeters') then
      if area is not null then
        perform private.reject('VALIDATION_FAILED', 'center', 'conflict');
      end if;
      if not private.present(request -> 'center') then
        perform private.reject('VALIDATION_FAILED', 'center', 'required');
      end if;
      center := private.as_point(request -> 'center', 'center');
      radius := private.as_int(request -> 'radiusMeters', 'radiusMeters', 1, 50000);
    end if;
    if private.present(request -> 'bbox') then
      if area is not null or center is not null then
        perform private.reject('VALIDATION_FAILED', 'bbox', 'conflict');
      end if;
      boxed := true;
      perform private.check_keys(request -> 'bbox', array['west', 'south', 'east', 'north'], 'bbox');
      west := private.as_number(request -> 'bbox' -> 'west', 'bbox.west', -180, 180);
      south := private.as_number(request -> 'bbox' -> 'south', 'bbox.south', -90, 90);
      east := private.as_number(request -> 'bbox' -> 'east', 'bbox.east', -180, 180);
      north := private.as_number(request -> 'bbox' -> 'north', 'bbox.north', -90, 90);
      if west >= east or south >= north or extensions.st_distance(
        extensions.st_setsrid(extensions.st_makepoint(west, south), 4326)::extensions.geography,
        extensions.st_setsrid(extensions.st_makepoint(east, north), 4326)::extensions.geography
      ) > 100000 then
        perform private.reject('VALIDATION_FAILED', 'bbox', 'range');
      end if;
    end if;
    if area is null and center is null and not boxed then
      area := private.pilot_municipality_code();
      if area is null then
        perform private.reject('VALIDATION_FAILED', 'areaCode', 'required');
      end if;
    end if;

    -- A cursor only continues the search it came from.
    fingerprint := md5(jsonb_build_object(
      'q', term, 'c', wanted, 'a', area, 'r', radius,
      'p', private.point_json(center), 'b', array[west, south, east, north])::text);
    token := private.as_text(request -> 'cursor', 'cursor', 1024);
    if token is not null then
      keyset := private.decode_cursor(token);
      if keyset ->> 'f' <> fingerprint then
        perform private.reject('VALIDATION_FAILED', 'cursor', 'filter_changed');
      end if;
      if jsonb_typeof(keyset -> 'k') <> (case when center is null then 'string' else 'number' end) then
        perform private.reject('VALIDATION_FAILED', 'cursor', 'format');
      end if;
      after_id := (keyset ->> 'id')::uuid;
      if center is null then
        after_name := keyset ->> 'k';
      else
        after_distance := (keyset ->> 'k')::integer;
      end if;
    end if;

    with matches as (
      select p.place_id, p.revision_id, p.name, p.category, p.location,
        p.municipality_code, p.municipality_name, p.barangay_name,
        lower(p.name) collate "C" as name_key,
        case when center is not null
          then (round(extensions.st_distance(p.location, center) / 10) * 10)::integer end as distance
      from app.published_places p
      where (area is null or p.municipality_code = area)
        and (center is null or extensions.st_dwithin(p.location, center, radius))
        -- Plain longitude and latitude bounds. The geography box operator tests
        -- a box in space, which reaches kilometres past these edges.
        and (not boxed or (
          extensions.st_x(p.location::extensions.geometry) between west and east
          and extensions.st_y(p.location::extensions.geometry) between south and north))
        and (wanted is null or p.category = any (wanted))
        and (term is null or p.search_text like '%' || private.like_escape(term) || '%')
    ),
    page as (
      select m.* from matches m
      where after_id is null
        or (center is null and (m.name_key, m.place_id) > (after_name collate "C", after_id))
        or (center is not null and (m.distance, m.place_id) > (after_distance, after_id))
      order by m.distance nulls first, case when center is null then m.name_key end, m.place_id
      limit page_size + 1
    )
    select count(*), coalesce(jsonb_agg(jsonb_build_object(
        'placeId', m.place_id, 'revisionId', m.revision_id, 'name', m.name, 'category', m.category,
        'area', jsonb_build_object('municipalityCode', m.municipality_code,
          'municipalityName', m.municipality_name, 'barangayName', m.barangay_name),
        'location', private.point_json(m.location),
        'distanceMeters', m.distance,
        'heroAssetId', (
          select ph.asset_id from app.photos ph
          where ph.revision_id = m.revision_id order by ph.display_order limit 1),
        'route', (
          select jsonb_build_object(
            'routeId', r.route_id, 'direction', r.direction, 'variant', r.variant,
            'originName', r.origin_name, 'availability', r.availability,
            'summary', private.route_summary(r.revision_id, r.route_id))
          from app.published_routes r
          where r.place_id = m.place_id and r.choice_rank = 1))
        order by m.distance nulls first, case when center is null then m.name_key end, m.place_id),
      '[]')
    into fetched, items
    from page m;

    -- The extra row only proves another page exists.
    if fetched > page_size then
      items := items - page_size;
      last_item := items -> (page_size - 1);
      token := private.encode_cursor(fingerprint,
        case when center is null then to_jsonb(lower(last_item ->> 'name'))
          else last_item -> 'distanceMeters' end,
        (last_item ->> 'placeId')::uuid);
    else
      token := null;
    end if;
    return private.ok(jsonb_build_object(
      'items', items, 'nextCursor', token, 'hasMore', fetched > page_size));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

create function api.get_place_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  retry integer;
  failure_code text;
  failure_detail text;
  place uuid;
  party integer;
  data jsonb;
begin
  retry := private.charge_public_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['placeId', 'partySize']);
    place := private.as_uuid(request -> 'placeId', 'placeId');
    party := private.as_int(request -> 'partySize', 'partySize', 1, 20, 1);

    -- One statement, so every part comes from the same publication.
    select jsonb_build_object(
      'placeId', p.place_id, 'revisionId', p.revision_id, 'name', p.name,
      'category', p.category, 'kind', p.kind, 'description', p.description,
      'area', jsonb_build_object('municipalityCode', p.municipality_code,
        'municipalityName', p.municipality_name, 'barangayName', p.barangay_name),
      'location', private.point_json(p.location),
      'hours', p.hours, 'contact', p.contact, 'sourceLabel', p.source_label,
      'firstPublishedAt', private.iso(p.first_published_at),
      'publishedAt', private.iso(p.published_at),
      'photos', private.photos_json(p.revision_id),
      'prices', private.prices_json(p.revision_id, null, true),
      'offers', private.offers_json(p.revision_id),
      'routes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'routeId', r.route_id, 'direction', r.direction, 'variant', r.variant,
          'originName', r.origin_name, 'destinationName', r.destination_name,
          'availability', r.availability,
          'summary', private.route_summary(r.revision_id, r.route_id, party))
          order by r.choice_rank)
        from app.published_routes r
        where r.place_id = p.place_id), '[]'))
    into data
    from app.published_places p
    where p.place_id = place;

    if data is null then
      perform private.reject('NOT_FOUND');
    end if;
    return private.ok(data);
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

create function api.get_route_snapshot_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  retry integer;
  failure_code text;
  failure_detail text;
  route uuid;
  expected uuid;
  party integer;
  units jsonb;
  current_revision uuid;
  unit_error jsonb;
  data jsonb;
begin
  retry := private.charge_public_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request,
      array['routeId', 'expectedRevisionId', 'partySize', 'unitsByCharge']);
    route := private.as_uuid(request -> 'routeId', 'routeId');
    expected := private.as_uuid(request -> 'expectedRevisionId', 'expectedRevisionId', false);
    party := private.as_int(request -> 'partySize', 'partySize', 1, 20, 1);
    units := private.as_units(request -> 'unitsByCharge', 'unitsByCharge');

    -- One statement, so the legs, prices and summary share one publication.
    select r.revision_id,
      private.unit_choice_error(r.revision_id, r.route_id, party, units),
      jsonb_build_object(
        'schemaVersion', 1, 'calculationVersion', 1,
        'placeId', r.place_id, 'placeName', p.name, 'routeId', r.route_id,
        'revisionId', r.revision_id, 'direction', r.direction, 'variant', r.variant,
        'origin', jsonb_build_object('name', r.origin_name, 'point', private.point_json(r.origin_point)),
        'destination', jsonb_build_object(
          'name', r.destination_name, 'point', private.point_json(r.destination_point)),
        'availability', r.availability, 'accessNotes', r.access_notes,
        'seasonalityNotes', r.seasonality_notes, 'parkingNotes', r.parking_notes,
        'legs', coalesce((
          select jsonb_agg(jsonb_build_object(
            'sequence', l.sequence, 'mode', l.mode, 'fromName', l.from_name, 'toName', l.to_name,
            'fromPoint', private.point_json(l.from_point), 'toPoint', private.point_json(l.to_point),
            'signboard', l.signboard, 'meters', l.meters, 'travelMinutes', l.travel_minutes,
            'waitMinutes', l.wait_minutes, 'effort', l.effort,
            'fare', jsonb_build_object('minCentavos', l.fare_min_centavos,
              'maxCentavos', l.fare_max_centavos, 'basis', l.fare_basis,
              'coversPeople', l.fare_covers_people),
            'operatingNotes', l.operating_notes, 'transferNotes', l.transfer_notes)
            order by l.sequence)
          from app.route_legs l
          where l.revision_id = r.revision_id and l.route_id = r.route_id), '[]'),
        'prices', private.prices_json(r.revision_id, r.route_id, false),
        'offers', private.offers_json(r.revision_id),
        'photos', private.photos_json(r.revision_id),
        'summary', private.route_summary(r.revision_id, r.route_id, party, units),
        'sourceLabel', r.source_label,
        'verifiedAt', private.iso(r.verified_at),
        'fareUpdatedAt', private.iso(r.fare_updated_at),
        'syncedAt', private.iso(now()))
    into current_revision, unit_error, data
    from app.published_routes r
    join app.published_places p on p.place_id = r.place_id
    where r.route_id = route;

    if data is null then
      perform private.reject('NOT_FOUND');
    end if;
    if expected is not null and expected <> current_revision then
      perform private.reject('CONFLICT');
    end if;
    if unit_error is not null then
      raise exception using errcode = 'SL000', message = 'VALIDATION_FAILED',
        detail = unit_error::text;
    end if;
    return private.ok(data);
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

create function api.get_route_statuses_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  retry integer;
  failure_code text;
  failure_detail text;
  item jsonb;
  data jsonb;
begin
  retry := private.charge_public_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['items']);
    if not private.present(request -> 'items') then
      perform private.reject('VALIDATION_FAILED', 'items', 'required');
    end if;
    if jsonb_typeof(request -> 'items') <> 'array' then
      perform private.reject('VALIDATION_FAILED', 'items', 'type');
    end if;
    if jsonb_array_length(request -> 'items') not between 1 and 50 then
      perform private.reject('VALIDATION_FAILED', 'items', 'length');
    end if;
    for ord in 0 .. jsonb_array_length(request -> 'items') - 1 loop
      item := request -> 'items' -> ord;
      perform private.check_keys(item, array['routeId', 'revisionId'], 'items.' || ord);
      perform private.as_uuid(item -> 'routeId', 'items.' || ord || '.routeId');
      perform private.as_uuid(item -> 'revisionId', 'items.' || ord || '.revisionId');
    end loop;

    -- A route nobody published and a route that never existed look the same.
    select jsonb_agg(jsonb_build_object(
      'routeId', asked.route_id,
      'status', case
        when r.route_id is not null and r.revision_id = asked.revision_id then 'current'
        when r.route_id is not null then 'changed'
        when t.route_id is not null then 'removed'
        else 'unavailable' end,
      'currentRevisionId', r.revision_id,
      'availability', r.availability,
      'reason', case when r.route_id is null then t.reason end,
      'at', private.iso(case when r.route_id is not null then r.published_at else t.removed_at end))
      order by asked.ord)
    into data
    from (
      select (entry ->> 'routeId')::uuid as route_id, (entry ->> 'revisionId')::uuid as revision_id,
        n as ord
      from jsonb_array_elements(request -> 'items') with ordinality as t (entry, n)
    ) asked
    left join app.published_routes r on r.route_id = asked.route_id
    left join app.route_tombstones t on t.route_id = asked.route_id;

    return private.ok(jsonb_build_object('items', data));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Grants. Nothing here is callable until listed.
grant execute on function
  api.search_places_v1(jsonb),
  api.get_place_v1(jsonb),
  api.get_route_snapshot_v1(jsonb),
  api.get_route_statuses_v1(jsonb)
to anon, authenticated;

grant execute on function
  private.pilot_municipality_code(),
  private.iso(timestamptz),
  private.meta(boolean),
  private.ok(jsonb, boolean),
  private.failure(text, jsonb, integer),
  private.reject(text, text, text),
  private.present(jsonb),
  private.check_keys(jsonb, text[], text),
  private.as_uuid(jsonb, text, boolean),
  private.as_int(jsonb, text, integer, integer, integer),
  private.as_number(jsonb, text, double precision, double precision),
  private.as_text(jsonb, text, integer, boolean),
  private.as_point(jsonb, text),
  private.as_units(jsonb, text),
  private.encode_cursor(text, jsonb, uuid),
  private.decode_cursor(text),
  private.point_json(extensions.geography),
  private.like_escape(text),
  private.charge_public_read(),
  private.route_charges(uuid, uuid, integer, jsonb),
  private.unit_choice_error(uuid, uuid, integer, jsonb),
  private.route_summary(uuid, uuid, integer, jsonb),
  private.prices_json(uuid, uuid, boolean),
  private.offers_json(uuid),
  private.photos_json(uuid)
to anon, authenticated;
