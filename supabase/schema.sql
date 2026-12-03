-- =============================================================================
-- Campus Reserve — Arid University Room & Resource Booking System
-- Complete Idempotent PostgreSQL / Supabase Schema
-- Paste this entire file into the Supabase SQL Editor and run once.
-- =============================================================================

-- 1. Extensions
create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- 2. Custom Enums (idempotent)
do $$ begin
  create type public.user_role as enum ('student', 'staff', 'admin');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.booking_status as enum ('pending', 'approved', 'rejected', 'cancelled');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.resource_type as enum (
    'classroom',
    'computer_lab',
    'seminar_hall',
    'meeting_room',
    'auditorium',
    'sports_room',
    'other'
  );
exception when duplicate_object then null;
end $$;

-- 3. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  university_id text not null default '',
  role public.user_role not null default 'student',
  created_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  type public.resource_type not null default 'classroom',
  capacity integer not null check (capacity > 0),
  location text not null,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  start_time timestamptz not null,
  end_time timestamptz not null,
  reason text not null check (char_length(trim(reason)) > 0),
  status public.booking_status not null default 'pending',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_end_after_start check (end_time > start_time),
  constraint bookings_max_8_hours check (end_time <= start_time + interval '8 hours'),
  constraint bookings_no_overlap exclude using gist (
    resource_id with =,
    tstzrange(start_time, end_time, '[)') with &&
  ) where (status in ('pending', 'approved'))
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Lightweight availability feed table (no PII, no reasons, no user_id)
-- Used so Supabase Realtime broadcasts slot changes to all authenticated users
-- without exposing private booking reasons or user IDs on the bookings table.
create table if not exists public.availability_feed (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  resource_id uuid not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  status public.booking_status not null,
  updated_at timestamptz not null default now()
);

-- 4. Performance Indexes
create index if not exists idx_bookings_resource_start on public.bookings (resource_id, start_time);
create index if not exists idx_bookings_user_id on public.bookings (user_id);
create index if not exists idx_bookings_status on public.bookings (status);
create index if not exists idx_bookings_created_at on public.bookings (created_at desc);
create index if not exists idx_notifications_user_created on public.notifications (user_id, created_at desc);
create index if not exists idx_availability_feed_resource on public.availability_feed (resource_id, start_time);

-- 5. Helper Functions
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Helper for formatting timestamps in Arid University local timezone (Asia/Karachi, PKT)
create or replace function public.format_pkt(ts timestamptz)
returns text
language sql
immutable
as $$
  select to_char(ts at time zone 'Asia/Karachi', 'DD Mon YYYY, HH24:MI') || ' PKT';
$$;

-- 6. Public Availability View (exposes only non-sensitive scheduling slots)
create or replace view public.public_availability as
select
  id,
  resource_id,
  start_time,
  end_time,
  status
from public.bookings
where status in ('pending', 'approved');

revoke all on public.public_availability from public;
revoke all on public.public_availability from anon;
grant select on public.public_availability to authenticated;

-- 7. Triggers & Trigger Functions

