-- Gescannte Open-Food-Facts-Produkte werden pro Nutzer gespeichert statt in
-- einem globalen Cache. So braucht es keine SECURITY-DEFINER-Funktion, über die
-- Nutzer fremde/globale Daten schreiben könnten.

drop function public.cache_off_food(text, text, text, numeric, numeric, numeric, numeric,
  numeric, numeric, numeric, numeric, text, text);

drop policy "Eigene Lebensmittel anlegen" on public.foods;
drop policy "Eigene Lebensmittel ändern" on public.foods;

create policy "Eigene Lebensmittel anlegen" on public.foods
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Eigene Lebensmittel ändern" on public.foods
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create index foods_based_on_idx on public.foods (based_on);
