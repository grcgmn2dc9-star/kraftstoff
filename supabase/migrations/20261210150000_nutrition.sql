-- Etappe 1: Ernährung (Lebensmittel, Tagebuch, Ziele, Körpergewicht)

create extension if not exists pg_trgm with schema extensions;

create type public.food_source as enum ('off', 'custom');
create type public.meal as enum ('breakfast', 'lunch', 'dinner', 'snack');

-- ---------------------------------------------------------------
-- Lebensmittel
--   owner_id IS NULL  → globaler Cache aus Open Food Facts (für alle lesbar)
--   owner_id = Nutzer → eigenes Lebensmittel bzw. eigene Korrektur
-- Nährwerte immer pro 100 g (bzw. 100 ml).
-- ---------------------------------------------------------------
create table public.foods (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid references auth.users (id) on delete cascade,
  barcode       text check (barcode ~ '^[0-9]{6,14}$'),
  name          text not null check (char_length(name) between 1 and 200),
  brand         text check (char_length(brand) <= 120),
  source        public.food_source not null default 'custom',
  kcal          numeric(7, 2) not null check (kcal between 0 and 1000),
  protein       numeric(6, 2) not null default 0 check (protein between 0 and 100),
  carbs         numeric(6, 2) not null default 0 check (carbs between 0 and 100),
  fat           numeric(6, 2) not null default 0 check (fat between 0 and 100),
  sugar         numeric(6, 2) check (sugar between 0 and 100),
  fiber         numeric(6, 2) check (fiber between 0 and 100),
  salt          numeric(6, 2) check (salt between 0 and 100),
  serving_g     numeric(7, 2) check (serving_g > 0 and serving_g <= 5000),
  serving_label text check (char_length(serving_label) <= 60),
  image_url     text check (char_length(image_url) <= 500),
  based_on      uuid references public.foods (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.foods is 'Lebensmittel: globaler OFF-Cache (owner_id null) und eigene Einträge';

create unique index foods_global_barcode_key on public.foods (barcode)
  where owner_id is null and barcode is not null;
create unique index foods_owner_barcode_key on public.foods (owner_id, barcode)
  where owner_id is not null and barcode is not null;
create index foods_owner_idx on public.foods (owner_id);
create index foods_name_trgm_idx on public.foods using gin (name extensions.gin_trgm_ops);
create index foods_brand_trgm_idx on public.foods using gin (brand extensions.gin_trgm_ops);

create trigger foods_set_updated_at
  before update on public.foods
  for each row execute function public.set_updated_at();

alter table public.foods enable row level security;

create policy "Lebensmittel lesen (global + eigene)" on public.foods
  for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

create policy "Eigene Lebensmittel anlegen" on public.foods
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and source = 'custom');

create policy "Eigene Lebensmittel ändern" on public.foods
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and source = 'custom');

create policy "Eigene Lebensmittel löschen" on public.foods
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Globalen OFF-Cache befüllen: nur über diese Funktion, nur Neuanlage
-- (bestehende Einträge werden nie überschrieben).
create function public.cache_off_food(
  p_barcode text, p_name text, p_brand text,
  p_kcal numeric, p_protein numeric, p_carbs numeric, p_fat numeric,
  p_sugar numeric, p_fiber numeric, p_salt numeric,
  p_serving_g numeric, p_serving_label text, p_image_url text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated';
  end if;

  insert into public.foods (owner_id, barcode, name, brand, source, kcal, protein, carbs, fat,
                            sugar, fiber, salt, serving_g, serving_label, image_url)
  values (null, p_barcode, p_name, p_brand, 'off', p_kcal, p_protein, p_carbs, p_fat,
          p_sugar, p_fiber, p_salt, p_serving_g, p_serving_label, p_image_url)
  on conflict (barcode) where owner_id is null and barcode is not null do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.foods where owner_id is null and barcode = p_barcode;
  end if;
  return v_id;
end;
$$;

revoke execute on function public.cache_off_food from public, anon;
grant execute on function public.cache_off_food to authenticated;

-- ---------------------------------------------------------------
-- Favoriten
-- ---------------------------------------------------------------
create table public.food_favorites (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  food_id    uuid not null references public.foods (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

create index food_favorites_food_idx on public.food_favorites (food_id);

alter table public.food_favorites enable row level security;

create policy "Favoriten verwalten (eigene)" on public.food_favorites
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- Tagebuch: speichert eine Nährwert-Kopie für die gegessene Menge,
-- damit spätere Änderungen am Lebensmittel alte Tage nicht verfälschen.
-- ---------------------------------------------------------------
create table public.diary_entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date       date not null,
  meal       public.meal not null,
  food_id    uuid references public.foods (id) on delete set null,
  amount_g   numeric(7, 1) not null check (amount_g > 0 and amount_g <= 10000),
  name       text not null check (char_length(name) between 1 and 200),
  brand      text,
  kcal       numeric(8, 2) not null check (kcal >= 0),
  protein    numeric(7, 2) not null default 0 check (protein >= 0),
  carbs      numeric(7, 2) not null default 0 check (carbs >= 0),
  fat        numeric(7, 2) not null default 0 check (fat >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index diary_entries_user_date_idx on public.diary_entries (user_id, date);
create index diary_entries_user_created_idx on public.diary_entries (user_id, created_at desc);
create index diary_entries_food_idx on public.diary_entries (food_id);

create trigger diary_entries_set_updated_at
  before update on public.diary_entries
  for each row execute function public.set_updated_at();

alter table public.diary_entries enable row level security;

create policy "Tagebuch verwalten (eigenes)" on public.diary_entries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- Ernährungsziele (gültig ab Datum → Verlauf bleibt erhalten)
-- ---------------------------------------------------------------
create table public.nutrition_goals (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  valid_from date not null default current_date,
  kcal       integer not null check (kcal between 800 and 8000),
  protein_g  integer not null check (protein_g between 0 and 600),
  carbs_g    integer not null check (carbs_g between 0 and 1200),
  fat_g      integer not null check (fat_g between 0 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, valid_from)
);

create trigger nutrition_goals_set_updated_at
  before update on public.nutrition_goals
  for each row execute function public.set_updated_at();

alter table public.nutrition_goals enable row level security;

create policy "Ziele verwalten (eigene)" on public.nutrition_goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- Körpergewicht (ein Wert pro Tag, intern immer kg)
-- ---------------------------------------------------------------
create table public.body_weights (
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date       date not null default current_date,
  weight_kg  numeric(5, 2) not null check (weight_kg between 20 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create trigger body_weights_set_updated_at
  before update on public.body_weights
  for each row execute function public.set_updated_at();

alter table public.body_weights enable row level security;

create policy "Gewicht verwalten (eigenes)" on public.body_weights
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
