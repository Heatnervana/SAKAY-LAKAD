-- 006: profiles, new places and management claims, with the rules every
-- command shares. Plans: docs/backend/write-contracts.md,
-- docs/backend/transactions.md and docs/backend/read-contracts.md.
--
-- A command is an RPC that writes. It runs with elevated rights, so it checks
-- everything itself, in this order: the live session, the sender's budget,
-- the body, the receipt of an earlier send, the sender's authority, and the
-- version the sender last saw. A refusal undoes the work but keeps the count.
-- Members call these; a visitor cannot call them at all.

-- A member has one pending claim for a place. The command checks it under the
-- place's lock; this index is the rule itself.
create unique index management_claims_one_pending_idx
  on private.management_claims (place_id, claimant_id) where status = 'pending';

-- Input checks ----------------------------------------------------------------

-- Fields that must be sent even when their value is null, so a short body
-- never clears something by leaving it out.
create function private.need_keys(value jsonb, wanted text[], path text default '') returns void
language plpgsql set search_path = ''
as $$
declare
  missing text;
begin
  select w.name into missing
  from unnest(wanted) with ordinality as w (name, n)
  where not value ? w.name
  order by w.n limit 1;
  if missing is not null then
    perform private.reject('VALIDATION_FAILED',
      case when path = '' then missing else path || '.' || missing end, 'required');
  end if;
end $$;

