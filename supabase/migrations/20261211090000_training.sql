-- Etappe 2: Training (Übungen, Pläne, Trainings-Log)
-- Alle Kind-Tabellen tragen user_id (einfache, schnelle RLS) und prüfen beim
-- Schreiben zusätzlich, dass der Eltern-Datensatz demselben Nutzer gehört.

create type public.exercise_type as enum ('strength', 'cardio');
create type public.equipment as enum
  ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other');
create type public.muscle as enum
  ('chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs',
   'quads', 'hamstrings', 'glutes', 'calves', 'full_body', 'cardio');
create type public.schedule_mode as enum ('rotation', 'weekdays');
create type public.set_type as enum ('normal', 'warmup', 'drop', 'failure');
create type public.effort_scale as enum ('rir', 'rpe');

alter table public.profiles
  add column effort_scale public.effort_scale not null default 'rir';

-- ---------------------------------------------------------------
-- Übungen (owner_id null = Standardübung)
-- ---------------------------------------------------------------
create table public.exercises (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid references auth.users (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 80),
  type              public.exercise_type not null default 'strength',
  equipment         public.equipment not null default 'other',
  muscle_primary    public.muscle not null,
  muscles_secondary public.muscle[] not null default '{}',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index exercises_global_name_key on public.exercises (lower(name)) where owner_id is null;
create unique index exercises_owner_name_key on public.exercises (owner_id, lower(name)) where owner_id is not null;
create index exercises_owner_idx on public.exercises (owner_id);

create trigger exercises_set_updated_at before update on public.exercises
  for each row execute function public.set_updated_at();

alter table public.exercises enable row level security;

create policy "Übungen lesen (Standard + eigene)" on public.exercises
  for select to authenticated using (owner_id is null or owner_id = (select auth.uid()));
create policy "Eigene Übungen anlegen" on public.exercises
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Eigene Übungen ändern" on public.exercises
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Eigene Übungen löschen" on public.exercises
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Hilfsfunktion: darf der Nutzer diese Übung verwenden?
create function public.can_use_exercise(p_exercise uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.exercises e
    where e.id = p_exercise and (e.owner_id is null or e.owner_id = (select auth.uid()))
  );
$$;

-- ---------------------------------------------------------------
-- Pläne
-- ---------------------------------------------------------------
create table public.plans (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade default auth.uid(),
  name          text not null check (char_length(name) between 1 and 60),
  schedule_mode public.schedule_mode not null default 'rotation',
  is_active     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index plans_user_idx on public.plans (user_id);
create unique index plans_one_active_per_user on public.plans (user_id) where is_active;

create trigger plans_set_updated_at before update on public.plans
  for each row execute function public.set_updated_at();

alter table public.plans enable row level security;
create policy "Pläne verwalten (eigene)" on public.plans
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.plan_days (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade default auth.uid(),
  plan_id    uuid not null references public.plans (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  weekday    smallint check (weekday between 1 and 7), -- ISO: 1 = Montag
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index plan_days_plan_idx on public.plan_days (plan_id, position);
create index plan_days_user_idx on public.plan_days (user_id);

create trigger plan_days_set_updated_at before update on public.plan_days
  for each row execute function public.set_updated_at();

alter table public.plan_days enable row level security;
create policy "Plan-Einheiten lesen (eigene)" on public.plan_days
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Plan-Einheiten schreiben (eigene)" on public.plan_days
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.plans p where p.id = plan_id and p.user_id = (select auth.uid())));
create policy "Plan-Einheiten ändern (eigene)" on public.plan_days
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.plans p where p.id = plan_id and p.user_id = (select auth.uid())));
create policy "Plan-Einheiten löschen (eigene)" on public.plan_days
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.plan_exercises (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  plan_day_id    uuid not null references public.plan_days (id) on delete cascade,
  exercise_id    uuid not null references public.exercises (id) on delete cascade,
  position       integer not null default 0,
  superset_group smallint check (superset_group between 1 and 99),
  target_sets    smallint not null default 3 check (target_sets between 1 and 20),
  reps_min       smallint check (reps_min between 1 and 100),
  reps_max       smallint check (reps_max between 1 and 100),
  rest_seconds   smallint not null default 90 check (rest_seconds between 0 and 900),
  notes          text check (char_length(notes) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (reps_max is null or reps_min is null or reps_max >= reps_min)
);

create index plan_exercises_day_idx on public.plan_exercises (plan_day_id, position);
create index plan_exercises_user_idx on public.plan_exercises (user_id);
create index plan_exercises_exercise_idx on public.plan_exercises (exercise_id);

create trigger plan_exercises_set_updated_at before update on public.plan_exercises
  for each row execute function public.set_updated_at();

alter table public.plan_exercises enable row level security;
create policy "Plan-Übungen lesen (eigene)" on public.plan_exercises
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Plan-Übungen anlegen (eigene)" on public.plan_exercises
  for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.plan_days d where d.id = plan_day_id and d.user_id = (select auth.uid()))
    and public.can_use_exercise(exercise_id));
create policy "Plan-Übungen ändern (eigene)" on public.plan_exercises
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.plan_days d where d.id = plan_day_id and d.user_id = (select auth.uid()))
    and public.can_use_exercise(exercise_id));
