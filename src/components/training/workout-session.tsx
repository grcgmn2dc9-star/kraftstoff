"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toInput } from "@/lib/num";
import { Check, MessageSquare, Plus, Trash2, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { kgToUnit, parseDecimal, unitToKg } from "@/lib/nutrition/calc";
import {
  SET_TYPES,
  displayToRir,
  formatDuration,
  progressionSuggestion,
  rirToDisplay,
  type EffortScale,
  type SetType,
} from "@/lib/training/constants";
import type { LastSet, Workout, WorkoutExercise, WorkoutSet } from "@/lib/training/data";
import {
  addSet,
  deleteSet,
  discardWorkout,
  finishWorkout,
  removeWorkoutExercise,
  updateSet,
  updateWorkoutExerciseNotes,
  updateWorkoutNotes,
} from "@/app/(app)/training/actions";
import { ConfirmButton } from "./confirm-button";
import { PlateCalculator } from "./plate-calculator";
import { RestTimer, startRest, unlockAudio, useWakeLock, writeRest } from "./rest-timer";

type Unit = "kg" | "lbs";

/* ------------------------------------------------------------------ */
/* Formatierung                                                        */
/* ------------------------------------------------------------------ */

const fmt = (n: number | null | undefined, digits: number, L: string) => toInput(n, L, digits);

const weightText = (kg: number | null, unit: Unit, L: string) => (kg == null ? "" : fmt(kgToUnit(kg, unit), 2, L));
const effortText = (rir: number | null, scale: EffortScale, L: string) => fmt(rirToDisplay(rir, scale), 1, L);

function lastText(s: LastSet | undefined, cardio: boolean, unit: Unit, L: string, repsLabel: string) {
  if (!s) return "–";
  if (cardio) {
    const parts = [];
    if (s.duration_s) parts.push(`${fmt(s.duration_s / 60, 1, L)} min`);
    if (s.distance_m) parts.push(`${fmt(s.distance_m / 1000, 2, L)} km`);
    return parts.join(" · ") || "–";
  }
  const w = s.weight_kg != null ? weightText(s.weight_kg, unit, L) : null;
  if (w && s.reps != null) return `${w} × ${s.reps}`;
  if (s.reps != null) return `${s.reps} ${repsLabel}`;
  return w ? `${w} ${unit}` : "–";
}

/* ------------------------------------------------------------------ */
/* Hauptkomponente                                                     */
/* ------------------------------------------------------------------ */

export function WorkoutSession({
  workout,
  lastSets,
  targets = {},
  unit,
  scale,
}: {
  workout: Workout;
  lastSets: Record<string, LastSet[]>;
  targets?: Record<string, number>;
  unit: Unit;
  scale: EffortScale;
}) {
  const t = useTranslations("training.session");
  const [exercises, setExercises] = useState<WorkoutExercise[]>(workout.exercises);
  const [saveError, setSaveError] = useState(false);
  useWakeLock();

  const supersetLabels = new Map<number, string>();
  for (const e of exercises) {
    if (e.superset_group != null && !supersetLabels.has(e.superset_group)) {
      supersetLabels.set(e.superset_group, String.fromCharCode(65 + supersetLabels.size));
    }
  }

  const patchSet = (exId: string, setId: string, patch: Partial<WorkoutSet>) =>
    setExercises((list) =>
      list.map((e) => (e.id !== exId ? e : { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) })),
    );

  const persist = async (setId: string, values: Parameters<typeof updateSet>[1]) => {
    const res = await updateSet(setId, values);
    setSaveError(!res.ok);
    return res.ok;
  };

  /** Nach dem Abhaken: Supersatz-Sprung oder Pausentimer. */
  const afterComplete = (ex: WorkoutExercise) => {
    if (ex.superset_group != null) {
      const group = exercises.filter((e) => e.superset_group === ex.superset_group);
      const idx = group.findIndex((e) => e.id === ex.id);
      const next = group[idx + 1];
      if (next) {
        focusExercise(next.id);
        return;
      }
      // Letzte Übung der Gruppe: Pause, danach wieder zur ersten mit offenen Sätzen
      const firstOpen = group.find((e) => e.sets.some((s) => !s.completed && e.id !== ex.id) ||
        (e.id === ex.id && e.sets.filter((s) => !s.completed).length > 1));
      if (firstOpen && firstOpen.id !== ex.id) focusExercise(firstOpen.id, false);
    }
    if (ex.rest_seconds > 0) {
      startRest(workout.id, ex.rest_seconds);
    }
  };

  const openSets = exercises.reduce((n, e) => n + e.sets.filter((s) => !s.completed).length, 0);
  const doneSets = exercises.reduce((n, e) => n + e.sets.filter((s) => s.completed).length, 0);

  return (
    <div className="flex flex-col gap-4 pb-24">
      <header className="sticky top-0 z-20 -mx-4 flex items-center gap-3 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur-lg">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">{workout.name}</h1>
          <Elapsed since={workout.started_at} />
        </div>
        <FinishButton workoutId={workout.id} openSets={openSets} doneSets={doneSets} />
      </header>

      {saveError && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{t("saveError")}</p>
      )}

      {exercises.length === 0 && <p className="text-sm text-muted">{t("empty")}</p>}

      {exercises.map((ex) => (
        <ExerciseCard
          key={ex.id}
          ex={ex}
          last={lastSets[ex.exercise_id] ?? []}
          targetReps={targets[ex.exercise_id]}
          supersetLabel={ex.superset_group != null ? supersetLabels.get(ex.superset_group) : undefined}
          unit={unit}
          scale={scale}
          onPatch={(setId, patch) => patchSet(ex.id, setId, patch)}
          persist={persist}
          onComplete={() => afterComplete(ex)}
          onSetsChange={(sets) => setExercises((list) => list.map((e) => (e.id === ex.id ? { ...e, sets } : e)))}
          onRemove={async () => {
            const res = await removeWorkoutExercise(ex.id);
            if (res.ok) setExercises((list) => list.filter((e) => e.id !== ex.id));
            setSaveError(!res.ok);
          }}
          onError={() => setSaveError(true)}
        />
      ))}

      <Link href={`/training/uebungen?waehlen=training:${workout.id}`}
        className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-border font-semibold text-primary">
        <Plus size={18} aria-hidden /> {t("addExercise")}
      </Link>

      <label className="flex flex-col gap-1.5">
        <span className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("workoutNotes")}</span>
        <textarea
          defaultValue={workout.notes ?? ""}
          maxLength={2000}
          rows={2}
          className="rounded-xl border border-border bg-surface px-4 py-3 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/20"
          onBlur={(e) => {
            if (e.target.value !== (workout.notes ?? "")) void updateWorkoutNotes(workout.id, e.target.value);
          }}
        />
      </label>

      <ConfirmButton variant="ghost" className="text-danger" title={t("discard")} text={t("discardConfirm")}
        confirmLabel={t("discard")}
        action={async () => {
          writeRest(workout.id, null);
          await discardWorkout(workout.id);
        }}>
        <Trash2 size={16} aria-hidden /> {t("discard")}
      </ConfirmButton>

      <RestTimer workoutId={workout.id} />
    </div>
  );
}

