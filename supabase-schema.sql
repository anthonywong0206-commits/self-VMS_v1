-- 義工服務時數自助平台 Supabase Schema

create extension if not exists "uuid-ossp";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text unique not null,
  role text not null default 'volunteer' check (role in ('volunteer', 'admin')),
  phone text,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.service_records (
  id uuid primary key default uuid_generate_v4(),
  volunteer_id uuid not null references public.profiles(id) on delete cascade,
  service_date date not null,
  service_type text not null,
  service_name text not null,
  location text,
  start_time time not null,
  end_time time not null,
  hours numeric(6,2) not null default 0,
  allowance numeric(8,2) not null default 0,
  remarks text,
  proof_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.export_logs (
  id uuid primary key default uuid_generate_v4(),
  export_type text not null check (export_type in ('excel', 'pdf')),
  month text not null,
  generated_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

alter table public.profiles enable row level security;
alter table public.service_records enable row level security;
alter table public.export_logs enable row level security;

-- profiles policies
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
for insert with check (id = auth.uid());

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
for update using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

-- service_records policies
drop policy if exists "records_select_self_or_admin" on public.service_records;
create policy "records_select_self_or_admin" on public.service_records
for select using (volunteer_id = auth.uid() or public.is_admin());

drop policy if exists "records_insert_self_or_admin" on public.service_records;
create policy "records_insert_self_or_admin" on public.service_records
for insert with check (volunteer_id = auth.uid() or public.is_admin());

drop policy if exists "records_update_admin_only" on public.service_records;
create policy "records_update_admin_only" on public.service_records
for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "records_delete_admin_only" on public.service_records;
create policy "records_delete_admin_only" on public.service_records
for delete using (public.is_admin());

-- export logs policies
drop policy if exists "export_logs_admin_all" on public.export_logs;
create policy "export_logs_admin_all" on public.export_logs
for all using (public.is_admin()) with check (public.is_admin());

-- storage bucket optional policy reminder:
-- Create bucket named 'proofs'. For stricter production usage, make it private and create signed URLs.
