import Link from "next/link";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ChevronRight, Dumbbell, Flame, Quote, Scale, Utensils } from "lucide-react";
import { Card } from "@/components/ui/card";
import { WaterCard } from "@/components/nutrition/water-card";
import { getCurrentUser } from "@/lib/auth/session";
import { getDiary, getGoalsFor } from "@/lib/nutrition/data";
import { kgToUnit, sumMacros, todayISO } from "@/lib/nutrition/calc";
import { getNextSuggestion, getRunningWorkout, getWorkoutsThisWeek } from "@/lib/training/data";
import { getWeights, sinceFor } from "@/lib/body";
import { getWaterMl } from "@/lib/water";
import { quoteOfTheDay } from "@/lib/quotes";
import { cn } from "@/lib/cn";
import { getAchievementStats } from "@/lib/stats";

function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const over = max > 0 && value > max * 1.05;
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-surface-2", className)}>
      <div className={cn("h-full rounded-full", over ? "bg-danger" : "bg-primary")} style={{ width: `${pct}%` }} />
    </div>
  );
}

function IconBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
      {children}
    </span>
  );
}

export default async function HomePage() {
  const today = todayISO();
  const [{ profile }, t, tt, tn, format, locale, entries, goals, running, next, weekCount, weights, water, streaks, ta] =
    await Promise.all([
      getCurrentUser(),
      getTranslations("home"),
      getTranslations("training"),
      getTranslations("nutrition"),
      getFormatter(),
      getLocale(),
      getDiary(today),
      getGoalsFor(today),
      getRunningWorkout(),
      getNextSuggestion(),
      getWorkoutsThisWeek(today),
      getWeights(sinceFor("30", today)),
      getWaterMl(today),
      getAchievementStats(today),
      getTranslations("achievements"),
    ]);
  const streakParts = [
    streaks.water_current > 0 && ta("homeWater", { count: streaks.water_current }),
    streaks.log_current > 0 && ta("homeLog", { count: streaks.log_current }),
    streaks.week_current > 0 && ta("homeWeeks", { count: streaks.week_current }),
  ].filter(Boolean) as string[];
  // Serie läuft, ist heute aber noch nicht verlängert
  const keepGoing = (streaks.water_current > 0 && !streaks.water_today) || (streaks.log_current > 0 && !streaks.log_today);
  const totals = sumMacros(entries);
  const eaten = Math.round(totals.kcal);
  const name = profile?.display_name;
  const unit = profile?.weight_unit ?? "kg";
  const n = (v: number, digits = 0) => format.number(v, { maximumFractionDigits: digits });

  // Gewicht: aktuell und Veränderung gegenüber dem letzten Eintrag, der ≥ 7 Tage älter ist
  const latest = weights.at(-1);
  const weekAgo = (() => {
    if (!latest) return undefined;
    const d = new Date(`${latest.date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 7);
    const limit = d.toISOString().slice(0, 10);
    return weights.filter((w) => w.date <= limit).at(-1);
  })();
  const diff = latest && weekAgo ? kgToUnit(latest.weight_kg, unit) - kgToUnit(weekAgo.weight_kg, unit) : null;

  const nextText = running
    ? running.name
    : next
      ? `${next.day.name} · ${
          next.reason === "today"
            ? tt("reasonToday")
            : next.reason === "next"
              ? tt("reasonNext", { weekday: tt(`weekdays.${next.day.weekday}`) })
              : tt("reasonRotation")
        }`
      : t("noPlan");

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-muted">
          {format.dateTime(new Date(`${today}T12:00:00Z`), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
        </p>
        <h1 className="text-2xl font-bold tracking-tight">
          {name ? t("greeting", { name }) : t("greetingAnon")}
        </h1>
      </div>

      {/* Spruch des Tages */}
      <figure className="flex gap-3 rounded-2xl bg-primary-soft p-4">
        <Quote size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        <div>
          <figcaption className="text-xs font-semibold uppercase tracking-wider text-muted">{t("quoteTitle")}</figcaption>
          <blockquote className="mt-1 font-medium leading-snug">{quoteOfTheDay(today, locale)}</blockquote>
        </div>
      </figure>

      {/* Ernährung */}
      <Link href="/ernaehrung" className="block">
        <Card className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <IconBadge><Utensils size={22} aria-hidden /></IconBadge>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{t("nutritionToday")}</p>
              <p className="tabular text-sm text-muted">
                {goals ? t("kcalToday", { eaten: n(eaten), goal: n(goals.kcal) }) : t("kcalTodayNoGoal", { eaten: n(eaten) })}
              </p>
            </div>
            {goals && (
              <div className="text-right">
                <p className="tabular text-xl font-bold leading-none">{n(Math.abs(goals.kcal - eaten))}</p>
                <p className="mt-1 text-xs text-muted">{goals.kcal - eaten >= 0 ? tn("remaining") : tn("over")}</p>
              </div>
            )}
          </div>
          {goals ? (
            <>
              <Bar value={eaten} max={goals.kcal} />
              <dl className="grid grid-cols-3 gap-3">
                {([
                  ["protein", totals.protein, goals.protein_g],
                  ["carbs", totals.carbs, goals.carbs_g],
                  ["fat", totals.fat, goals.fat_g],
                ] as const).map(([k, v, max]) => (
                  <div key={k} className="flex flex-col gap-1">
                    <dt className="text-xs font-medium">{tn(k)}</dt>
                    <dd className="tabular text-xs text-muted">{n(Math.round(v))} / {n(max)} g</dd>
                    <Bar value={v} max={max} />
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="text-sm font-semibold text-primary">{t("setGoals")} →</p>
          )}
        </Card>
      </Link>

      {/* Wasser */}
      <WaterCard date={today} ml={water} goal={profile?.water_goal_ml ?? 2500} />

      <Link href="/statistik#erfolge" className="block">
        <Card className="flex items-center gap-4">
          <IconBadge><Flame size={22} aria-hidden /></IconBadge>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{ta("homeTitle")}</span>
            <span className="block text-sm text-muted">
              {streakParts.length ? streakParts.join(" · ") : ta("homeEmpty")}
            </span>
            {keepGoing && <span className="block text-xs font-semibold text-primary">{ta("homeKeep")}</span>}
          </span>
          <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
        </Card>
      </Link>

      {/* Training */}
      <Link href={running ? `/training/session/${running.id}` : "/training"} className="block">
        <Card className={cn("flex items-center gap-4", running && "border-primary bg-primary-soft")}>
          <IconBadge><Dumbbell size={22} aria-hidden /></IconBadge>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{running ? t("runningWorkout") : t("nextWorkout")}</p>
            <p className="truncate text-sm text-muted">{nextText}</p>
            <p className="mt-1 text-xs text-muted">{t("workoutsThisWeek", { count: weekCount })}</p>
          </div>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Card>
      </Link>

      {/* Körper */}
      <Link href="/koerper" className="block">
        <Card className="flex items-center gap-4">
          <IconBadge><Scale size={22} aria-hidden /></IconBadge>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("body")}</p>
            {latest ? (
              <p className="tabular text-sm text-muted">
                {t("weightNow", { weight: n(kgToUnit(latest.weight_kg, unit), 1), unit })}
                {diff != null && (
                  <> · {Math.abs(diff) < 0.05
                    ? t("weightSame")
                    : t("weightDiff", { diff: `${diff > 0 ? "+" : "−"}${n(Math.abs(diff), 1)}`, unit })}</>
                )}
              </p>
            ) : (
              <p className="text-sm text-muted">{t("weightEmpty")}</p>
            )}
          </div>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Card>
      </Link>
    </div>
  );
}