-- 7a. Create profile automatically when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  final_role public.user_role;
  meta_name text;
  meta_uni_id text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'student');
  if requested_role in ('student', 'staff') then
    final_role := requested_role::public.user_role;
  else
    final_role := 'student';
  end if;

  meta_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');
  if meta_name is null then
    meta_name := split_part(coalesce(new.email, 'Campus User'), '@', 1);
  end if;

  meta_uni_id := trim(coalesce(new.raw_user_meta_data->>'university_id', ''));

  insert into public.profiles (id, full_name, email, university_id, role)
  values (new.id, meta_name, new.email, meta_uni_id, final_role)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7b. Prevent non-admins from changing their own role in profiles
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only administrators can change user roles.';
  end if;
  if new.email is distinct from old.email and not public.is_admin() then
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- 7c. Validate booking rules before insert/update
create or replace function public.validate_booking_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  resource_active boolean;
begin
  -- Basic time validations
  if new.end_time <= new.start_time then
    raise exception 'End time must be after start time.' using errcode = 'P0001';
  end if;

  if new.end_time > new.start_time + interval '8 hours' then
    raise exception 'A single booking cannot exceed 8 hours.' using errcode = 'P0001';
  end if;

  if tg_op = 'INSERT' then
    -- Enforce non-admin ownership and initial status
    if not public.is_admin() then
      new.user_id := auth.uid();
      new.status := 'pending';
      new.admin_note := null;
    end if;

    if new.start_time < now() - interval '1 minute' then
      raise exception 'Bookings cannot start in the past.' using errcode = 'P0001';
    end if;

    select is_active into resource_active
    from public.resources
    where id = new.resource_id;

    if resource_active is null then
      raise exception 'Selected resource does not exist.' using errcode = 'P0001';
    end if;

    if not resource_active then
      raise exception 'This resource is currently deactivated and cannot be booked.' using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := now();

    if not public.is_admin() then
      if old.user_id <> auth.uid() then
        raise exception 'You can only modify your own bookings.' using errcode = '42501';
      end if;

      if old.start_time <= now() then
        raise exception 'Cannot modify or cancel a booking after it has already started.' using errcode = 'P0001';
      end if;

      if old.status in ('rejected', 'cancelled') then
        raise exception 'Cannot modify a booking that is already rejected or cancelled.' using errcode = 'P0001';
      end if;

      if new.status not in ('pending', 'cancelled') then
        raise exception 'Only administrators can approve or reject bookings.' using errcode = '42501';
      end if;

      -- If user edits an approved booking's schedule/room/reason without cancelling, revert to pending
      if old.status = 'approved' and new.status <> 'cancelled' and (
        new.resource_id is distinct from old.resource_id or
        new.start_time is distinct from old.start_time or
        new.end_time is distinct from old.end_time or
        new.reason is distinct from old.reason
      ) then
        new.status := 'pending';
        new.admin_note := null;
      end if;

      if (new.start_time is distinct from old.start_time) and new.start_time < now() - interval '1 minute' then
        raise exception 'Updated booking cannot start in the past.' using errcode = 'P0001';
      end if;

      if new.resource_id is distinct from old.resource_id then
        select is_active into resource_active from public.resources where id = new.resource_id;
        if resource_active is not true then
          raise exception 'Selected resource is currently unavailable.' using errcode = 'P0001';
        end if;
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_booking_before_write on public.bookings;
create trigger trg_validate_booking_before_write
  before insert or update on public.bookings
  for each row execute function public.validate_booking_before_write();

-- 7d. Prevent deleting resources that have upcoming active bookings
create or replace function public.prevent_resource_delete_with_upcoming()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.bookings
    where resource_id = old.id
      and status in ('pending', 'approved')
      and end_time > now()
  ) then
    raise exception 'Cannot delete resource with upcoming active bookings. Deactivate it instead.' using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_resource_delete_with_upcoming on public.resources;
create trigger trg_prevent_resource_delete_with_upcoming
  before delete on public.resources
  for each row execute function public.prevent_resource_delete_with_upcoming();

-- 7e. Sync availability_feed & create automatic notifications on booking changes
create or replace function public.handle_booking_after_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  res_name text;
  user_name text;
  slot_label text;
  note_suffix text;
