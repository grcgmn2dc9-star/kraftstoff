-- Etappe 3: Rezepte/Vorlagen, Körpermaße, Auswertungen

/* ------------------------------------------------------------------ */
/* Rezepte                                                             */
/* ------------------------------------------------------------------ */

create table public.recipes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name       text not null check (char_length(name) between 1 and 100),
  servings   numeric(5, 2) not null default 1 check (servings > 0 and servings <= 100),
  notes      text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recipes_user_idx on public.recipes (user_id, name);
create trigger recipes_set_updated_at before update on public.recipes
  for each row execute function public.set_updated_at();

alter table public.recipes enable row level security;
create policy "Rezepte verwalten (eigene)" on public.recipes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.recipe_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  -- restrict: ein Lebensmittel, das in einem Rezept steckt, kann nicht still verschwinden
  food_id    uuid not null references public.foods (id) on delete restrict,
  amount_g   numeric(7, 1) not null check (amount_g > 0 and amount_g <= 10000),
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index recipe_items_recipe_idx on public.recipe_items (recipe_id, position);
create index recipe_items_food_idx on public.recipe_items (food_id);
create index recipe_items_user_idx on public.recipe_items (user_id);

alter table public.recipe_items enable row level security;
create policy "Rezept-Zutaten lesen (eigene)" on public.recipe_items
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Rezept-Zutaten anlegen (eigene)" on public.recipe_items
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid()))
  );
create policy "Rezept-Zutaten ändern (eigene)" on public.recipe_items
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid()))
  );
create policy "Rezept-Zutaten löschen (eigene)" on public.recipe_items
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Tagebuch: Eintrag kann aus einem Rezept stammen (Portionen statt Gramm)
alter table public.diary_entries
  add column recipe_id uuid references public.recipes (id) on delete set null,
  add column servings  numeric(6, 2) check (servings is null or (servings > 0 and servings <= 100));
create index diary_entries_recipe_idx on public.diary_entries (recipe_id);

/* ------------------------------------------------------------------ */
/* Körpermaße                                                          */
/* ------------------------------------------------------------------ */

create table public.body_measurements (
  user_id      uuid not null references auth.users (id) on delete cascade default auth.uid(),
  date         date not null,
  waist_cm     numeric(5, 1) check (waist_cm between 20 and 300),
  chest_cm     numeric(5, 1) check (chest_cm between 20 and 300),
  hips_cm      numeric(5, 1) check (hips_cm between 20 and 300),
  neck_cm      numeric(5, 1) check (neck_cm between 10 and 100),
  arm_cm       numeric(5, 1) check (arm_cm between 10 and 100),
  thigh_cm     numeric(5, 1) check (thigh_cm between 10 and 150),
  calf_cm      numeric(5, 1) check (calf_cm between 10 and 100),
  body_fat_pct numeric(4, 1) check (body_fat_pct between 2 and 70),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, date),
  check (num_nonnulls(waist_cm, chest_cm, hips_cm, neck_cm, arm_cm, thigh_cm, calf_cm, body_fat_pct) > 0)
);
create trigger body_measurements_set_updated_at before update on public.body_measurements
  for each row execute function public.set_updated_at();

alter table public.body_measurements enable row level security;
create policy "Körpermaße verwalten (eigene)" on public.body_measurements
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

/* ------------------------------------------------------------------ */
/* Auswertungen (security invoker → RLS gilt, jeder sieht nur Eigenes) */
/* ------------------------------------------------------------------ */

-- Arbeitssätze = abgehakt und kein Aufwärmsatz.
-- Geschätztes 1RM nach Epley, nur für 1–12 Wiederholungen aussagekräftig.

/** Verlauf einer Übung: pro abgeschlossenem Training die besten Werte. */
create function public.exercise_progress(p_exercise_id uuid)
returns table (
  workout_id uuid, day date, max_weight numeric, best_e1rm numeric, max_reps integer, volume numeric, sets integer
)
language sql stable security invoker set search_path = '' as $$
  select w.id,
         (w.started_at at time zone 'Europe/Berlin')::date,
         max(s.weight_kg),
         max(case when s.reps between 1 and 12 and s.weight_kg is not null
                  then case when s.reps = 1 then s.weight_kg else s.weight_kg * (1 + s.reps / 30.0) end end),
         max(s.reps)::integer,
         coalesce(sum(s.reps * coalesce(s.weight_kg, 0)), 0),
         count(*)::integer
  from public.workouts w
  join public.workout_exercises we on we.workout_id = w.id
  join public.workout_sets s on s.workout_exercise_id = we.id
  where we.exercise_id = p_exercise_id
    and w.finished_at is not null
    and s.completed and s.set_type <> 'warmup'
  group by w.id, w.started_at
  order by w.started_at;