create function private.as_enum(
  value jsonb, path text, allowed text[], required boolean default true
) returns text
language plpgsql set search_path = ''
as $$
begin
  if not private.present(value) then
    if required then
      perform private.reject('VALIDATION_FAILED', path, 'required');
    end if;
    return null;
  end if;
  if jsonb_typeof(value) <> 'string' or (value #>> '{}') <> all (allowed) then
    perform private.reject('VALIDATION_FAILED', path, 'enum');
  end if;
  return value #>> '{}';
end $$;

-- A UTC moment written as 2026-11-27T05:00:00Z, with up to six decimals.
create function private.as_time(value jsonb, path text, required boolean default true)
returns timestamptz
language plpgsql set search_path = ''
as $$
declare
  moment timestamptz;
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
  if (value #>> '{}') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$' then
    begin
      moment := (value #>> '{}')::timestamptz;
    exception when others then
      moment := null;
    end;
  end if;
  if moment is null then
    perform private.reject('VALIDATION_FAILED', path, 'format');
  end if;
  return moment;
end $$;

-- Text of several lines, such as evidence or a description. Every line end
-- becomes a line feed; other control characters fail.
create function private.as_prose(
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
  content := btrim(regexp_replace(value #>> '{}', E'\r\n?', E'\n', 'g'), E' \t\n');
  if content ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]' then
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

-- Private lists run newest first on a time and an ID. This reads where a page
-- resumes; both stay null for a first page.
create function private.time_cursor(
  value jsonb, fingerprint text, out after_time timestamptz, out after_id uuid
) returns record
language plpgsql set search_path = ''
as $$
declare
  token text := private.as_text(value, 'cursor', 1024);
  keyset jsonb;
begin
  if token is null then
    return;
  end if;
  keyset := private.decode_cursor(token);
  if keyset ->> 'f' <> fingerprint then
    perform private.reject('VALIDATION_FAILED', 'cursor', 'filter_changed');
  end if;
  if jsonb_typeof(keyset -> 'k') <> 'string' then
    perform private.reject('VALIDATION_FAILED', 'cursor', 'format');
  end if;
  after_time := private.as_time(keyset -> 'k', 'cursor');
  after_id := (keyset ->> 'id')::uuid;
end $$;

-- The answer of such a list. A list fetches one row more than the page holds;
-- that row only proves another page exists.
create function private.time_page(items jsonb, page_size integer, fingerprint text, id_key text)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'items', case when more then items - page_size else items end,
    'nextCursor', case when more then private.encode_cursor(
      fingerprint, last_item -> 'createdAt', (last_item ->> id_key)::uuid) end,
    'hasMore', more)
  from (select jsonb_array_length(items) > page_size as more, items -> (page_size - 1) as last_item) t
$$;

-- Budgets -----------------------------------------------------------------------

-- Seconds until the minute or UTC day that this request was counted in ends.
create function private.window_wait(bucket text) returns integer
language sql volatile set search_path = ''
as $$
  select greatest(1, ceil(extract(epoch from
    date_trunc(bucket, now(), 'UTC') + ('1 ' || bucket)::interval - clock_timestamp()))::integer)
$$;

-- Each member has a budget of commands. Only a command can spend it, for the
-- member it read from the session.
create function private.charge_command(actor uuid) returns integer
language plpgsql volatile set search_path = ''
as $$
begin
  if not private.take(actor::text, 'command', 'minute', 60) then
    return private.window_wait('minute');
  end if;
  if not private.take(actor::text, 'command', 'day', 500) then
    return private.window_wait('day');
  end if;
  return null;
end $$;

-- Private reads: each member's own minute, and one day shared by all. It takes
-- no arguments, so a caller cannot spend anyone else's budget.
create function private.charge_private_read() returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  actor uuid := private.live_user_id();
begin
  if actor is null then
    return 1;
  end if;
  if not private.take(actor::text, 'private_read', 'minute', 120) then
    return private.window_wait('minute');
  end if;
  if not private.take('global', 'private_read', 'day', 10000) then
    return private.window_wait('day');
  end if;
  return null;
end $$;

-- Contributing needs a confirmed email. The account deletion freeze of the
-- privacy phase belongs in this one predicate.
create function private.can_contribute() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = private.live_user_id() and u.email_confirmed_at is not null)
$$;

-- Quotas ------------------------------------------------------------------------
-- A budget counts every attempt. A quota counts what a member has made, so it
-- is spent inside the command's work and a refusal gives it back.

-- The refusal for a full quota. The wait, when waiting helps, travels as the hint.
create function private.reject_quota(quota text, retry_after integer default null) returns void
language plpgsql set search_path = ''
as $$
begin
  raise exception using
    errcode = 'SL000',
    message = 'RATE_LIMITED',
    detail = jsonb_build_object('quota', quota)::text,
    hint = coalesce(retry_after::text, '');
end $$;

create function private.use_daily_quota(p_actor uuid, p_action text, p_cap integer, p_quota text)
returns void
language plpgsql volatile set search_path = ''
as $$
begin
  if not private.take(p_actor::text, p_action, 'day', p_cap) then
    perform private.reject_quota(p_quota, private.window_wait('day'));
  end if;
end $$;

-- A member keeps at most 50 drafts. Their draft-making commands take turns
-- here, so two at once cannot both take the last place.
create function private.check_stored_drafts(p_actor uuid) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('drafts ' || p_actor::text, 0));
  if (select count(*) from private.revision_workflows w
      where w.author_id = p_actor and w.status = 'draft') >= 50 then
    perform private.reject_quota('stored_drafts');
  end if;
end $$;

-- Receipts ----------------------------------------------------------------------

create function private.payload_hash(request jsonb) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(request::text, 'UTF8')), 'hex') $$;

-- Reads the key and send time of a command and looks for its receipt. Returns
-- the first answer when this exact command was applied before, and null when
-- it is new. Two sends of one key wait for each other here.
create function private.begin_command(p_actor uuid, p_operation text, p_request jsonb)
returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  key uuid := private.as_uuid(p_request -> 'idempotencyKey', 'idempotencyKey');
  issued timestamptz := private.as_time(p_request -> 'issuedAt', 'issuedAt');
  receipt record;
