-- Endurecimiento piloto: privacidad perfiles, anti-fuga chat, contacto con match,
-- rate limit avisos, lock bootstrap admin.

-- ---------------------------------------------------------------------------
-- 1) Perfiles / afinidades: lectura ajena solo vía RPC (no SELECT * cruzado)
-- ---------------------------------------------------------------------------

drop policy if exists profiles_select_authenticated on public.profiles;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists profiles_select_staff on public.profiles;
create policy profiles_select_staff
  on public.profiles for select
  to authenticated
  using (public.is_staff());

drop policy if exists affinities_select_authenticated on public.affinities;

drop policy if exists affinities_select_own on public.affinities;
create policy affinities_select_own
  on public.affinities for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists affinities_select_staff on public.affinities;
create policy affinities_select_staff
  on public.affinities for select
  to authenticated
  using (public.is_staff());

create or replace function public.discover_field_visible(
  owner_id uuid,
  visibility jsonb,
  field text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    owner_id = auth.uid()
    or coalesce(visibility ->> field, '') is distinct from 'after-match'
    or public.private_message_pair_accepted(auth.uid(), owner_id);
$$;

revoke all on function public.discover_field_visible(uuid, jsonb, text) from public;
grant execute on function public.discover_field_visible(uuid, jsonb, text) to authenticated;

create or replace function public.list_discover_profiles()
returns table (
  id uuid,
  visible_name text,
  country text,
  city text,
  profession text,
  knowledge text[],
  presentation text,
  visibility jsonb,
  suspended boolean,
  interests text[],
  goals text[],
  offers text[],
  modality text,
  reach text,
  availability text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.visible_name,
    p.country,
    p.city,
    case
      when public.discover_field_visible(p.id, p.visibility, 'profession') then p.profession
      else null
    end as profession,
    case
      when public.discover_field_visible(p.id, p.visibility, 'summary') then p.knowledge
      else '{}'::text[]
    end as knowledge,
    case
      when public.discover_field_visible(p.id, p.visibility, 'summary') then p.presentation
      else null
    end as presentation,
    p.visibility,
    coalesce(p.suspended, false) as suspended,
    coalesce(a.interests, '{}'::text[]) as interests,
    case
      when public.discover_field_visible(p.id, p.visibility, 'goals') then coalesce(a.goals, '{}'::text[])
      else '{}'::text[]
    end as goals,
    case
      when public.discover_field_visible(p.id, p.visibility, 'offers') then coalesce(a.offers, '{}'::text[])
      else '{}'::text[]
    end as offers,
    a.modality,
    a.reach,
    case
      when public.discover_field_visible(p.id, p.visibility, 'availability') then coalesce(a.availability, '{}'::text[])
      else '{}'::text[]
    end as availability
  from public.profiles p
  left join public.affinities a on a.user_id = p.id
  where coalesce(p.suspended, false) = false
    and p.id is distinct from auth.uid();
$$;

revoke all on function public.list_discover_profiles() from public;
grant execute on function public.list_discover_profiles() to authenticated;

create or replace function public.get_discover_profile(target uuid)
returns table (
  id uuid,
  visible_name text,
  country text,
  city text,
  profession text,
  knowledge text[],
  presentation text,
  visibility jsonb,
  suspended boolean,
  interests text[],
  goals text[],
  offers text[],
  modality text,
  reach text,
  availability text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.visible_name,
    p.country,
    p.city,
    case
      when public.discover_field_visible(p.id, p.visibility, 'profession') then p.profession
      else null
    end,
    case
      when public.discover_field_visible(p.id, p.visibility, 'summary') then p.knowledge
      else '{}'::text[]
    end,
    case
      when public.discover_field_visible(p.id, p.visibility, 'summary') then p.presentation
      else null
    end,
    p.visibility,
    coalesce(p.suspended, false),
    coalesce(a.interests, '{}'::text[]),
    case
      when public.discover_field_visible(p.id, p.visibility, 'goals') then coalesce(a.goals, '{}'::text[])
      else '{}'::text[]
    end,
    case
      when public.discover_field_visible(p.id, p.visibility, 'offers') then coalesce(a.offers, '{}'::text[])
      else '{}'::text[]
    end,
    a.modality,
    a.reach,
    case
      when public.discover_field_visible(p.id, p.visibility, 'availability') then coalesce(a.availability, '{}'::text[])
      else '{}'::text[]
    end
  from public.profiles p
  left join public.affinities a on a.user_id = p.id
  where p.id = target
    and coalesce(p.suspended, false) = false;
$$;

revoke all on function public.get_discover_profile(uuid) from public;
grant execute on function public.get_discover_profile(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Anti-fuga en chats (misma familia que product_events / notifications)
-- ---------------------------------------------------------------------------

create or replace function public.message_body_reject_contact()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.body ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
     or new.body ~ '(?:\d[\s.-]?){7,}'
     or new.body ~* 'https?://|www\.'
     or new.body ~* '(^|[^A-Za-z0-9_])@[A-Za-z0-9._]{2,}'
     or new.body ~* '(t\.me|wa\.me|instagram\.com|x\.com|twitter\.com|linkedin\.com|facebook\.com)'
  then
    raise exception 'contact not allowed';
  end if;
  return new;
end;
$$;

drop trigger if exists private_messages_reject_contact on public.private_messages;
create trigger private_messages_reject_contact
  before insert on public.private_messages
  for each row execute function public.message_body_reject_contact();

drop trigger if exists community_messages_reject_contact on public.community_messages;
create trigger community_messages_reject_contact
  before insert on public.community_messages
  for each row execute function public.message_body_reject_contact();

drop trigger if exists community_posts_reject_contact on public.community_posts;
create trigger community_posts_reject_contact
  before insert on public.community_posts
  for each row execute function public.message_body_reject_contact();

-- ---------------------------------------------------------------------------
-- 3) Contacto: solo con conexión accepted (Premium sigue en app hasta cobros)
-- ---------------------------------------------------------------------------

create or replace function public.grant_contact_consent(
  p_grantee uuid,
  p_email text,
  p_phone text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mail text := lower(trim(coalesce(p_email, '')));
  phone text := trim(coalesce(p_phone, ''));
  new_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if p_grantee is null or p_grantee = uid then
    raise exception 'invalid grantee';
  end if;
  if mail = '' or position('@' in mail) = 0 then
    raise exception 'invalid email';
  end if;
  if not public.private_message_pair_accepted(uid, p_grantee) then
    raise exception 'connection required';
  end if;

  insert into public.contact_consents (granter_id, grantee_id, contact_email, contact_phone)
  values (uid, p_grantee, mail, phone)
  on conflict (granter_id, grantee_id) do update
    set contact_email = excluded.contact_email,
        contact_phone = excluded.contact_phone
  returning id into new_id;

  return new_id;
end;
$$;

revoke all on function public.grant_contact_consent(uuid, text, text) from public;
grant execute on function public.grant_contact_consent(uuid, text, text) to authenticated;

drop policy if exists contact_consents_insert_own on public.contact_consents;
drop policy if exists contact_consents_update_own on public.contact_consents;

-- ---------------------------------------------------------------------------
-- 4) Rate limit notify_user (máx. 40 avisos/hora por emisor)
-- ---------------------------------------------------------------------------

create table if not exists public.notify_rate_log (
  id bigserial primary key,
  caller_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists notify_rate_log_caller_created_idx
  on public.notify_rate_log (caller_id, created_at desc);

alter table public.notify_rate_log enable row level security;

drop policy if exists notify_rate_log_deny_all on public.notify_rate_log;
create policy notify_rate_log_deny_all
  on public.notify_rate_log for all
  to authenticated
  using (false)
  with check (false);

create or replace function public.notify_user(
  p_user_id uuid,
  p_kind text,
  p_body text,
  p_source text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  cleaned text := trim(p_body);
  new_id uuid;
  recent int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'invalid recipient';
  end if;
  if p_kind not in ('match', 'mensaje', 'comunidad', 'cuenta') then
    raise exception 'invalid kind';
  end if;
  if cleaned is null or char_length(cleaned) = 0 or char_length(cleaned) > 140 then
    raise exception 'invalid body';
  end if;
  if cleaned ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' or cleaned ~ '(?:\d[\s.-]?){7,}' then
    raise exception 'contact not allowed';
  end if;

  select count(*)::int into recent
  from public.notify_rate_log
  where caller_id = auth.uid()
    and created_at > now() - interval '1 hour';
  if recent >= 40 then
    raise exception 'notify rate limited';
  end if;
  insert into public.notify_rate_log (caller_id) values (auth.uid());

  if coalesce(p_source, '') <> '' then
    select id into new_id
    from public.notifications
    where user_id = p_user_id and source = p_source
    limit 1;
    if new_id is not null then
      return new_id;
    end if;
  end if;

  insert into public.notifications (user_id, kind, body, source)
  values (p_user_id, p_kind, cleaned, coalesce(p_source, ''))
  returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.notify_user(uuid, text, text, text) from public;
grant execute on function public.notify_user(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) Bootstrap primer admin: advisory lock
-- ---------------------------------------------------------------------------

create or replace function public.bootstrap_first_admin()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  already boolean;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  perform pg_advisory_xact_lock(87231405);

  select exists (
    select 1 from public.memberships where role = 'administrador'
  ) into already;

  if already then
    raise exception 'admin already exists';
  end if;

  insert into public.memberships (user_id, role)
  values (uid, 'administrador')
  on conflict (user_id) do update
    set role = 'administrador',
        updated_at = now();

  return 'administrador';
end;
$$;

revoke all on function public.bootstrap_first_admin() from public;
grant execute on function public.bootstrap_first_admin() to authenticated;
