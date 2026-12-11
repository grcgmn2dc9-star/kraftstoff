import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, Scale, Trophy } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/training/section";
import { cn } from "@/lib/cn";
import { getCurrentUser } from "@/lib/auth/session";
import { kgToUnit, todayISO } from "@/lib/nutrition/calc";
import { getWeights, sinceFor } from "@/lib/body";
import { getAchievementStats, getDailyNutrition, getMuscleSetsByWeek, getPersonalRecords, lastWeekStarts } from "@/lib/stats";
import { addDays } from "@/lib/nutrition/calc";
import { NutritionChart } from "@/components/charts/nutrition-chart";
import { AchievementList, StreakTiles } from "@/components/stats/achievements";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("stats");

const WEEKS = 8;
type DateOpts = { day?: "numeric"; month?: "short" | "long" | "numeric"; year?: "numeric" };

export default async function StatsPage({ searchParams }: PageProps<"/statistik">) {
  const params = await searchParams;
  const today = todayISO();
  const weeks = lastWeekStarts(today, WEEKS);
  const range = params.tage === "30" ? 30 : 7;
  const week = typeof params.woche === "string" && weeks.includes(params.woche) ? params.woche : weeks[weeks.length - 1];
  const [{ profile }, t, tt, format, records, muscleWeeks, weights, nutrition, achievementStats] = await Promise.all([
    getCurrentUser(),
    getTranslations("stats"),
    getTranslations("training"),
    getFormatter(),
    getPersonalRecords(),
    getMuscleSetsByWeek(WEEKS),
    getWeights(sinceFor("30", today)),
    getDailyNutrition(addDays(today, -(range - 1)), today),
    getAchievementStats(today),
  ]);

  // Ernährung: Durchschnitte nur über Tage mit Einträgen
  const logged = nutrition.filter((d) => d.entries > 0);
  const avg = (f: (d: (typeof logged)[number]) => number) =>
    logged.length ? logged.reduce((s, d) => s + f(d), 0) / logged.length : null;
  const avgKcal = avg((d) => d.kcal);
  const avgProtein = avg((d) => d.protein);
  const withGoal = logged.filter((d) => d.goal_kcal);
  const inGoal = withGoal.filter((d) => Math.abs(d.kcal - d.goal_kcal!) <= d.goal_kcal! * 0.1).length;
  const proteinGoal = [...nutrition].reverse().find((d) => d.goal_protein)?.goal_protein ?? null;
  const kcalGoal = [...nutrition].reverse().find((d) => d.goal_kcal)?.goal_kcal ?? null;
  const unit = profile?.weight_unit ?? "kg";
  const w = (kg: number) => `${format.number(kgToUnit(kg, unit), { maximumFractionDigits: 2 })} ${unit}`;
  const day = (d: string, opts: DateOpts = { day: "numeric", month: "short" }) =>
    format.dateTime(new Date(`${d}T12:00:00`), opts);

  // Wochensummen + Muskeln der gewählten Woche
  const totals = weeks.map((ws) => ({
    week: ws,
    sets: muscleWeeks.filter((m) => m.week_start === ws).reduce((s, m) => s + m.sets, 0),
  }));
  const maxTotal = Math.max(1, ...totals.map((x) => x.sets));
  const muscles = muscleWeeks.filter((m) => m.week_start === week).sort((a, b) => b.sets - a.sets);
  const maxMuscle = Math.max(1, ...muscles.map((m) => m.sets));
  const idx = weeks.indexOf(week);
  const sets = (v: number) => format.number(v, { maximumFractionDigits: 1 });

  const latestWeight = weights.at(-1);
  const recentCutoff = new Date(`${today}T12:00:00Z`);
  recentCutoff.setUTCDate(recentCutoff.getUTCDate() - 7);
  const isNew = (d: string | null) => !!d && d >= recentCutoff.toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} />

      <Link href="/koerper" className="block">
        <Card className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Scale size={22} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t("body")}</span>
            <span className="block text-sm text-muted">
              {latestWeight ? t("bodyLatest", { weight: w(latestWeight.weight_kg), date: day(latestWeight.date) }) : t("bodyEmpty")}
            </span>
          </span>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Card>
      </Link>

      <Section title={t("nutrition.title")}>
        <Card className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted">{t("nutrition.chartTitle")}</p>
            <div className="flex rounded-lg bg-surface-2 p-0.5 text-xs font-semibold" role="group" aria-label={t("nutrition.range")}>
              {[7, 30].map((r) => (
                <Link key={r} href={`/statistik?tage=${r}${params.woche ? `&woche=${week}` : ""}`} scroll={false}
                  aria-current={range === r ? "true" : undefined}
                  className={cn("rounded-md px-2.5 py-1", range === r ? "bg-surface shadow-sm" : "text-muted")}>
                  {t("nutrition.days", { count: r })}
                </Link>
              ))}
            </div>
          </div>
          {logged.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">{t("nutrition.empty")}</p>
          ) : (
            <NutritionChart days={nutrition.map((d) => ({
              date: d.date, kcal: d.kcal, protein: d.protein, entries: d.entries, goal: d.goal_kcal, goalProtein: d.goal_protein,
            }))} />
          )}
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">{t("nutrition.avgKcal")}</dt>
              <dd className="tabular text-lg font-bold">{avgKcal != null ? format.number(Math.round(avgKcal)) : "–"}
                {kcalGoal != null && <span className="text-xs font-normal text-muted"> / {format.number(kcalGoal)}</span>}</dd>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">{t("nutrition.avgProtein")}</dt>
              <dd className="tabular text-lg font-bold">{avgProtein != null ? `${format.number(Math.round(avgProtein))} g` : "–"}
                {proteinGoal != null && <span className="text-xs font-normal text-muted"> / {format.number(proteinGoal)} g</span>}</dd>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">{t("nutrition.inGoal")}</dt>
              <dd className="tabular text-lg font-bold">{withGoal.length ? t("nutrition.ofDays", { n: inGoal, total: withGoal.length }) : "–"}</dd>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <dt className="text-xs text-muted">{t("nutrition.logged")}</dt>
              <dd className="tabular text-lg font-bold">{t("nutrition.ofDays", { n: logged.length, total: range })}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted">{t("nutrition.hint")}</p>
        </Card>
      </Section>

      <Section title={t("streaksTitle")}>
        <div id="erfolge" className="flex scroll-mt-4 flex-col gap-3">
          <StreakTiles stats={achievementStats} />
          <AchievementList stats={achievementStats} />
        </div>
      </Section>

      <Section title={t("volumeTitle")}>
        <Card className="flex flex-col gap-5">
          {/* Wochenwahl als Säulen: Arbeitssätze pro Woche */}
          <div>
            <p className="mb-2 text-sm text-muted">{t("setsPerWeek")}</p>
            <div className="flex h-28 items-end gap-1.5" role="list">
              {totals.map((x) => {
                const selected = x.week === week;
                const label = t("weekAria", { date: day(x.week), sets: sets(x.sets) });
                return (
                  <Link key={x.week} href={`/statistik?woche=${x.week}&tage=${range}`} scroll={false} role="listitem"
                    aria-label={label} title={label} aria-current={selected ? "true" : undefined}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                    {selected && <span className="tabular text-xs font-semibold">{sets(x.sets)}</span>}
                    <span
                      className={cn("w-full max-w-6 rounded-t-[4px] transition group-hover:opacity-100",
                        selected ? "bg-primary" : "bg-primary opacity-35")}
                      style={{ height: `${Math.max((x.sets / maxTotal) * 80, x.sets > 0 ? 4 : 2)}%` }}
                    />
                  </Link>
                );
              })}
            </div>
            <div className="mt-1 flex gap-1.5 border-t border-border pt-1">
              {totals.map((x, i) => (
                <span key={x.week} className={cn("flex-1 text-center text-[10px] text-muted", x.week === week && "font-semibold text-text")}>
                  {i % 2 === totals.length % 2 || x.week === week ? day(x.week, { day: "numeric", month: "numeric" }) : ""}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <Link href={idx > 0 ? `/statistik?woche=${weeks[idx - 1]}&tage=${range}` : "#"} scroll={false} aria-label={t("prevWeek")}
              aria-disabled={idx === 0}
              className={cn("flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2", idx === 0 && "pointer-events-none opacity-30")}>
              <ChevronLeft size={18} />
            </Link>
            <p className="text-center text-sm font-semibold">
              {idx === weeks.length - 1 ? t("thisWeek") : t("weekOf", { date: day(week, { day: "numeric", month: "long" }) })}
            </p>
            <Link href={idx < weeks.length - 1 ? `/statistik?woche=${weeks[idx + 1]}&tage=${range}` : "#"} scroll={false} aria-label={t("nextWeek")}
              aria-disabled={idx === weeks.length - 1}
              className={cn("flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2", idx === weeks.length - 1 && "pointer-events-none opacity-30")}>
              <ChevronRight size={18} />
            </Link>
          </div>

          {muscles.length === 0 ? (
            <p className="py-2 text-center text-sm text-muted">{t("noVolume")}</p>
          ) : (
            <ul className="flex flex-col gap-2.5" aria-label={t("volumeTitle")}>
              {muscles.map((m) => (
                <li key={m.muscle} className="grid grid-cols-[6.5rem_1fr] items-center gap-3"
                  title={`${tt(`muscles.${m.muscle}`)}: ${sets(m.sets)} ${t("setsUnit")}`}>
                  <span className="truncate text-sm">{tt(`muscles.${m.muscle}`)}</span>
                  <span className="flex items-center gap-2">
                    <span className="h-3 rounded-r-[4px] bg-primary" style={{ width: `${(m.sets / maxMuscle) * 85}%` }} />
                    <span className="tabular shrink-0 text-xs font-semibold">{sets(m.sets)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">{t("volumeHint")}</p>
        </Card>
      </Section>

      <Section title={t("records")}>
        <Card className="py-1">
          {records.length === 0 ? (
            <p className="py-4 text-sm text-muted">{t("noRecords")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {records.map((r) => {
                const cardio = r.type === "cardio";
                const bw = r.equipment === "bodyweight" && !r.max_weight;
                const main = cardio
                  ? null
                  : bw
                    ? r.max_reps != null ? { text: t("maxReps", { reps: r.max_reps }), day: r.max_reps_day } : null
                    : r.best_e1rm != null
                      ? { text: t("e1rmValue", { value: `${format.number(kgToUnit(r.best_e1rm, unit), { maximumFractionDigits: 1 })} ${unit}` }), day: r.best_e1rm_day }
                      : r.max_weight != null ? { text: w(r.max_weight), day: r.max_weight_day } : null;
                const fresh = isNew(main?.day ?? null) && r.workouts > 1;
                return (
                  <li key={r.exercise_id}>
                    <Link href={`/statistik/uebung/${r.exercise_id}`} className="flex items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium">{r.name}</span>
                          {fresh && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold">
                              <Trophy size={12} className="text-primary" aria-hidden /> {t("newRecord")}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {main ? `${main.text} · ${day(main.day!)}` : t("trainedTimes", { count: r.workouts })}
                          {!cardio && r.max_weight != null && !bw && ` · ${t("maxWeightShort", { value: w(r.max_weight) })}`}
                        </span>
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </Section>
    </div>
  );
}