begin
  perform pg_advisory_xact_lock(
    hashtextextended(p_actor::text || ' ' || p_operation || ' ' || key::text, 0));
  delete from private.request_dedup d
  where d.actor_id = p_actor and d.operation = p_operation and d.idempotency_key = key
    and d.expires_at <= now();
  select d.payload_hash, d.result into receipt
  from private.request_dedup d
  where d.actor_id = p_actor and d.operation = p_operation and d.idempotency_key = key;
  if found then
    if receipt.payload_hash <> private.payload_hash(p_request) then
      perform private.reject('KEY_REUSE');
    end if;
    return receipt.result;
  end if;
  if issued > now() + interval '5 minutes' then
    perform private.reject('VALIDATION_FAILED', 'issuedAt', 'range');
  end if;
  if issued < now() - interval '7 days' then
    perform private.reject('REQUEST_EXPIRED');
  end if;
  return null;
end $$;

-- Stores the answer with the work it belongs to, and returns it.
create function private.finish_command(
  p_actor uuid, p_operation text, p_request jsonb, p_result jsonb
) returns jsonb
language plpgsql volatile set search_path = ''
as $$
begin
  insert into private.request_dedup (
    actor_id, operation, idempotency_key, payload_hash, result, expires_at)
  values (
    p_actor, p_operation, (p_request ->> 'idempotencyKey')::uuid,
    private.payload_hash(p_request), p_result, now() + interval '30 days');
  return private.ok(p_result);
end $$;

-- One line of the audit trail. The command's key ties its lines together.
create function private.audit(
  p_actor uuid, p_key uuid, p_action text, p_type text, p_id uuid, p_prior text, p_new text
) returns void
language sql volatile set search_path = ''
as $$
  insert into private.audit_events (
    actor_id, action, resource_type, resource_id, prior_status, new_status, correlation_id)
  values (p_actor, p_action, p_type, p_id, p_prior, p_new, p_key)
$$;

-- Profile -----------------------------------------------------------------------

create function api.get_my_profile_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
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
    perform private.check_keys(request, array[]::text[]);
    select jsonb_build_object(
      'displayName', p.display_name,
      'locale', coalesce(p.locale, 'en'),
      'updatedAt', private.iso(p.updated_at),
      'capabilities', jsonb_build_object(
        'contribute', private.can_contribute(),
        'moderate', private.is_moderator(),
        'admin', private.is_admin()))
    into data
    from (select actor as user_id) me
    left join private.profiles p on p.user_id = me.user_id;
    return private.ok(data);
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- The version of a profile is its update time. A first write expects none.
create function api.update_profile_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'update_profile_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  receipt jsonb;
  display text;
  locale_code text;
  expected timestamptz;
  saved private.profiles;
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
      array['idempotencyKey', 'issuedAt', 'expectedUpdatedAt', 'displayName', 'locale']);
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      return private.ok(receipt, true);
    end if;
    perform private.need_keys(request, array['displayName']);
    display := private.as_text(request -> 'displayName', 'displayName', 80);
    locale_code := private.as_enum(request -> 'locale', 'locale', array['en', 'fil']);
    expected := private.as_time(request -> 'expectedUpdatedAt', 'expectedUpdatedAt', false);

    if expected is null then
      insert into private.profiles (user_id, display_name, locale, created_at, updated_at)
      values (actor, display, locale_code, clock_timestamp(), clock_timestamp())
      on conflict (user_id) do nothing
      returning * into saved;
    else
      update private.profiles p
      set display_name = display, locale = locale_code,
        updated_at = greatest(clock_timestamp(), p.updated_at + interval '1 microsecond')
      where p.user_id = actor and p.updated_at = expected
      returning * into saved;
    end if;
    if saved.user_id is null then
      perform private.reject('CONFLICT', 'expectedUpdatedAt', 'stale');
    end if;
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'displayName', saved.display_name, 'locale', saved.locale,
      'updatedAt', private.iso(saved.updated_at)));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Places ------------------------------------------------------------------------