create policy "Plan-Übungen löschen (eigene)" on public.plan_exercises
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- Trainings
-- ---------------------------------------------------------------
create table public.workouts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  plan_id     uuid references public.plans (id) on delete set null,
  plan_day_id uuid references public.plan_days (id) on delete set null,
  name        text not null check (char_length(name) between 1 and 80),
  started_at  timestamptz not null default now(),
  finished_at timestamptz check (finished_at is null or finished_at >= started_at),
  notes       text check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index workouts_user_started_idx on public.workouts (user_id, started_at desc);
create index workouts_plan_idx on public.workouts (plan_id);
create index workouts_plan_day_idx on public.workouts (plan_day_id);
-- höchstens ein laufendes Training pro Nutzer
create unique index workouts_one_running_per_user on public.workouts (user_id) where finished_at is null;

create trigger workouts_set_updated_at before update on public.workouts
  for each row execute function public.set_updated_at();

alter table public.workouts enable row level security;
create policy "Trainings verwalten (eigene)" on public.workouts
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.workout_exercises (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade default auth.uid(),
  workout_id     uuid not null references public.workouts (id) on delete cascade,
  exercise_id    uuid not null references public.exercises (id) on delete restrict,
  position       integer not null default 0,
  superset_group smallint check (superset_group between 1 and 99),
  rest_seconds   smallint not null default 90 check (rest_seconds between 0 and 900),
  notes          text check (char_length(notes) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index workout_exercises_workout_idx on public.workout_exercises (workout_id, position);
create index workout_exercises_user_exercise_idx on public.workout_exercises (user_id, exercise_id);
create index workout_exercises_exercise_idx on public.workout_exercises (exercise_id);

create trigger workout_exercises_set_updated_at before update on public.workout_exercises
  for each row execute function public.set_updated_at();

alter table public.workout_exercises enable row level security;
create policy "Trainings-Übungen lesen (eigene)" on public.workout_exercises
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Trainings-Übungen anlegen (eigene)" on public.workout_exercises
  for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    and public.can_use_exercise(exercise_id));
create policy "Trainings-Übungen ändern (eigene)" on public.workout_exercises
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    and public.can_use_exercise(exercise_id));
create policy "Trainings-Übungen löschen (eigene)" on public.workout_exercises
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.workout_sets (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade default auth.uid(),
  workout_exercise_id uuid not null references public.workout_exercises (id) on delete cascade,
  position            integer not null default 0,
  set_type            public.set_type not null default 'normal',
  reps                smallint check (reps between 0 and 1000),
  weight_kg           numeric(6, 2) check (weight_kg between -200 and 1000), -- negativ = Unterstützung
  rir                 numeric(3, 1) check (rir between 0 and 10),
  duration_s          integer check (duration_s between 0 and 86400),
  distance_m          numeric(8, 1) check (distance_m between 0 and 1000000),
  completed           boolean not null default false,
  completed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index workout_sets_we_idx on public.workout_sets (workout_exercise_id, position);
create index workout_sets_user_idx on public.workout_sets (user_id);

create trigger workout_sets_set_updated_at before update on public.workout_sets
  for each row execute function public.set_updated_at();

alter table public.workout_sets enable row level security;
create policy "Sätze lesen (eigene)" on public.workout_sets
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Sätze anlegen (eigene)" on public.workout_sets
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.workout_exercises we
    where we.id = workout_exercise_id and we.user_id = (select auth.uid())));
create policy "Sätze ändern (eigene)" on public.workout_sets
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.workout_exercises we
    where we.id = workout_exercise_id and we.user_id = (select auth.uid())));
create policy "Sätze löschen (eigene)" on public.workout_sets
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------
-- Letzte Werte je Übung: Sätze aus dem jüngsten abgeschlossenen
-- Training (außer dem angegebenen), das die Übung enthält.
-- SECURITY INVOKER → RLS gilt, jeder sieht nur eigene Daten.
-- ---------------------------------------------------------------
create function public.last_sets(p_exercise_ids uuid[], p_exclude_workout uuid default null)
returns table (
  exercise_id uuid, workout_id uuid, started_at timestamptz,
  set_position integer, set_type public.set_type, reps smallint, weight_kg numeric,
  rir numeric, duration_s integer, distance_m numeric
)
language sql stable security invoker set search_path = '' as $$
  with latest as (
    select distinct on (we.exercise_id) we.exercise_id, we.id as we_id, w.id as workout_id, w.started_at
    from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.exercise_id = any (p_exercise_ids)
      and w.finished_at is not null
      and (p_exclude_workout is null or w.id <> p_exclude_workout)
      and exists (select 1 from public.workout_sets s where s.workout_exercise_id = we.id and s.completed)
    order by we.exercise_id, w.started_at desc
  )
  select l.exercise_id, l.workout_id, l.started_at,
         s.position, s.set_type, s.reps, s.weight_kg, s.rir, s.duration_s, s.distance_m
  from latest l
  join public.workout_sets s on s.workout_exercise_id = l.we_id and s.completed
  order by l.exercise_id, s.position;
$$;