$$;

/** Persönliche Rekorde je Übung. */
create function public.personal_records()
returns table (
  exercise_id uuid, name text, equipment public.equipment, type public.exercise_type,
  max_weight numeric, max_weight_day date, best_e1rm numeric, best_e1rm_day date,
  max_reps integer, max_reps_day date, workouts integer, last_day date
)
language sql stable security invoker set search_path = '' as $$
  with sets as (
    select we.exercise_id, s.weight_kg, s.reps,
           (w.started_at at time zone 'Europe/Berlin')::date as day,
           w.id as workout_id,
           case when s.reps between 1 and 12 and s.weight_kg is not null
                then case when s.reps = 1 then s.weight_kg else s.weight_kg * (1 + s.reps / 30.0) end end as e1rm
    from public.workouts w
    join public.workout_exercises we on we.workout_id = w.id
    join public.workout_sets s on s.workout_exercise_id = we.id
    where w.finished_at is not null and s.completed and s.set_type <> 'warmup'
  ),
  agg as (
    select exercise_id, count(distinct workout_id)::integer as workouts, max(day) as last_day
    from sets group by exercise_id
  ),
  mw as (
    select distinct on (exercise_id) exercise_id, weight_kg, day from sets
    where weight_kg is not null order by exercise_id, weight_kg desc, day
  ),
  me as (
    select distinct on (exercise_id) exercise_id, e1rm, day from sets
    where e1rm is not null order by exercise_id, e1rm desc, day
  ),
  mr as (
    select distinct on (exercise_id) exercise_id, reps, day from sets
    where reps is not null order by exercise_id, reps desc, day
  )
  select a.exercise_id, e.name, e.equipment, e.type,
         mw.weight_kg, mw.day, me.e1rm, me.day, mr.reps::integer, mr.day,
         a.workouts, a.last_day
  from agg a
  join public.exercises e on e.id = a.exercise_id
  left join mw on mw.exercise_id = a.exercise_id
  left join me on me.exercise_id = a.exercise_id
  left join mr on mr.exercise_id = a.exercise_id
  order by a.last_day desc, e.name;
$$;

/** Arbeitssätze pro Muskelgruppe und Woche (Montag). Hauptmuskel zählt 1, weitere Muskeln 0,5. */
create function public.muscle_sets_by_week(p_weeks integer default 8)
returns table (week_start date, muscle public.muscle, sets numeric)
language sql stable security invoker set search_path = '' as $$
  with done as (
    select date_trunc('week', w.started_at at time zone 'Europe/Berlin')::date as week_start,
           e.muscle_primary, e.muscles_secondary
    from public.workouts w
    join public.workout_exercises we on we.workout_id = w.id
    join public.exercises e on e.id = we.exercise_id
    join public.workout_sets s on s.workout_exercise_id = we.id
    where w.finished_at is not null
      and s.completed and s.set_type <> 'warmup'
      and e.type = 'strength'
      and w.started_at >= date_trunc('week', now() at time zone 'Europe/Berlin')
                          - make_interval(weeks => greatest(p_weeks, 1) - 1)
  ),
  credited as (
    select week_start, muscle_primary as muscle, 1.0 as credit from done
    union all
    select week_start, m, 0.5 from done, unnest(muscles_secondary) as m
  )
  select week_start, muscle, sum(credit) from credited
  group by week_start, muscle
  order by week_start, muscle;
$$;

revoke execute on function public.exercise_progress(uuid) from public, anon;
revoke execute on function public.personal_records() from public, anon;
revoke execute on function public.muscle_sets_by_week(integer) from public, anon;
grant execute on function public.exercise_progress(uuid) to authenticated;
grant execute on function public.personal_records() to authenticated;
grant execute on function public.muscle_sets_by_week(integer) to authenticated;