-- Commands that depend on the state of a place take turns on its row.
-- Returns the status, or null when there is no such place.
create function private.lock_place(p_place uuid) returns text
language sql volatile set search_path = ''
as $$ select p.status from app.places p where p.id = p_place for no key update $$;

-- The name a caller may see for a place: the public name once published, and
-- before that the newest draft's. It runs as the caller, so row level
-- security hides a place the caller may not read.
create function private.place_name(p_place uuid) returns text
language sql stable set search_path = ''
as $$
  select r.name
  from app.places p
  join app.place_revisions r on r.place_id = p.id
    and (p.published_revision_id is null or r.id = p.published_revision_id)
  where p.id = p_place
  order by r.revision_no desc limit 1
$$;

-- A new place starts unpublished with an empty first draft. Its creator gets
-- provisional access and a pending claim, which a moderator reviews.
create function api.create_place_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'create_place_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  failure_hint text;
  receipt jsonb;
  key uuid;
  claim_kind text;
  proof text;
  place uuid;
  revision uuid;
  claim uuid;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_command(actor);
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['idempotencyKey', 'issuedAt', 'claimKind', 'evidence']);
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
    claim_kind := private.as_enum(request -> 'claimKind', 'claimKind', array['owner', 'tourism_desk']);
    proof := private.as_prose(request -> 'evidence', 'evidence', 2000, true);
    perform private.use_daily_quota(actor, 'create_place', 5, 'places_per_day');
    perform private.check_stored_drafts(actor);

    insert into app.places default values returning id into place;
    insert into app.place_revisions (place_id, revision_no) values (place, 1)
    returning id into revision;
    insert into private.place_intakes (place_id, creator_id) values (place, actor);
    insert into private.management_claims (place_id, claimant_id, requested_kind, evidence)
    values (place, actor, claim_kind, proof)
    returning id into claim;
    insert into private.revision_workflows (revision_id, place_id, author_id)
    values (revision, place, actor);
    perform private.audit(actor, key, 'place.create', 'place', place, null, 'unpublished');
    perform private.audit(actor, key, 'draft.create', 'revision', revision, null, 'draft');
    perform private.audit(actor, key, 'claim.create', 'claim', claim, null, 'pending');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'placeId', place, 'revisionId', revision, 'claimId', claim, 'editVersion', 1));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail,
      failure_hint = pg_exception_hint;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb,
      nullif(failure_hint, '')::integer);
  end;
end $$;

-- The places the caller manages, newest first. It runs as the caller, and
-- names the caller in every filter, because a moderator can read all rows.
create function api.list_my_places_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  fingerprint constant text := 'my_places';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  page_size integer;
  after_time timestamptz;
  after_id uuid;
  items jsonb;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_private_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['cursor', 'limit']);
    page_size := private.as_int(request -> 'limit', 'limit', 1, 50, 20);
    select c.after_time, c.after_id into after_time, after_id
    from private.time_cursor(request -> 'cursor', fingerprint) c;

    with authority as (
      select m.place_id, m.kind as access
      from private.place_members m
      where m.user_id = actor and m.revoked_at is null
      union all
      select i.place_id, 'intake'
      from private.place_intakes i
      join app.places p on p.id = i.place_id
      where i.creator_id = actor and i.access_active and p.status = 'unpublished'
        and not exists (
          select 1 from private.place_members m
          where m.place_id = i.place_id and m.user_id = actor and m.revoked_at is null)
    ),
    page as (
      select p.id, p.status, p.published_revision_id, p.created_at, a.access
      from authority a
      join app.places p on p.id = a.place_id
      where after_id is null or (p.created_at, p.id) < (after_time, after_id)
      order by p.created_at desc, p.id desc
      limit page_size + 1
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'placeId', p.id,
        'status', p.status,
        'name', private.place_name(p.id),
        'access', p.access,
        'publishedRevisionId', p.published_revision_id,
        'createdAt', private.iso(p.created_at),
        'openRevision', (
          select jsonb_build_object(
            'revisionId', w.revision_id, 'status', w.status, 'editVersion', w.edit_version,
            'submittedAt', private.iso(w.submitted_at))
          from private.revision_workflows w
          where w.place_id = p.id and w.status in ('draft', 'submitted')),
        -- Feedback matters until the next publication replaces what it was about.
        'lastRejection', (
          select jsonb_build_object(
            'revisionId', w.revision_id, 'ownerFeedback', w.owner_feedback,
            'reviewedAt', private.iso(w.reviewed_at))
          from private.revision_workflows w
          where w.place_id = p.id and w.status = 'rejected'
            and w.base_revision_id is not distinct from p.published_revision_id
          order by w.reviewed_at desc nulls last, w.revision_id desc limit 1),
        'claim', (
          select jsonb_build_object(
            'claimId', c.id, 'requestedKind', c.requested_kind, 'status', c.status,
            'ownerFeedback', c.owner_feedback)
          from private.management_claims c
          where c.place_id = p.id and c.claimant_id = actor
          order by c.submitted_at desc, c.id desc limit 1))
        order by p.created_at desc, p.id desc), '[]')
    into items
    from page p;
    return private.ok(private.time_page(items, page_size, fingerprint, 'placeId'));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Claims ------------------------------------------------------------------------

