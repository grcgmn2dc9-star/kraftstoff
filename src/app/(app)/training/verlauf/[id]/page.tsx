import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { toInput } from "@/lib/num";
import { PartyPopper, Trash2, Trophy } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmButton } from "@/components/training/confirm-button";
import { getCurrentUser } from "@/lib/auth/session";
import { getLatestWeightKg } from "@/lib/nutrition/data";
import { kgToUnit } from "@/lib/nutrition/calc";
import { formatDuration, rirToDisplay } from "@/lib/training/constants";
import { estimate1rm, getPreviousBests, getWorkoutFull, summarize } from "@/lib/training/data";
import { deleteWorkout } from "../../actions";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("training");


export default async function WorkoutSummaryPage({ params, searchParams }: PageProps<"/training/verlauf/[id]">) {
  const { id } = await params;
  const { neu } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ profile }, workout, t, ts, format, bodyWeight] = await Promise.all([
    getCurrentUser(),
    getWorkoutFull(id),
    getTranslations("training"),
    getTranslations("training.summary"),
    getFormatter(),
    getLatestWeightKg(),
  ]);
  if (!workout) notFound();
  if (!workout.finished_at) redirect(`/training/session/${id}`);

  const unit = profile?.weight_unit ?? "kg";
  const locale = await getLocale();
  const num = (n: number, d = 1) => toInput(n, locale, d);
  const scale = profile?.effort_scale ?? "rir";
  const stats = summarize(workout, bodyWeight);
  const duration = (new Date(workout.finished_at).getTime() - new Date(workout.started_at).getTime()) / 1000;
  const w = (kg: number) => `${num(kgToUnit(kg, unit), 2)} ${unit}`;

  // Neue Bestwerte gegenüber allen früheren Trainings
  const bests = await getPreviousBests([...new Set(workout.exercises.map((e) => e.exercise_id))], workout.started_at);
  const records: Array<{ name: string; text: string }> = [];
  for (const ex of workout.exercises) {
    const prev = bests.get(ex.exercise_id);
    if (!prev) continue; // erstes Mal → kein Vergleich
    const sets = ex.sets.filter((s) => s.completed && s.set_type !== "warmup" && s.weight_kg != null);
    const maxW = Math.max(0, ...sets.map((s) => s.weight_kg!));
    const maxE = Math.max(0, ...sets.map((s) => (s.reps ? estimate1rm(s.weight_kg!, s.reps) : 0)));
    if (maxW > prev.maxWeight && maxW > 0) records.push({ name: ex.exercise.name, text: ts("recordWeight", { value: w(maxW) }) });
    else if (maxE > prev.e1rm && prev.e1rm > 0) records.push({ name: ex.exercise.name, text: ts("recordE1rm", { value: w(maxE) }) });
  }

  return (
    <div className="flex flex-col gap-4">
      <BackLink href="/training" />
      {neu && (
        <p className="flex items-center gap-2 rounded-xl bg-primary-soft px-4 py-3 font-semibold">
          <PartyPopper size={20} className="text-primary" aria-hidden /> {ts("doneTitle")}
        </p>
      )}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{workout.name}</h1>
        <p className="text-sm text-muted">
          {format.dateTime(new Date(workout.started_at), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>

      <Card className="tabular grid grid-cols-3 gap-2 p-4 text-center">
        <div><p className="text-xl font-bold">{formatDuration(duration)}</p><p className="text-xs text-muted">{ts("duration")}</p></div>
        <div><p className="text-xl font-bold">{stats.sets}</p><p className="text-xs text-muted">{ts("sets")}</p></div>
        <div>
          <p className="text-xl font-bold">{format.number(Math.round(kgToUnit(stats.volume_kg, unit)))}</p>
          <p className="text-xs text-muted">{ts("volume")} ({unit})</p>
        </div>
      </Card>

      {records.length > 0 && (
        <Card className="flex flex-col gap-2 border-primary">
          <p className="flex items-center gap-2 font-semibold"><Trophy size={18} className="text-primary" aria-hidden /> {ts("records")}</p>
          <ul className="flex flex-col gap-1 text-sm">
            {records.map((r) => (
              <li key={r.name}><span className="font-medium">{r.name}</span> · <span className="text-muted">{r.text}</span></li>
            ))}
          </ul>
        </Card>
      )}

      {workout.exercises.map((ex) => {
        const cardio = ex.exercise.type === "cardio";
        let n = 0;
        return (
          <Card key={ex.id} className="flex flex-col gap-2 p-4">
            <p className="font-semibold">{ex.exercise.name}</p>
            <ol className="tabular flex flex-col gap-1 text-sm">
              {ex.sets.map((s) => {
                const label = s.set_type === "warmup" ? t("setTypesShort.warmup") : s.set_type === "drop" ? t("setTypesShort.drop") : String(++n);
                const effort = rirToDisplay(s.rir, scale);
                return (
                  <li key={s.id} className="flex gap-3">
                    <span className="w-6 text-center font-semibold text-muted">{label}</span>
                    <span className="flex-1">
                      {cardio
                        ? [s.duration_s ? `${num(s.duration_s / 60)} min` : null, s.distance_m ? `${num(s.distance_m / 1000, 2)} km` : null].filter(Boolean).join(" · ")
                        : `${s.weight_kg != null ? w(s.weight_kg) : "–"} × ${s.reps ?? "–"}`}
                      {s.set_type === "failure" && <span className="text-danger"> · {t("setTypes.failure")}</span>}
                    </span>
                    {effort != null && <span className="text-muted">{scale.toUpperCase()} {num(effort)}</span>}
                  </li>
                );
              })}
            </ol>
            {ex.notes && <p className="text-sm italic text-muted">{ex.notes}</p>}
          </Card>
        );
      })}

      {workout.notes && (
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{ts("notes")}</p>
          <p className="whitespace-pre-line text-sm">{workout.notes}</p>
        </Card>
      )}

      <Link href="/training" className={buttonClasses("primary")}>{ts("toTraining")}</Link>
      <ConfirmButton variant="ghost" className="text-danger" title={ts("delete")} text={ts("deleteConfirm")}
        confirmLabel={ts("delete")} action={deleteWorkout.bind(null, id)}>
        <Trash2 size={16} aria-hidden /> {ts("delete")}
      </ConfirmButton>
    </div>
  );
}
