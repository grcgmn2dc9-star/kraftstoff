import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { LineChart } from "@/components/charts/line-chart";
import { cn } from "@/lib/cn";
import { getCurrentUser } from "@/lib/auth/session";
import { kgToUnit } from "@/lib/nutrition/calc";
import { getExercise } from "@/lib/training/data";
import { getExerciseProgress, type ProgressPoint } from "@/lib/stats";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("progress");

const METRICS = ["e1rm", "weight", "reps", "volume"] as const;
type Metric = (typeof METRICS)[number];

export default async function ExerciseProgressPage({ params, searchParams }: PageProps<"/statistik/uebung/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await searchParams;
  const [{ profile }, t, tt, format, exercise, progress] = await Promise.all([
    getCurrentUser(),
    getTranslations("stats"),
    getTranslations("training"),
    getFormatter(),
    getExercise(id),
    getExerciseProgress(id),
  ]);
  if (!exercise) notFound();
  const unit = profile?.weight_unit ?? "kg";
  const u = (kg: number) => Math.round(kgToUnit(kg, unit) * 100) / 100;

  const pick: Record<Metric, (p: ProgressPoint) => number | null> = {
    e1rm: (p) => (p.best_e1rm == null ? null : Math.round(kgToUnit(p.best_e1rm, unit) * 10) / 10),
    weight: (p) => (p.max_weight == null ? null : u(p.max_weight)),
    reps: (p) => p.max_reps,
    volume: (p) => (p.volume > 0 ? Math.round(kgToUnit(p.volume, unit)) : null),
  };
  const available = METRICS.filter((m) => progress.some((p) => pick[m](p) != null && pick[m](p)! > 0));
  const metric: Metric = (METRICS as readonly string[]).includes(String(sp.wert)) && available.includes(sp.wert as Metric)
    ? (sp.wert as Metric)
    : available[0] ?? "reps";
  const series = progress
    .map((p) => ({ date: p.day, value: pick[metric](p) }))
    .filter((p): p is { date: string; value: number } => p.value != null);
  const metricUnit = metric === "reps" ? t("repsUnit") : unit;
  const best = (m: Metric) => Math.max(0, ...progress.map((p) => pick[m](p) ?? 0));
  const day = (d: string) => format.dateTime(new Date(`${d}T12:00:00`), { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="flex flex-col gap-4">
      <BackLink href="/statistik" />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{exercise.name}</h1>
        <p className="text-sm text-muted">
          {tt(`muscles.${exercise.muscle_primary}`)} · {tt(`equipment.${exercise.equipment}`)} · {t("trainedTimes", { count: progress.length })}
        </p>
      </div>

      {progress.length === 0 ? (
        <Card><p className="text-sm text-muted">{t("noProgress")}</p></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {available.filter((m) => m !== "volume").slice(0, 2).map((m) => (
              <Card key={m} className="p-4">
                <p className="text-xs text-muted">{t(`best.${m}`)}</p>
                <p className="text-2xl font-bold">
                  {format.number(best(m))}
                  <span className="ml-1 text-sm font-semibold text-muted">{m === "reps" ? t("repsUnit") : unit}</span>
                </p>
              </Card>
            ))}
          </div>

          <Card className="flex flex-col gap-4">
            {available.length > 1 && (
              <nav className="flex gap-1 rounded-xl bg-surface-2 p-1" aria-label={t("metric")}>
                {available.map((m) => (
                  <Link key={m} href={`/statistik/uebung/${id}?wert=${m}`} scroll={false} aria-current={metric === m ? "page" : undefined}
                    className={cn("flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-medium",
                      metric === m ? "bg-surface text-text shadow-card" : "text-muted")}>
                    {t(`metricTabs.${m}`)}
                  </Link>
                ))}
              </nav>
            )}
            <p className="text-sm font-semibold">{t(`chartTitle.${metric}`)}</p>
            {series.length > 0 ? (
              <LineChart data={series} unit={metricUnit} decimals={metric === "volume" ? 0 : 2}
                label={t(`metrics.${metric}`)} tableLabel={t("showTable")} dateLabel={t("date")} />
            ) : (
              <p className="text-sm text-muted">{t("noProgress")}</p>
            )}
            {metric === "e1rm" && <p className="text-xs text-muted">{t("e1rmHint")}</p>}
          </Card>

          <section className="flex flex-col gap-2">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("sessions")}</h2>
            <Card className="py-1">
              <ul className="divide-y divide-border">
                {[...progress].reverse().slice(0, 20).map((p) => (
                  <li key={p.workout_id}>
                    <Link href={`/training/verlauf/${p.workout_id}`} className="flex items-center gap-3 py-3 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{day(p.day)}</span>
                        <span className="tabular block text-xs text-muted">
                          {[
                            tt("setsShort", { count: p.sets }),
                            p.max_weight != null ? `${t("metrics.weight")} ${format.number(u(p.max_weight))} ${unit}` : null,
                            p.max_reps != null ? `${t("metrics.reps")} ${p.max_reps}` : null,
                          ].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