-- A claim asks a moderator for a role at a place the sender can already see:
-- a listed place, or one they manage. It grants nothing by itself.
create function api.create_claim_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'create_claim_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  failure_hint text;
  receipt jsonb;
  key uuid;
  place uuid;
  claim_kind text;
  proof text;
  place_status text;
  claim uuid;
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
      array['idempotencyKey', 'issuedAt', 'placeId', 'requestedKind', 'evidence']);
    if not private.can_contribute() then
      perform private.reject('FORBIDDEN', 'email', 'unconfirmed');
    end if;
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      -- The receipt names only the sender's own claim, so no access can be lost.
      return private.ok(receipt, true);
    end if;
    key := (request ->> 'idempotencyKey')::uuid;
    place := private.as_uuid(request -> 'placeId', 'placeId');
    claim_kind := private.as_enum(
      request -> 'requestedKind', 'requestedKind', array['owner', 'tourism_desk']);
    proof := private.as_prose(request -> 'evidence', 'evidence', 2000, true);

    place_status := private.lock_place(place);
    if place_status is distinct from 'listed' and not private.can_manage_place(place) then
      perform private.reject('NOT_FOUND');
    end if;
    if exists (
      select 1 from private.place_members m
      where m.place_id = place and m.user_id = actor and m.revoked_at is null
        and m.kind = claim_kind) then
      perform private.reject('CONFLICT', 'requestedKind', 'held');
    end if;
    if exists (
      select 1 from private.management_claims c
      where c.place_id = place and c.claimant_id = actor and c.status = 'pending') then
      perform private.reject('CONFLICT', 'placeId', 'pending_claim');
    end if;
    perform private.use_daily_quota(actor, 'create_claim', 10, 'claims_per_day');

    insert into private.management_claims (place_id, claimant_id, requested_kind, evidence)
    values (place, actor, claim_kind, proof)
    returning id into claim;
    perform private.audit(actor, key, 'claim.create', 'claim', claim, null, 'pending');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'claimId', claim, 'status', 'pending'));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail,
      failure_hint = pg_exception_hint;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb,
      nullif(failure_hint, '')::integer);
  end;
end $$;

