-- Dealer recon: the first tables. This is the dealer app's OWN Supabase project: nothing here is shared with Lintel.
--
-- A dealer group (the owner) has stores; people belong to stores; cars move through recon stages at a store.
-- Row-level security: a person sees and changes only the stores they belong to.

create table public.dealer_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.dealer_groups (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  brand text,
  goal_days numeric(4, 1) not null default 3 check (goal_days > 0 and goal_days <= 60),
  stages jsonb,                       -- null = the default stages (src/domain/stages.js)
  created_at timestamptz not null default now()
);

create table public.store_members (
  store_id uuid not null references public.stores (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'tech' check (role in ('owner', 'manager', 'tech', 'vendor')),
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create table public.cars (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  vin text not null check (vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  stock text,
  year int,
  make text,
  model text,
  trim text,
  mileage int check (mileage is null or mileage >= 0),
  arrived_at timestamptz not null default now(),
  frontline_at timestamptz,
  needs text[] not null default '{}', -- stage keys this car still needs (from intake)
  listing_text text,                  -- the ad or sticker lines, for the feature check
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  unique (store_id, vin)
);
create index cars_store_open on public.cars (store_id) where frontline_at is null;

-- Every move between stages, so days in each stage are measured, not guessed.
create table public.stage_events (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  stage text not null check (char_length(stage) between 1 and 40),
  done boolean not null default false,
  at timestamptz not null default now(),
  by_user uuid references auth.users (id),
  note text check (note is null or char_length(note) <= 500)
);
create index stage_events_car on public.stage_events (car_id, at);

-- What the walkaround and the feature check found. Damage is only counted once a person confirms it.
create table public.findings (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  kind text not null check (kind in ('damage', 'missing_feature', 'mechanical', 'other')),
  panel text,                         -- e.g. 'front bumper', 'driver door'
  label text not null check (char_length(label) between 1 and 200),
  est_cost numeric(10, 2),
  msrp numeric(10, 2),                -- missing features: the option's factory price
  stage text,                         -- which stage fixes it
  status text not null default 'suggested' check (status in ('suggested', 'confirmed', 'dismissed', 'fixed')),
  source text not null default 'person' check (source in ('person', 'ai', 'build_data')),
  photo_path text,
  created_at timestamptz not null default now()
);
create index findings_car on public.findings (car_id);

-- Build data is paid per VIN: kept here so the same VIN is never bought twice (any store; it's factory data).
create table public.vin_builds (
  vin text primary key check (vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  source text not null,
  build jsonb not null,
  fetched_at timestamptz not null default now()
);

-- Who belongs where.
create function public.my_store_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select store_id from public.store_members where user_id = auth.uid()
$$;

alter table public.dealer_groups enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.cars enable row level security;
alter table public.stage_events enable row level security;
alter table public.findings enable row level security;
alter table public.vin_builds enable row level security;

create policy groups_read on public.dealer_groups for select
  using (id in (select group_id from public.stores where id in (select public.my_store_ids())));
create policy stores_read on public.stores for select using (id in (select public.my_store_ids()));
create policy members_read on public.store_members for select using (store_id in (select public.my_store_ids()));

create policy cars_all on public.cars for all
  using (store_id in (select public.my_store_ids()))
  with check (store_id in (select public.my_store_ids()));
create policy events_all on public.stage_events for all
  using (car_id in (select id from public.cars where store_id in (select public.my_store_ids())))
  with check (car_id in (select id from public.cars where store_id in (select public.my_store_ids())));
create policy findings_all on public.findings for all
  using (car_id in (select id from public.cars where store_id in (select public.my_store_ids())))
  with check (car_id in (select id from public.cars where store_id in (select public.my_store_ids())));
-- vin_builds: read by any signed-in member; written only by the vin-build function (service role).
create policy vin_builds_read on public.vin_builds for select using (auth.uid() is not null);
