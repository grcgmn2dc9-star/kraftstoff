-- Etappe 4: Konto löschen
--
-- 1) RESTRICT → NO ACTION: Bei RESTRICT bricht das Löschen eines Nutzers ab, sobald
--    Postgres eine noch referenzierte Übung/ein Lebensmittel vor den abhängigen Zeilen
--    löscht. NO ACTION prüft erst am Ende des Statements – die Kaskade läuft durch,
--    direktes Löschen einer benutzten Übung/eines benutzten Lebensmittels scheitert
--    weiterhin mit 23503.
alter table public.workout_exercises
  drop constraint workout_exercises_exercise_id_fkey,
  add constraint workout_exercises_exercise_id_fkey
    foreign key (exercise_id) references public.exercises (id) on delete no action;

alter table public.recipe_items
  drop constraint recipe_items_food_id_fkey,
  add constraint recipe_items_food_id_fkey
    foreign key (food_id) references public.foods (id) on delete no action;

-- 2) Eigenes Konto löschen. SECURITY DEFINER, weil normale Nutzer keine Rechte auf
--    auth.users haben. Abgesichert durch eine frische Passwort-Anmeldung (≤ 5 Minuten,
--    steht im JWT unter "amr"), damit ein geklautes Token allein nicht reicht.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a
    where a ->> 'method' = 'password'
      and (a ->> 'timestamp')::bigint >= extract(epoch from now())::bigint - 300
  ) then
    raise exception 'reauthentication required' using errcode = '42501';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
