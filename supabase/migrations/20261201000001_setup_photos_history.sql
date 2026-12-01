-- Lotkora beta: store setup, invites, car photos, and past repair orders (for real costs). Additive only.

-- ─── Store setup ────────────────────────────────────────────────────────────
-- A signed-in person creates their dealer group and first store and becomes its owner, in one step.
create function public.create_store(group_name text, store_name text, brand text default null, goal_days numeric default 3)
returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid; s uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if coalesce(trim(store_name), '') = '' then raise exception 'The store needs a name.'; end if;
  -- An owner adding another store to a group they already own keeps one group.
  select st.group_id into g from public.stores st join public.store_members m on m.store_id = st.id
    where m.user_id = auth.uid() and m.role = 'owner' limit 1;
  if g is null then
    insert into public.dealer_groups (name) values (coalesce(nullif(trim(group_name), ''), trim(store_name))) returning id into g;
  end if;
  insert into public.stores (group_id, name, brand, goal_days) values (g, trim(store_name), nullif(trim(brand), ''), coalesce(goal_days, 3)) returning id into s;
  insert into public.store_members (store_id, user_id, role) values (s, auth.uid(), 'owner');
  return s;
end $$;
revoke all on function public.create_store(text, text, text, numeric) from public;
grant execute on function public.create_store(text, text, text, numeric) to authenticated;

-- Owners and managers can change their store's goal and stages.
create policy stores_update on public.stores for update
  using (id in (select store_id from public.store_members where user_id = auth.uid() and role in ('owner', 'manager')))
  with check (id in (select store_id from public.store_members where user_id = auth.uid() and role in ('owner', 'manager')));

-- ─── Invites ────────────────────────────────────────────────────────────────
-- An owner or manager adds someone by email; when that person signs in with that email, they join the store.
create table public.store_invites (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null default 'tech' check (role in ('manager', 'tech', 'vendor')),
  invited_by uuid references auth.users (id),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_id, email)
);
alter table public.store_invites enable row level security;
create policy invites_manage on public.store_invites for all
  using (store_id in (select store_id from public.store_members where user_id = auth.uid() and role in ('owner', 'manager')))
  with check (store_id in (select store_id from public.store_members where user_id = auth.uid() and role in ('owner', 'manager')));

-- Called by the app after sign-in: joins every store this email was invited to. → how many joined.
create function public.accept_invites() returns int
language plpgsql security definer set search_path = public as $$
declare me text; n int := 0; r record;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email) into me from auth.users where id = auth.uid();
  for r in select * from public.store_invites where lower(email) = me and accepted_at is null loop
    insert into public.store_members (store_id, user_id, role) values (r.store_id, auth.uid(), r.role) on conflict do nothing;
    update public.store_invites set accepted_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.accept_invites() from public;
grant execute on function public.accept_invites() to authenticated;

-- Members list with emails, for the team screen (same store only).
create function public.store_team(p_store uuid) returns table (user_id uuid, email text, role text)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email::text, m.role from public.store_members m join auth.users u on u.id = m.user_id
  where m.store_id = p_store and p_store in (select public.my_store_ids())
$$;
revoke all on function public.store_team(uuid) from public;
grant execute on function public.store_team(uuid) to authenticated;

-- ─── Car photos (the damage walkaround) ─────────────────────────────────────
create table public.car_photos (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  angle text not null check (char_length(angle) between 1 and 40),
  path text not null,                 -- storage: car-photos/<store_id>/<car_id>/<file>
  scanned_at timestamptz,             -- when the AI looked at it
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);
create index car_photos_car on public.car_photos (car_id);
alter table public.car_photos enable row level security;
create policy photos_all on public.car_photos for all
  using (car_id in (select id from public.cars where store_id in (select public.my_store_ids())))
  with check (car_id in (select id from public.cars where store_id in (select public.my_store_ids())));

alter table public.findings add column if not exists photo_id uuid references public.car_photos (id) on delete set null;
alter table public.findings add column if not exists severity text check (severity is null or severity in ('minor', 'moderate', 'major'));
alter table public.findings add column if not exists damage_type text;
alter table public.findings add column if not exists confidence numeric(3, 2);
alter table public.findings add column if not exists cost_basis text; -- 'history' (store's own past jobs) or 'person'

insert into storage.buckets (id, name, public) values ('car-photos', 'car-photos', false) on conflict (id) do nothing;
-- Files live under <store_id>/…; a member reads and adds files for their own stores only.
create policy car_photos_read on storage.objects for select
  using (bucket_id = 'car-photos' and (storage.foldername(name))[1]::uuid in (select public.my_store_ids()));
create policy car_photos_add on storage.objects for insert
  with check (bucket_id = 'car-photos' and (storage.foldername(name))[1]::uuid in (select public.my_store_ids()));

-- ─── Past repair orders (real numbers) ──────────────────────────────────────
-- Imported from the store's old tickets (CSV). Used for estimates: what this store actually paid per panel and repair.
create table public.past_tickets (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  import_id uuid not null,
  ro_date date,
  vin text,
  stock text,
  panel text,                         -- normalized: 'front bumper', 'driver door', …
  repair text not null,               -- normalized: 'dent', 'scratch', 'paint', 'replace', 'pdr', 'detail', …
  description text,
  cost numeric(10, 2) not null check (cost >= 0),
  hours numeric(6, 2),
  created_at timestamptz not null default now()
);
create index past_tickets_store on public.past_tickets (store_id, repair, panel);
alter table public.past_tickets enable row level security;
create policy past_tickets_all on public.past_tickets for all
  using (store_id in (select public.my_store_ids()))
  with check (store_id in (select public.my_store_ids()));
