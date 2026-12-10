import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Dumbbell, Utensils } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";
import { getDiary, getGoalsFor } from "@/lib/nutrition/data";
import { sumMacros, todayISO } from "@/lib/nutrition/calc";
import { getNextSuggestion, getRunningWorkout } from "@/lib/training/data";

export default async function HomePage() {
  const today = todayISO();
  const [{ profile }, t, tt, entries, goals, running, next] = await Promise.all([
    getCurrentUser(),
    getTranslations("home"),
    getTranslations("training"),
    getDiary(today),
    getGoalsFor(today),
    getRunningWorkout(),
    getNextSuggestion(),
  ]);
  const eaten = Math.round(sumMacros(entries).kcal);
  const pct = goals ? Math.min((eaten / goals.kcal) * 100, 100) : 0;
  const name = profile?.display_name;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">
        {name ? t("greeting", { name }) : t("greetingAnon")}
      </h1>

      <Link href="/ernaehrung" className="block">
        <Card className="flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Utensils size={22} aria-hidden />
            </span>
            <div>
              <p className="font-semibold">{t("nutritionToday")}</p>
              <p className="tabular text-sm text-muted">
                {goals ? t("kcalToday", { eaten, goal: goals.kcal }) : t("kcalTodayNoGoal", { eaten })}
              </p>
            </div>
          </div>
          {goals ? (
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          ) : (
            <p className="text-sm font-semibold text-primary">{t("setGoals")} →</p>
          )}
        </Card>
      </Link>

      <Link href={running ? `/training/session/${running.id}` : "/training"} className="block">
        <Card className={running ? "flex items-center gap-4 border-primary bg-primary-soft" : "flex items-center gap-4"}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Dumbbell size={22} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{running ? t("runningWorkout") : t("nextWorkout")}</p>
            <p className="truncate text-sm text-muted">
              {running
                ? running.name
                : next
                  ? `${next.day.name} · ${
                      next.reason === "today"
                        ? tt("reasonToday")
                        : next.reason === "next"
                          ? tt("reasonNext", { weekday: tt(`weekdays.${next.day.weekday}`) })
                          : tt("reasonRotation")
                    }`
                  : t("noPlan")}
            </p>
          </div>
        </Card>
      </Link>
    </div>
  );
}