function focusExercise(id: string, focusInput = true) {
  const el = document.getElementById(`ex-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (focusInput) {
    const input = el.querySelector<HTMLInputElement>("[data-open] input");
    window.setTimeout(() => input?.focus({ preventScroll: true }), 350);
  }
}

function Elapsed({ since }: { since: string }) {
  const start = new Date(since).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  return <p className="tabular text-sm text-muted">{now == null ? " " : formatDuration((now - start) / 1000)}</p>;
}

function FinishButton({ workoutId, openSets, doneSets }: { workoutId: string; openSets: number; doneSets: number }) {
  const t = useTranslations("training.session");
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button type="button" className="h-10 px-4 text-sm" onClick={() => dialog.current?.showModal()}>
        {t("finish")}
      </Button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="flex flex-col gap-4 p-5">
          <p className="text-lg font-semibold">{t("finishTitle")}</p>
          <p className="text-sm text-muted">
            {openSets > 0 ? t("finishOpen", { count: openSets }) : t("finishAll")}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => dialog.current?.close()}>
              {t("continue")}
            </Button>
            <Button type="button" className="flex-1" disabled={pending || doneSets === 0}
              onClick={() => start(async () => {
                writeRest(workoutId, null);
                await finishWorkout(workoutId);
              })}>
              {t("finishConfirm")}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Übung                                                               */
/* ------------------------------------------------------------------ */

function ExerciseCard({
  ex, last, targetReps, supersetLabel, unit, scale, onPatch, persist, onComplete, onSetsChange, onRemove, onError,
}: {
  ex: WorkoutExercise;
  last: LastSet[];
  targetReps?: number;
  supersetLabel?: string;
  unit: Unit;
  scale: EffortScale;
  onPatch: (setId: string, patch: Partial<WorkoutSet>) => void;
  persist: (setId: string, values: Parameters<typeof updateSet>[1]) => Promise<boolean>;
  onComplete: () => void;
  onSetsChange: (sets: WorkoutSet[]) => void;
  onRemove: () => Promise<void>;
  onError: () => void;
}) {
  const t = useTranslations("training.session");
  const tt = useTranslations("training");
  const L = useLocale();
  const [showNotes, setShowNotes] = useState(!!ex.notes);
  const [adding, startAdding] = useTransition();
  // Zählt hoch, wenn der Vorschlag übernommen wird → Satzzeilen übernehmen das neue Gewicht
  const [applied, setApplied] = useState(0);
  const cardio = ex.exercise.type === "cardio";
  const eq = ex.exercise.equipment;
  const firstOpen = ex.sets.find((s) => !s.completed)?.id;

  // Satznummer zählt nur normale/Versagens-Sätze
  let counter = 0;
  const labels = ex.sets.map((s) =>
    s.set_type === "warmup" ? tt("setTypesShort.warmup")
      : s.set_type === "drop" ? tt("setTypesShort.drop")
        : String(++counter),
  );

  const weightHeader = eq === "bodyweight" ? t("weightBw", { unit }) : unit;
  const progression = cardio ? null : progressionSuggestion(last, targetReps, eq, unit);
  const isWork = (s: WorkoutSet) => s.set_type === "normal" || s.set_type === "failure";
  const toRaise = progression
    ? ex.sets.filter((s) => !s.completed && isWork(s) && (s.weight_kg == null || s.weight_kg < progression.weightKg))
    : [];
  const applyProgression = () => {
    if (!progression) return;
    for (const s of toRaise) {
      onPatch(s.id, { weight_kg: progression.weightKg });
      void persist(s.id, { weight_kg: progression.weightKg });
    }
    setApplied((n) => n + 1);
  };
  const openWeightKg = ex.sets.find((s) => !s.completed && s.set_type !== "warmup")?.weight_kg ?? null;

  return (
    <Card id={`ex-${ex.id}`} className={cn("flex scroll-mt-20 flex-col gap-3 p-4", supersetLabel && "border-l-4 border-l-primary")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {supersetLabel && (
            <p className="text-xs font-semibold text-primary">{tt("plan.superset", { label: supersetLabel })}</p>
          )}
          <h2 className="font-semibold leading-snug">{ex.exercise.name}</h2>
          {(eq === "dumbbell" || eq === "bodyweight") && !cardio && (
            <p className="text-xs text-muted">{eq === "dumbbell" ? t("perDumbbell") : t("bodyweight")}</p>
          )}
        </div>
        {eq === "barbell" && !cardio && (
          <PlateCalculator unit={unit} initialKg={openWeightKg ?? progression?.weightKg ?? last.find((l) => l.set_type !== "warmup")?.weight_kg ?? null} />
        )}
        <button type="button" onClick={() => setShowNotes((v) => !v)} aria-label={t("notes")} aria-pressed={showNotes}
          className={cn("flex h-9 w-9 items-center justify-center rounded-lg", showNotes || ex.notes ? "text-primary" : "text-muted")}>
          <MessageSquare size={18} />
        </button>
        <ConfirmButton variant="ghost" className="h-9 w-9 px-0 text-muted" ariaLabel={t("removeExercise")}
          title={t("removeExercise")} text={t("removeExerciseConfirm", { name: ex.exercise.name })}
          confirmLabel={t("removeExercise")} action={onRemove}>
          <X size={18} />
        </ConfirmButton>
      </div>

      {progression && toRaise.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl bg-primary-soft px-3 py-2 text-sm">
          <TrendingUp size={18} className="shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <b>{t("progression", { weight: weightText(progression.weightKg, unit, L), unit })}</b>
            <span className="block text-xs text-muted">
              {t("progressionWhy", { weight: weightText(progression.fromKg, unit, L), unit, reps: progression.reps })}
            </span>
          </span>
          <button type="button" onClick={applyProgression}
            className="h-9 shrink-0 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-fg">
            {t("progressionApply")}
          </button>
        </div>
      )}

      {showNotes && (
        <textarea
          defaultValue={ex.notes ?? ""}
          maxLength={500}
          rows={2}
          placeholder={t("notesPlaceholder")}
          className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-primary"
          onBlur={(e) => {
            if (e.target.value !== (ex.notes ?? "")) void updateWorkoutExerciseNotes(ex.id, e.target.value);
          }}
        />
      )}

      <div className={cn("grid items-center gap-x-2 gap-y-1.5 text-center",
        cardio ? "grid-cols-[2.25rem_minmax(0,1fr)_4.5rem_4.5rem_2.75rem]" : "grid-cols-[2.25rem_minmax(0,1fr)_4rem_3.25rem_2.75rem_2.75rem]")}>
        <span className="text-xs font-medium text-muted">{t("set")}</span>
        <span className="text-left text-xs font-medium text-muted">{t("last")}</span>
        {cardio ? (
          <>
            <span className="text-xs font-medium text-muted">{t("duration")}</span>
            <span className="text-xs font-medium text-muted">{t("distance")}</span>
          </>
        ) : (
          <>
            <span className="text-xs font-medium text-muted">{weightHeader}</span>
            <span className="text-xs font-medium text-muted">{t("reps")}</span>
            <span className="text-xs font-medium uppercase text-muted">{scale}</span>
          </>
        )}
        <span><span className="sr-only">{t("done")}</span></span>

        {ex.sets.map((s, i) => (
          <SetRow
            key={`${s.id}:${applied}`}
            set={s}
            label={labels[i]}
            last={last.find((l) => l.set_position === s.position) ?? last[i]}
            suggestKg={progression && s.set_type !== "warmup" && s.set_type !== "drop" ? progression.weightKg : null}
            cardio={cardio}
            unit={unit}
            scale={scale}
            isOpen={s.id === firstOpen}
            onPatch={(patch) => onPatch(s.id, patch)}
            persist={(values) => persist(s.id, values)}
            onComplete={onComplete}
            onDelete={async () => {
              onSetsChange(ex.sets.filter((x) => x.id !== s.id));
              const res = await deleteSet(s.id);
              if (!res.ok) onError();
            }}
          />
        ))}
      </div>

      {ex.sets.length === 0 && last.length === 0 && <p className="text-sm text-muted">{t("noLast")}</p>}

      <button
        type="button"
        disabled={adding}
        onClick={() => startAdding(async () => {
          const res = await addSet(ex.id);
          if (res.ok && res.set) {
            const s = res.set as unknown as WorkoutSet;
            onSetsChange([...ex.sets, {
              ...s,
              weight_kg: s.weight_kg == null ? null : Number(s.weight_kg),
              rir: s.rir == null ? null : Number(s.rir),
              distance_m: s.distance_m == null ? null : Number(s.distance_m),
            }]);
          } else onError();
        })}
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-surface-2 text-sm font-semibold disabled:opacity-50"
      >
        <Plus size={16} aria-hidden /> {t("addSet")}
      </button>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Satz                                                                */
/* ------------------------------------------------------------------ */

const cell =
  "tabular h-11 w-full min-w-0 rounded-lg border border-transparent bg-surface-2 px-1 text-center text-base font-medium " +
  "outline-none transition focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20";

function SetRow({
  set, label, last, suggestKg, cardio, unit, scale, isOpen, onPatch, persist, onComplete, onDelete,
}: {
  set: WorkoutSet;
  label: string;
  last?: LastSet;
  /** Vorgeschlagenes Gewicht (Steigerung) – ersetzt den letzten Wert als Platzhalter. */
  suggestKg?: number | null;
  cardio: boolean;
  unit: Unit;
  scale: EffortScale;
  isOpen: boolean;
  onPatch: (patch: Partial<WorkoutSet>) => void;
  persist: (values: Parameters<typeof updateSet>[1]) => Promise<boolean>;
  onComplete: () => void;
  onDelete: () => Promise<void>;
}) {
  const t = useTranslations("training.session");
  const tt = useTranslations("training");
  const L = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const [weight, setWeight] = useState(weightText(set.weight_kg, unit, L));
  const [reps, setReps] = useState(set.reps == null ? "" : String(set.reps));
  const [effort, setEffort] = useState(effortText(set.rir, scale, L));
  const [minutes, setMinutes] = useState(set.duration_s == null ? "" : fmt(set.duration_s / 60, 1, L));
  const [km, setKm] = useState(set.distance_m == null ? "" : fmt(set.distance_m / 1000, 2, L));
  const placeholderKg = suggestKg ?? last?.weight_kg ?? null;

  /** Aktuelle Eingaben → Datenbankwerte */
  const values = () => {
    const w = parseDecimal(weight);
    const r = parseDecimal(reps);
    const e = parseDecimal(effort);
    const m = parseDecimal(minutes);
    const d = parseDecimal(km);
    return {
      weight_kg: w == null ? null : Math.round(unitToKg(w, unit) * 100) / 100,
      reps: r == null ? null : Math.max(0, Math.round(r)),
      rir: displayToRir(e, scale),
      duration_s: m == null ? null : Math.max(0, Math.round(m * 60)),
      distance_m: d == null ? null : Math.max(0, Math.round(d * 1000)),
    };
  };

  const saveField = () => {
    const v = values();
    const changed =
      v.weight_kg !== set.weight_kg || v.reps !== set.reps || v.rir !== set.rir ||
      v.duration_s !== set.duration_s || v.distance_m !== set.distance_m;
    if (!changed) return;
    onPatch(v);
    void persist(v);
  };

  const toggle = () => {
    unlockAudio();
    const v = values();
    const completed = !set.completed;
    // Leere Werte beim Abhaken mit den Vorgaben/letzten Werten füllen
    if (completed && !cardio && v.reps == null && last?.reps != null) {
      v.reps = last.reps;
      setReps(String(last.reps));
    }
    if (completed && !cardio && v.weight_kg == null && placeholderKg != null) {
      v.weight_kg = placeholderKg;
      setWeight(weightText(placeholderKg, unit, L));
    }
    onPatch({ ...v, completed });
    void persist({ ...v, completed });
    if (completed) {
      navigator.vibrate?.(30);
      onComplete();
    }
  };

  const setType = (type: SetType) => {
    onPatch({ set_type: type });
    void persist({ set_type: type });
    dialog.current?.close();
  };

  const done = set.completed;
  const rowBg = done ? "bg-primary-soft" : "";

  return (
    <div className="contents" {...(isOpen ? { "data-open": "" } : {})}>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`${t("set")} ${label}: ${tt(`setTypes.${set.set_type}`)}`}
        className={cn(
          "tabular flex h-11 items-center justify-center rounded-lg text-sm font-bold",
          set.set_type === "warmup" ? "text-muted" : set.set_type === "failure" ? "text-danger" : set.set_type === "drop" ? "text-primary" : "",
          done ? "bg-primary-soft" : "bg-surface-2",
        )}
      >
        {label}
        {set.set_type === "failure" && <sup className="ml-px text-[0.6rem]">{tt("setTypesShort.failure")}</sup>}
      </button>
      <span className="truncate text-left text-xs text-muted">{lastText(last, cardio, unit, L, t("reps"))}</span>
      {cardio ? (
        <>
          <input className={cn(cell, rowBg)} inputMode="decimal" value={minutes} aria-label={t("duration")}
            placeholder="0" onChange={(e) => setMinutes(e.target.value)} onBlur={saveField} enterKeyHint="next" />
          <input className={cn(cell, rowBg)} inputMode="decimal" value={km} aria-label={t("distance")}
            placeholder="0" onChange={(e) => setKm(e.target.value)} onBlur={saveField} enterKeyHint="done" />
        </>
      ) : (
        <>
          <input className={cn(cell, rowBg)} inputMode="decimal" value={weight} aria-label={t("weight")}
            placeholder={placeholderKg != null ? weightText(placeholderKg, unit, L) : "0"}
            onChange={(e) => setWeight(e.target.value)} onBlur={saveField} enterKeyHint="next" />
          <input className={cn(cell, rowBg)} inputMode="numeric" value={reps} aria-label={t("reps")}
            placeholder={last?.reps != null ? String(last.reps) : "0"}
            onChange={(e) => setReps(e.target.value)} onBlur={saveField} enterKeyHint="next" />
          <input className={cn(cell, rowBg, "text-sm")} inputMode="decimal" value={effort} aria-label={scale.toUpperCase()}
            placeholder="–" onChange={(e) => setEffort(e.target.value)} onBlur={saveField} enterKeyHint="done" />
        </>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={done}
        aria-label={`${t("set")} ${label}: ${done ? t("undo") : t("done")}`}
        className={cn(
          "flex h-11 items-center justify-center rounded-lg transition",
          done ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted hover:text-text",
        )}
      >
        <Check size={20} strokeWidth={3} aria-hidden />
      </button>

      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,22rem)] rounded-2xl border border-border bg-surface p-0 text-left text-text shadow-xl backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="flex flex-col gap-2 p-4">
          <p className="px-1 pb-1 font-semibold">{t("setType")}</p>
          {SET_TYPES.map((type) => (
            <button key={type} type="button" onClick={() => setType(type)}
              className={cn("flex h-11 items-center justify-between rounded-xl px-3 text-left font-medium",
                set.set_type === type ? "bg-primary-soft text-text" : "hover:bg-surface-2")}>
              {tt(`setTypes.${type}`)}
              {set.set_type === type && <Check size={18} className="text-primary" aria-hidden />}
            </button>
          ))}
          <div className="mt-2 flex gap-2">
            <Button type="button" variant="danger" className="h-11 flex-1 text-sm"
              onClick={() => { dialog.current?.close(); void onDelete(); }}>
              <Trash2 size={16} aria-hidden /> {t("deleteSet")}
            </Button>
            <Button type="button" variant="secondary" className="h-11 flex-1 text-sm"
              onClick={() => dialog.current?.close()}>
              {t("close")}
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
