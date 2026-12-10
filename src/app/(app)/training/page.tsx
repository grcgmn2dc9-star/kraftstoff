import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronRight, Dumbbell, ListChecks, Play, Plus, Timer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { Section } from "@/components/training/section";
import { getLatestWeightKg } from "@/lib/nutrition/data";
import { getHistory, getNextSuggestion, getPlans, getRunningWorkout } from "@/lib/training/data";
import { getCurrentUser } from "@/lib/auth/session";
import { kgToUnit } from "@/lib/nutrition/calc";
import { startWorkout } from "./actions";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("training");

export default async function TrainingPage() {
  const [{ profile }, t, format, running, suggestion, plans, bodyWeight] = await Promise.all([
    getCurrentUser(),
    getTranslations("training"),
    getFormatter(),
    getRunningWorkout(),
    getNextSuggestion(),
    getPlans(),
    getLatestWeightKg(),
  ]);
  const history = await getHistory(10, bodyWeight);
  const unit = profile?.weight_unit ?? "kg";
  const activePlan = plans.find((p) => p.is_active);
  const otherDays = suggestion?.plan.days.filter((d) => d.id !== suggestion.day.id) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} />

      {running && (
        <Link href={`/training/session/${running.id}`} className="block">
          <Card className="flex items-center gap-4 border-primary bg-primary-soft">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
              <Timer size={22} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t("running")}</span>
              <span className="block truncate text-sm text-muted">
                {t("runningSince", {
                  name: running.name,
                  time: format.dateTime(new Date(running.started_at), { hour: "2-digit", minute: "2-digit" }),
                })}
              </span>
            </span>
            <span className="text-sm font-semibold text-primary">{t("resume")}</span>
          </Card>
        </Link>
      )}

      <Section title={t("next")}>
        <Card className="flex flex-col gap-4">
          {suggestion ? (
            <>
              <div>
                <p className="text-xs font-semibold text-primary">
                  {suggestion.reason === "today"
                    ? t("reasonToday")
                    : suggestion.reason === "next"
                      ? t("reasonNext", { weekday: t(`weekdays.${suggestion.day.weekday}`) })
                      : t("reasonRotation")}
                </p>
                <p className="text-xl font-bold">{suggestion.day.name}</p>
                <p className="text-sm text-muted">
                  {suggestion.plan.name} · {t("exerciseCount", { count: suggestion.day.exercises.length })}
                </p>
              </div>
              {suggestion.day.exercises.length > 0 && (
                <p className="line-clamp-2 text-sm text-muted">
                  {suggestion.day.exercises.map((e) => e.exercise.name).join(" · ")}
                </p>
              )}
              {!running && (
                <form action={startWorkout}>
                  <input type="hidden" name="planDayId" value={suggestion.day.id} />
                  <button type="submit" className={buttonClasses("primary", "w-full")}>
                    <Play size={18} aria-hidden /> {t("start")}
                  </button>
                </form>
              )}
              {!running && otherDays.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer list-none text-sm font-medium text-primary">
                    {t("otherDay")} <span className="inline-block transition group-open:rotate-90">›</span>
                  </summary>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {otherDays.map((d) => (
                      <form key={d.id} action={startWorkout}>
                        <input type="hidden" name="planDayId" value={d.id} />
                        <button type="submit" className={buttonClasses("secondary", "h-11 w-full truncate px-3 text-sm")}>
                          {d.name}
                        </button>
                      </form>
                    ))}
                  </div>
                </details>
              )}
            </>
          ) : (
            <div>
              <p className="font-semibold">{activePlan ? activePlan.name : t("noActivePlan")}</p>
              <p className="text-sm text-muted">{activePlan ? t("emptyPlanHint") : t("noActivePlanHint")}</p>
            </div>
          )}
          {!running && (
            <form action={startWorkout}>
              <button type="submit" className={buttonClasses(suggestion ? "ghost" : "secondary", "w-full")}>
                <Plus size={18} aria-hidden /> {t("freeWorkout")}
              </button>
            </form>
          )}
        </Card>
      </Section>

      <Section
        title={t("plans")}
        action={
          <Link href="/training/plaene/neu" className="flex items-center gap-1 text-sm font-semibold text-primary">
            <Plus size={16} aria-hidden /> {t("newPlan")}
          </Link>
        }
      >
        <Card className="py-1">
          {plans.length === 0 ? (
            <p className="py-4 text-sm text-muted">{t("noPlans")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {plans.map((p) => (
                <li key={p.id}>
                  <Link href={`/training/plaene/${p.id}`} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="truncate">{p.name}</span>
                        {p.is_active && (
                          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                            {t("active")}
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-muted">
                        {t(`modes.${p.schedule_mode}`)} · {t("dayCount", { count: p.day_count })}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>

      <Link href="/training/uebungen" className="block">
        <Card className="flex items-center gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ListChecks size={20} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t("exercises")}</span>
            <span className="block text-xs text-muted">{t("exercisesHint")}</span>
          </span>
          <ChevronRight size={18} className="text-muted" aria-hidden />
        </Card>
      </Link>

      <Section title={t("history")}>
        <Card className="py-1">
          {history.length === 0 ? (
            <p className="py-4 text-sm text-muted">{t("noHistory")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {history.map((w) => (
                <li key={w.id}>
                  <Link href={`/training/verlauf/${w.id}`} className="flex items-center gap-3 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
                      <Dumbbell size={18} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{w.name}</span>
                      <span className="tabular block text-xs text-muted">
                        {format.dateTime(new Date(w.started_at), { weekday: "short", day: "numeric", month: "short" })}
                        {" · "}
                        {t("setsShort", { count: w.sets })}
                        {w.volume_kg > 0 &&
                          ` · ${t("volume", { value: format.number(Math.round(kgToUnit(w.volume_kg, unit))), unit })}`}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Section>
    </div>
  );
}