begin
  if tg_op = 'INSERT' then
    -- Sync availability feed
    insert into public.availability_feed (booking_id, resource_id, start_time, end_time, status, updated_at)
    values (new.id, new.resource_id, new.start_time, new.end_time, new.status, now())
    on conflict (booking_id) do update
      set resource_id = excluded.resource_id,
          start_time = excluded.start_time,
          end_time = excluded.end_time,
          status = excluded.status,
          updated_at = now();

    select name into res_name from public.resources where id = new.resource_id;
    select full_name into user_name from public.profiles where id = new.user_id;
    slot_label := public.format_pkt(new.start_time);

    -- Notify requester
    insert into public.notifications (user_id, title, message)
    values (
      new.user_id,
      'Booking Submitted',
      format('Your request for %s on %s is pending administrator approval.', coalesce(res_name, 'Room'), slot_label)
    );

    -- Notify all admins when a new booking is pending
    if new.status = 'pending' then
      insert into public.notifications (user_id, title, message)
      select
        p.id,
        'New Booking Request',
        format('%s requested %s for %s.', coalesce(user_name, 'A campus member'), coalesce(res_name, 'Room'), slot_label)
      from public.profiles p
      where p.role = 'admin' and p.id <> new.user_id;
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Sync availability feed
    update public.availability_feed
    set resource_id = new.resource_id,
        start_time = new.start_time,
        end_time = new.end_time,
        status = new.status,
        updated_at = now()
    where booking_id = new.id;

    select name into res_name from public.resources where id = new.resource_id;
    select full_name into user_name from public.profiles where id = new.user_id;
    slot_label := public.format_pkt(new.start_time);
    note_suffix := case
      when nullif(trim(coalesce(new.admin_note, '')), '') is not null
        then ' Note: ' || trim(new.admin_note)
      else ''
    end;

    if new.status is distinct from old.status then
      if new.status = 'approved' then
        insert into public.notifications (user_id, title, message)
        values (
          new.user_id,
          'Booking Approved',
          format('Your booking for %s on %s has been approved.%s', coalesce(res_name, 'Room'), slot_label, note_suffix)
        );
      elsif new.status = 'rejected' then
        insert into public.notifications (user_id, title, message)
        values (
          new.user_id,
          'Booking Rejected',
          format('Your booking for %s on %s was rejected.%s', coalesce(res_name, 'Room'), slot_label, note_suffix)
        );
      elsif new.status = 'cancelled' then
        insert into public.notifications (user_id, title, message)
        values (
          new.user_id,
          'Booking Cancelled',
          format('Your booking for %s on %s has been cancelled and the slot is now released.', coalesce(res_name, 'Room'), slot_label)
        );

        -- Also notify admins if an active booking was cancelled by the requester
        if old.status in ('pending', 'approved') and auth.uid() = new.user_id then
          insert into public.notifications (user_id, title, message)
          select
            p.id,
            'Booking Cancelled',
            format('%s cancelled their booking for %s (%s).', coalesce(user_name, 'A user'), coalesce(res_name, 'Room'), slot_label)
          from public.profiles p
          where p.role = 'admin' and p.id <> new.user_id;
        end if;
      end if;
    end if;

    return new;
  end if;

  if tg_op = 'DELETE' then
    -- availability_feed row is automatically removed by ON DELETE CASCADE,
    -- but notify the user if their profile still exists
    if exists (select 1 from public.profiles where id = old.user_id) and old.status in ('pending', 'approved') then
      select name into res_name from public.resources where id = old.resource_id;
      slot_label := public.format_pkt(old.start_time);

      insert into public.notifications (user_id, title, message)
      values (
        old.user_id,
        'Booking Removed',
        format('Your booking for %s on %s was deleted and the time slot is now open.', coalesce(res_name, 'Room'), slot_label)
      );
    end if;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_booking_after_change on public.bookings;
create trigger trg_booking_after_change
  after insert or update or delete on public.bookings
  for each row execute function public.handle_booking_after_change();

-- 8. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.resources enable row level security;
alter table public.bookings enable row level security;
alter table public.notifications enable row level security;
alter table public.availability_feed enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Resources policies
drop policy if exists "resources_select_authenticated" on public.resources;
create policy "resources_select_authenticated"
  on public.resources for select
  to authenticated
  using (true);

drop policy if exists "resources_insert_admin" on public.resources;
create policy "resources_insert_admin"
  on public.resources for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "resources_update_admin" on public.resources;
create policy "resources_update_admin"
  on public.resources for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "resources_delete_admin" on public.resources;
create policy "resources_delete_admin"
  on public.resources for delete
  to authenticated
  using (public.is_admin());

-- Bookings policies (strict privacy: users only read their own rows; admins read all)
drop policy if exists "bookings_select_own_or_admin" on public.bookings;
create policy "bookings_select_own_or_admin"
  on public.bookings for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "bookings_insert_own" on public.bookings;
create policy "bookings_insert_own"
  on public.bookings for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "bookings_update_own_before_start_or_admin" on public.bookings;
create policy "bookings_update_own_before_start_or_admin"
  on public.bookings for update
  to authenticated
  using ((user_id = auth.uid() and start_time > now()) or public.is_admin())
  with check ((user_id = auth.uid() and start_time > now()) or public.is_admin());

