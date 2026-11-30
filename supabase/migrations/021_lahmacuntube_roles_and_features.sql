-- 021_lahmacuntube_roles_and_features.sql
-- LahmacunTube: Gekdake founder auto-promotion, multi-tier roles (owner, admin,
-- moderator, vip, user), granular per-user permissions, channel verification,
-- user muting, featured videos, site-wide announcements, and active flags.
--
-- Safe to run more than once.

-- 1. Widen profile roles & add permission/badge/mute columns -------------------

alter table public.profiles add column if not exists permissions text[] not null default '{}';
alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.profiles add column if not exists custom_title text not null default '';
alter table public.profiles add column if not exists muted_until timestamptz;
alter table public.profiles add column if not exists mute_reason text;

alter table public.profiles drop constraint if exists profiles_role_valid;
alter table public.profiles add constraint profiles_role_valid
  check (role in ('owner', 'admin', 'moderator', 'vip', 'user'));

alter table public.profiles drop constraint if exists profiles_custom_title_length;
alter table public.profiles add constraint profiles_custom_title_length
  check (char_length(custom_title) <= 40);

grant select (role, permissions, verified, custom_title, muted_until) on public.profiles to anon, authenticated;

-- Channels & Videos extras
alter table public.channels add column if not exists verified boolean not null default false;
grant select (verified) on public.channels to anon, authenticated;

alter table public.videos add column if not exists featured boolean not null default false;
grant select (featured) on public.videos to anon, authenticated;

-- 2. Gekdake Founder Trigger (auto-owner + immunity) ---------------------------

create or replace function public.ensure_gekdake_founder()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.username, '')) = 'gekdake' then
    new.role := 'owner';
    new.verified := true;
    new.banned_at := null;
    new.ban_reason := null;
    new.muted_until := null;
    new.mute_reason := null;
    if coalesce(new.custom_title, '') = '' then
      new.custom_title := 'Kurucu';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_ensure_gekdake_founder on public.profiles;
create trigger profiles_ensure_gekdake_founder
  before insert or update on public.profiles
  for each row execute function public.ensure_gekdake_founder();

-- Promote existing Gekdake row if already signed up
update public.profiles
   set role = 'owner',
       verified = true,
       banned_at = null,
       ban_reason = null,
       muted_until = null
 where lower(username) = 'gekdake';

update public.channels c
   set verified = true
  from public.profiles p
 where c.owner_id = p.id
   and lower(p.username) = 'gekdake';

-- 3. Permission & Staff Helpers ------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (p.role in ('owner', 'admin') or lower(p.username) = 'gekdake')
      and p.banned_at is null
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (p.role in ('owner', 'admin', 'moderator') or lower(p.username) = 'gekdake' or coalesce(array_length(p.permissions, 1), 0) > 0)
      and p.banned_at is null
  );
$$;

create or replace function public.has_permission(perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.banned_at is null
      and (
        p.role in ('owner', 'admin')
        or lower(p.username) = 'gekdake'
        or perm = any (p.permissions)
        or (p.role = 'moderator' and perm in ('moderate_videos', 'moderate_comments', 'mute_users', 'manage_words'))
      )
  );
$$;

grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.has_permission(text) to anon, authenticated;

-- Guard muted users from commenting
create or replace function public.comments_mute_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null then
    return new;
  end if;
  if exists (
    select 1 from public.profiles p
    where p.id = new.author_id
      and p.muted_until is not null
      and p.muted_until > now()
  ) then
    raise exception 'muted' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_mute_guard on public.comments;
create trigger comments_mute_guard
  before insert on public.comments
  for each row execute function public.comments_mute_guard();

-- 4. Site Announcements --------------------------------------------------------

create table if not exists public.site_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  level text not null default 'info',
  link_url text,
  link_label text,
  active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint site_announcements_level_valid check (level in ('info', 'celebration', 'warning', 'urgent')),
  constraint site_announcements_title_len check (char_length(title) between 1 and 140),
  constraint site_announcements_body_len check (char_length(body) <= 500)
);

alter table public.site_announcements enable row level security;
revoke all on public.site_announcements from anon, authenticated;
grant select on public.site_announcements to anon, authenticated;

