-- Ernährungs-Auswertung pro Tag und Serien/Erfolge (immer nur eigene Daten, RLS greift)

create or replace function public.daily_nutrition(p_from date, p_to date)
returns table (date date, kcal numeric, protein numeric, carbs numeric, fat numeric, entries int,
               goal_kcal int, goal_protein int)
language sql stable security invoker set search_path = '' as $$
  with days as (
    select d::date as date from generate_series(p_from, least(p_to, p_from + 370), interval '1 day') d
  ),
  sums as (
    select e.date, sum(e.kcal) kcal, sum(e.protein) protein, sum(e.carbs) carbs, sum(e.fat) fat, count(*)::int n
    from public.diary_entries e
    where e.user_id = (select auth.uid()) and e.date between p_from and p_to
    group by e.date
  )
  select d.date, coalesce(s.kcal, 0), coalesce(s.protein, 0), coalesce(s.carbs, 0), coalesce(s.fat, 0),
         coalesce(s.n, 0),
         g.kcal, g.protein_g
  from days d
  left join sums s on s.date = d.date
  left join lateral (
    select ng.kcal, ng.protein_g from public.nutrition_goals ng
    where ng.user_id = (select auth.uid()) and ng.valid_from <= d.date
    order by ng.valid_from desc limit 1
  ) g on true
  order by d.date;
$$;

-- Längste und aktuelle Serie aufeinanderfolgender Tage (Lücken-und-Inseln)
create or replace function public.achievement_stats(p_today date)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with me as (select (select auth.uid()) as uid),
  goal as (select coalesce(p.water_goal_ml, 2500) ml from public.profiles p, me where p.id = me.uid),
  water_days as (
    select w.date from public.water_intake w, me, goal where w.user_id = me.uid and w.ml >= goal.ml and w.date <= p_today
  ),
  log_days as (
    select distinct e.date from public.diary_entries e, me where e.user_id = me.uid and e.date <= p_today
  ),
  kcal_days as (
    select x.date from (
      select e.date, sum(e.kcal) kcal from public.diary_entries e, me where e.user_id = me.uid and e.date <= p_today group by e.date
    ) x
    join lateral (
      select ng.kcal from public.nutrition_goals ng, me
      where ng.user_id = me.uid and ng.valid_from <= x.date order by ng.valid_from desc limit 1
    ) g on true
    where g.kcal > 0 and abs(x.kcal - g.kcal) <= g.kcal * 0.1
  ),
  workout_weeks as (
    select distinct date_trunc('week', (w.started_at at time zone 'Europe/Berlin'))::date wk
    from public.workouts w, me where w.user_id = me.uid and w.finished_at is not null
  ),
  islands as (
    select 'water' k, date d, date - (row_number() over (order by date))::int grp from water_days
    union all select 'log', date, date - (row_number() over (order by date))::int from log_days
    union all select 'week', wk, wk - (7 * row_number() over (order by wk))::int from workout_weeks
  ),
  runs as (
    select k, min(d) first_d, max(d) last_d, count(*)::int len from islands group by k, grp
  ),
  cur_week as (select date_trunc('week', p_today)::date wk)
  select jsonb_build_object(
    'water_current', coalesce((select len from runs where k = 'water' and last_d >= p_today - 1), 0),
    'water_today', exists (select 1 from water_days where date = p_today),
    'water_best', coalesce((select max(len) from runs where k = 'water'), 0),
    'log_current', coalesce((select len from runs where k = 'log' and last_d >= p_today - 1), 0),
    'log_today', exists (select 1 from log_days where date = p_today),
    'log_best', coalesce((select max(len) from runs where k = 'log'), 0),
    'week_current', coalesce((select len from runs, cur_week where k = 'week' and last_d >= cur_week.wk - 7), 0),
    'week_best', coalesce((select max(len) from runs where k = 'week'), 0),
    'workouts', (select count(*) from public.workouts w, me where w.user_id = me.uid and w.finished_at is not null),
    'kcal_goal_days', (select count(*) from kcal_days),
    'log_days', (select count(*) from log_days),
    'water_days', (select count(*) from water_days)
  );
$$;

revoke all on function public.daily_nutrition(date, date) from public, anon;
revoke all on function public.achievement_stats(date) from public, anon;
grant execute on function public.daily_nutrition(date, date) to authenticated;
grant execute on function public.achievement_stats(date) to authenticated;