drop policy if exists "bookings_delete_own_before_start_or_admin" on public.bookings;
create policy "bookings_delete_own_before_start_or_admin"
  on public.bookings for delete
  to authenticated
  using ((user_id = auth.uid() and start_time > now()) or public.is_admin());

-- Notifications policies (read/update own only; inserts happen exclusively via triggers)
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Availability feed policy (non-sensitive schedule slots for live updates)
drop policy if exists "availability_feed_select_authenticated" on public.availability_feed;
create policy "availability_feed_select_authenticated"
  on public.availability_feed for select
  to authenticated
  using (true);

-- 9. Admin Reports Views & RPC
create or replace view public.report_summary as
select
  count(*)::int as total_bookings,
  count(*) filter (where status = 'pending')::int as pending_bookings,
  count(*) filter (where status = 'approved')::int as approved_bookings,
  count(*) filter (where status = 'rejected')::int as rejected_bookings,
  count(*) filter (where status = 'cancelled')::int as cancelled_bookings
from public.bookings;

create or replace view public.report_bookings_per_resource as
select
  r.id as resource_id,
  r.name as resource_name,
  r.type as resource_type,
  count(b.id)::int as total_bookings,
  count(b.id) filter (where b.status = 'approved')::int as approved_bookings,
  coalesce(
    round(sum(extract(epoch from (b.end_time - b.start_time)) / 3600.0) filter (where b.status = 'approved'), 1),
    0
  )::numeric as approved_hours
from public.resources r
left join public.bookings b on b.resource_id = r.id
group by r.id, r.name, r.type
order by total_bookings desc, r.name asc;

create or replace view public.report_bookings_per_day as
select
  (d.day)::date as booking_date,
  count(b.id)::int as total_bookings
from generate_series(
  (now() at time zone 'Asia/Karachi')::date - interval '29 days',
  (now() at time zone 'Asia/Karachi')::date,
  interval '1 day'
) as d(day)
left join public.bookings b
  on (b.start_time at time zone 'Asia/Karachi')::date = (d.day)::date
group by d.day
order by d.day asc;

create or replace view public.report_bookings_by_role as
select
  p.role,
  count(b.id)::int as total_bookings
from public.profiles p
left join public.bookings b on b.user_id = p.id
group by p.role
order by total_bookings desc;

revoke all on public.report_summary, public.report_bookings_per_resource, public.report_bookings_per_day, public.report_bookings_by_role from public, anon, authenticated;

-- Admin-only RPC with optional PKT date range filtering
create or replace function public.get_booking_reports(
  p_start_date date default null,
  p_end_date date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start date := coalesce(p_start_date, (now() at time zone 'Asia/Karachi')::date - 29);
  v_end date := coalesce(p_end_date, (now() at time zone 'Asia/Karachi')::date);
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can access booking reports.' using errcode = '42501';
  end if;

  if v_end < v_start then
    raise exception 'End date must be on or after start date.' using errcode = 'P0001';
  end if;

  with filtered_bookings as (
    select b.*, p.role as user_role
    from public.bookings b
    join public.profiles p on p.id = b.user_id
    where (b.start_time at time zone 'Asia/Karachi')::date between v_start and v_end
  ),
  status_agg as (
    select s.status::text as status, count(fb.id)::int as count
    from unnest(enum_range(null::public.booking_status)) as s(status)
    left join filtered_bookings fb on fb.status = s.status
    group by s.status
  ),
  resource_agg as (
    select
      r.id as resource_id,
      r.name as resource_name,
      r.type::text as resource_type,
      count(fb.id)::int as count,
      count(fb.id) filter (where fb.status = 'approved')::int as approved_count,
      coalesce(round(sum(extract(epoch from (fb.end_time - fb.start_time)) / 3600.0) filter (where fb.status = 'approved'), 1), 0)::float as approved_hours
    from public.resources r
    left join filtered_bookings fb on fb.resource_id = r.id
    group by r.id, r.name, r.type
    order by count desc, r.name asc
  ),
  day_agg as (
    select
      to_char(d.day, 'YYYY-MM-DD') as day,
      count(fb.id)::int as count,
      count(fb.id) filter (where fb.status = 'approved')::int as approved_count
    from generate_series(v_start, v_end, interval '1 day') as d(day)
    left join filtered_bookings fb on (fb.start_time at time zone 'Asia/Karachi')::date = d.day::date
    group by d.day
    order by d.day asc
  ),
  role_agg as (
    select
      r.role::text as role,
      count(fb.id)::int as count
    from unnest(enum_range(null::public.user_role)) as r(role)
    left join filtered_bookings fb on fb.user_role = r.role
    group by r.role
    order by count desc
  )
  select jsonb_build_object(
    'start_date', v_start,
    'end_date', v_end,
    'total_bookings', (select count(*)::int from filtered_bookings),
    'by_status', coalesce((select jsonb_agg(row_to_json(status_agg)) from status_agg), '[]'::jsonb),
    'by_resource', coalesce((select jsonb_agg(row_to_json(resource_agg)) from resource_agg), '[]'::jsonb),
    'top_rooms', coalesce((select jsonb_agg(row_to_json(t)) from (select * from resource_agg where count > 0 limit 5) t), '[]'::jsonb),
    'by_day', coalesce((select jsonb_agg(row_to_json(day_agg)) from day_agg), '[]'::jsonb),
    'by_role', coalesce((select jsonb_agg(row_to_json(role_agg)) from role_agg), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.get_booking_reports(date, date) to authenticated;

-- 10. Enable Supabase Realtime
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bookings'
  ) then
    alter publication supabase_realtime add table public.bookings;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'resources'
  ) then
    alter publication supabase_realtime add table public.resources;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'availability_feed'
  ) then
    alter publication supabase_realtime add table public.availability_feed;
  end if;