drop policy if exists "everyone reads active announcements" on public.site_announcements;
create policy "everyone reads active announcements"
  on public.site_announcements for select to anon, authenticated
  using (active = true or (select public.is_staff()));

-- 5. Admin Role & Permission RPCs ----------------------------------------------

create or replace function public.admin_list_users(q text default '', role_filter text default '', lim int default 100)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  role text,
  permissions text[],
  verified boolean,
  custom_title text,
  banned_at timestamptz,
  muted_until timestamptz,
  channel_handle text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not_admin' using errcode = 'P0001';
  end if;
  return query
  select
    p.id, p.username, p.display_name, p.avatar_url,
    case when lower(p.username) = 'gekdake' then 'owner' else p.role end,
    p.permissions, p.verified, p.custom_title, p.banned_at, p.muted_until,
    c.handle, p.created_at
  from public.profiles p
  left join public.channels c on c.owner_id = p.id
  where (coalesce(q, '') = '' or p.username ilike '%' || q || '%' or p.display_name ilike '%' || q || '%')
    and (coalesce(role_filter, '') = '' or p.role = role_filter)
  order by
    case when lower(p.username) = 'gekdake' then 0
         when p.role = 'owner' then 1
         when p.role = 'admin' then 2
         when p.role = 'moderator' then 3
         when p.role = 'vip' then 4
         else 5 end,
    p.created_at desc
  limit least(greatest(coalesce(lim, 100), 1), 500);
end;
$$;

create or replace function public.admin_set_user_role(
  target_user uuid,
  new_role text,
  new_permissions text[] default '{}',
  is_verified boolean default false,
  badge_title text default '',
  reason text default ''
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  target_row public.profiles;
  my_row public.profiles;
begin
  if not public.has_permission('manage_roles') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  select * into my_row from public.profiles where id = me;
  select * into target_row from public.profiles where id = target_user;
  if target_row.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if lower(target_row.username) = 'gekdake' then
    raise exception 'founder_protected' using errcode = 'P0001';
  end if;
  if new_role not in ('admin', 'moderator', 'vip', 'user') then
    raise exception 'bad_role' using errcode = 'P0001';
  end if;
  if lower(my_row.username) <> 'gekdake' and my_row.role <> 'owner' then
    if target_row.role in ('owner', 'admin') or new_role in ('owner', 'admin') then
      raise exception 'not_allowed' using errcode = 'P0001';
    end if;
  end if;

  update public.profiles
     set role = new_role,
         permissions = coalesce(new_permissions, '{}'),
         verified = coalesce(is_verified, false),
         custom_title = left(coalesce(badge_title, ''), 40)
   where id = target_user;

  update public.channels
     set verified = coalesce(is_verified, false)
   where owner_id = target_user;

  perform public.mod_write_log(me, 'set_role:' || new_role, 'channel', target_user, '@' || target_row.username, coalesce(reason, ''));
end;
$$;

create or replace function public.admin_mute_user(target_user uuid, minutes int, reason text default '')
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  target_row public.profiles;
begin
  if not public.has_permission('mute_users') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  select * into target_row from public.profiles where id = target_user;
  if target_row.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if lower(target_row.username) = 'gekdake' or target_row.role in ('owner', 'admin') then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  update public.profiles
     set muted_until = case when coalesce(minutes, 0) <= 0 then null else now() + make_interval(mins => minutes) end,
         mute_reason = case when coalesce(minutes, 0) <= 0 then null else left(coalesce(reason, ''), 300) end
   where id = target_user;
  perform public.mod_write_log(me, case when coalesce(minutes, 0) <= 0 then 'unmute' else 'mute' end, 'channel', target_user, '@' || target_row.username, coalesce(reason, ''));
end;
$$;

grant execute on function public.admin_list_users(text, text, int) to authenticated;
grant execute on function public.admin_set_user_role(uuid, text, text[], boolean, text, text) to authenticated;
grant execute on function public.admin_mute_user(uuid, int, text) to authenticated;

-- 6. Enable core LahmacunTube features out of the box --------------------------

update public.feature_flags
   set mode = 'everyone'
 where key in (
   'accounts', 'channels', 'upload', 'processing', 'watch', 'feed',
   'subscriptions', 'search', 'engagement', 'comments', 'shorts',
   'studio', 'stats', 'moderation', 'launch', 'flag_panel'
 );
