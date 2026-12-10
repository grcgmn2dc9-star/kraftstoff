-- Wassertracking: eine Zeile pro Person und Tag, Trinkziel im Profil

alter table public.profiles
  add column water_goal_ml integer not null default 2500 check (water_goal_ml between 500 and 8000);

create table public.water_intake (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  ml         integer not null default 0 check (ml between 0 and 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.water_intake enable row level security;

create policy "water: eigene lesen" on public.water_intake
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "water: eigene anlegen" on public.water_intake
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "water: eigene ändern" on public.water_intake
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "water: eigene löschen" on public.water_intake
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Atomar hoch-/runterzählen (schnelles Mehrfachtippen verliert nichts). Läuft mit
-- den Rechten des Aufrufers → RLS gilt.
create function public.add_water(p_date date, p_delta integer)
returns integer
language sql
security invoker
set search_path = ''
as $$
  insert into public.water_intake as w (user_id, date, ml)
  values (auth.uid(), p_date, greatest(0, least(20000, p_delta)))
  on conflict (user_id, date) do update
    set ml = greatest(0, least(20000, w.ml + p_delta)), updated_at = now()
  returning ml;
$$;

revoke execute on function public.add_water(date, integer) from public, anon;
grant execute on function public.add_water(date, integer) to authenticated;