end $$;

-- 11. Seed Sample Arid University Resources (idempotent)
insert into public.resources (name, type, capacity, location, description, is_active)
values
  ('Main Seminar Hall', 'seminar_hall', 150, 'Academic Block A, Ground Floor', 'Tiered seminar hall equipped with dual laser projectors, podium audio, and lecture capture.', true),
  ('Computer Lab 1', 'computer_lab', 45, 'CS Department, Block B, Room 201', '45 workstation PCs with Linux/Windows dual boot, high-speed fiber, and smart board.', true),
  ('Computer Lab 2 (AI & Data)', 'computer_lab', 40, 'CS Department, Block B, Room 204', 'GPU-equipped computing lab for machine learning, database systems, and software engineering labs.', true),
  ('CS Classroom 101', 'classroom', 60, 'Academic Block B, 1st Floor', 'Standard lecture room with ceiling projector, whiteboard wall, and acoustic paneling.', true),
  ('CS Classroom 102', 'classroom', 60, 'Academic Block B, 1st Floor', 'Bright corner lecture room suited for tutorials, quizzes, and departmental seminars.', true),
  ('Main Auditorium', 'auditorium', 400, 'Central Campus Complex', 'Primary university auditorium for convocations, guest keynotes, and inter-departmental conferences.', true),
  ('Faculty Meeting Room A', 'meeting_room', 18, 'Administration Block, 2nd Floor', 'Executive boardroom with video conferencing camera, display screen, and glass privacy partitions.', true),
  ('Senate Conference Room', 'meeting_room', 30, 'Administration Block, 3rd Floor', 'Formal committee room for thesis defenses, academic council reviews, and faculty panels.', true),
  ('Indoor Sports Complex', 'sports_room', 80, 'Student Activity Center', 'Multi-purpose indoor court for badminton, table tennis, and intramural university events.', true),
  ('Research Lab #3 (Block-C) & Studio', 'other', 24, 'Research Wing, Block C', 'Collaborative innovation studio with modular tables, prototyping benches, and presentation screen.', true)
on conflict (name) do nothing;

-- =============================================================================
-- HOW TO CREATE YOUR FIRST ADMIN USER
-- 1. Sign up normally in the Campus Reserve app (as Student or Staff) and verify your email.
-- 2. Run the line below in the Supabase SQL Editor, replacing with your email:
--
--    update public.profiles set role = 'admin' where email = 'your-email@arid.edu.pk';
--
-- 3. Refresh the app to unlock Admin navigation and controls.
-- =============================================================================