-- Only the claimant can withdraw, and only while the claim awaits review. The
-- change is one conditional update, so it cannot cross a review of the same claim.
create function api.withdraw_claim_v1(jsonb) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  request alias for $1;
  operation constant text := 'withdraw_claim_v1';
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  receipt jsonb;
  key uuid;
  claim uuid;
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
      array['idempotencyKey', 'issuedAt', 'claimId', 'expectedStatus']);
    receipt := private.begin_command(actor, operation, request);
    if receipt is not null then
      -- As above: the receipt names only the sender's own claim.
      return private.ok(receipt, true);
    end if;
    key := (request ->> 'idempotencyKey')::uuid;
    claim := private.as_uuid(request -> 'claimId', 'claimId');
    perform private.as_enum(request -> 'expectedStatus', 'expectedStatus', array['pending']);

    update private.management_claims c set status = 'withdrawn'
    where c.id = claim and c.claimant_id = actor and c.status = 'pending';
    if not found then
      if exists (
        select 1 from private.management_claims c
        where c.id = claim and c.claimant_id = actor) then
        perform private.reject('CONFLICT', 'expectedStatus', 'stale');
      end if;
      perform private.reject('NOT_FOUND');
    end if;
    perform private.audit(actor, key, 'claim.withdraw', 'claim', claim, 'pending', 'withdrawn');
    return private.finish_command(actor, operation, request, jsonb_build_object(
      'claimId', claim, 'status', 'withdrawn'));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- The caller's own requests of one kind, newest first. Only claims exist so
-- far; reports and privacy requests join with their commands.
create function api.list_my_requests_v1(jsonb) returns jsonb
language plpgsql volatile set search_path = ''
as $$
declare
  request alias for $1;
  actor uuid := private.live_user_id();
  retry integer;
  failure_code text;
  failure_detail text;
  fingerprint text;
  page_size integer;
  after_time timestamptz;
  after_id uuid;
  items jsonb;
begin
  if actor is null then
    return private.failure('UNAUTHENTICATED');
  end if;
  retry := private.charge_private_read();
  if retry is not null then
    return private.failure('RATE_LIMITED', null, retry);
  end if;
  begin
    perform private.check_keys(request, array['kind', 'cursor', 'limit']);
    fingerprint := 'my_requests:' || private.as_enum(request -> 'kind', 'kind', array['claim']);
    page_size := private.as_int(request -> 'limit', 'limit', 1, 50, 20);
    select c.after_time, c.after_id into after_time, after_id
    from private.time_cursor(request -> 'cursor', fingerprint) c;

    select coalesce(jsonb_agg(jsonb_build_object(
        'claimId', c.id,
        'placeId', c.place_id,
        'placeName', private.place_name(c.place_id),
        'requestedKind', c.requested_kind,
        'status', c.status,
        'ownerFeedback', c.owner_feedback,
        'createdAt', private.iso(c.submitted_at),
        'reviewedAt', private.iso(c.reviewed_at))
        order by c.submitted_at desc, c.id desc), '[]')
    into items
    from (
      select m.* from private.management_claims m
      where m.claimant_id = actor
        and (after_id is null or (m.submitted_at, m.id) < (after_time, after_id))
      order by m.submitted_at desc, m.id desc
      limit page_size + 1
    ) c;
    return private.ok(private.time_page(items, page_size, fingerprint, 'claimId'));
  exception when sqlstate 'SL000' then
    get stacked diagnostics failure_code = message_text, failure_detail = pg_exception_detail;
    return private.failure(failure_code, nullif(failure_detail, '')::jsonb);
  end;
end $$;

-- Grants. Nothing here is callable until listed, and visitors get none of it.
grant execute on function
  api.get_my_profile_v1(jsonb),
  api.update_profile_v1(jsonb),
  api.create_place_v1(jsonb),
  api.list_my_places_v1(jsonb),
  api.create_claim_v1(jsonb),
  api.withdraw_claim_v1(jsonb),
  api.list_my_requests_v1(jsonb)
to authenticated;

-- The reads run as the caller, so the caller needs the helpers they use.
grant execute on function
  private.as_enum(jsonb, text, text[], boolean),
  private.as_time(jsonb, text, boolean),
  private.time_cursor(jsonb, text),
  private.time_page(jsonb, integer, text, text),
  private.place_name(uuid),
  private.charge_private_read(),
  private.can_contribute()
to authenticated;
