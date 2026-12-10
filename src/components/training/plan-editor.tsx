"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Copy, Link2, Plus, Trash2, Unlink2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Segmented } from "@/app/(app)/einstellungen/settings-controls";
import { cn } from "@/lib/cn";
import { SCHEDULE_MODES, WEEKDAYS } from "@/lib/training/constants";
import type { Plan, PlanDay, PlanExercise } from "@/lib/training/data";
import {
  addPlanDay,
  deletePlan,
  deletePlanDay,
  deletePlanExercise,
  duplicatePlan,
  movePlanDay,
  movePlanExercise,
  setActivePlan,
  toggleSupersetWithNext,
  updatePlan,
  updatePlanDay,
  updatePlanExercise,
} from "@/app/(app)/training/actions";
import { ConfirmButton } from "./confirm-button";

type FullPlan = Plan & { days: PlanDay[] };

/** Führt eine Server-Aktion aus und meldet Fehler. */
function useRun() {
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const run = (fn: () => Promise<{ ok: boolean } | void>) =>
    start(async () => {
      const res = await fn();
      setError(!!res && !res.ok);
    });
  return { pending, error, run };
}

const iconBtn =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-text disabled:opacity-30";

export function PlanEditor({ plan }: { plan: FullPlan }) {
  const t = useTranslations("training");
  const tp = useTranslations("training.plan");
  const { pending, error, run } = useRun();
  const [newDay, setNewDay] = useState("");

  return (
    <div className="flex flex-col gap-5">
      <Input
        aria-label={tp("name")}
        defaultValue={plan.name}
        maxLength={60}
        className="h-auto border-transparent bg-transparent px-0 text-2xl font-bold tracking-tight focus:border-primary focus:px-3"
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== plan.name) run(() => updatePlan(plan.id, { name: v }));
        }}
      />

      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{tp("mode")}</p>
          <Segmented
            options={SCHEDULE_MODES}
            value={plan.schedule_mode}
            onChange={(m) => run(() => updatePlan(plan.id, { schedule_mode: m }))}
            label={(m) => t(`modes.${m}`)}
          />
          <p className="text-xs text-muted">{t(`modeHints.${plan.schedule_mode}`)}</p>
        </div>
        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">{plan.is_active ? tp("isActive") : tp("activate")}</span>
          <input
            type="checkbox"
            role="switch"
            checked={plan.is_active}
            disabled={pending}
            onChange={(e) => run(() => setActivePlan(plan.id, e.target.checked))}
            className="h-6 w-11 cursor-pointer appearance-none rounded-full bg-surface-2 transition
                       before:block before:h-5 before:w-5 before:translate-x-0.5 before:translate-y-0.5 before:rounded-full
                       before:bg-surface before:shadow before:transition checked:bg-primary checked:before:translate-x-[1.375rem]"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" className="h-11 text-sm" disabled={pending}
            onClick={() => run(() => duplicatePlan(plan.id))}>
            <Copy size={16} aria-hidden /> {tp("duplicate")}
          </Button>
          <ConfirmButton variant="danger" className="h-11 w-full text-sm" title={tp("delete")}
            text={tp("deleteConfirm", { name: plan.name })} confirmLabel={tp("delete")}
            action={() => deletePlan(plan.id)}>
            <Trash2 size={16} aria-hidden /> {tp("delete")}
          </ConfirmButton>
        </div>
      </Card>

      {error && <p role="alert" className="text-sm text-danger">{tp("saveError")}</p>}

      <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{tp("days")}</h2>
      {plan.days.map((day, i) => (
        <DayCard key={day.id} day={day} mode={plan.schedule_mode} first={i === 0} last={i === plan.days.length - 1} />
      ))}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const name = newDay.trim();
          if (!name) return;
          run(async () => {
            const res = await addPlanDay(plan.id, name);
            if (res.ok) setNewDay("");
            return res;
          });
        }}
      >
        <div className="min-w-0 flex-1">
          <Input value={newDay} onChange={(e) => setNewDay(e.target.value)} maxLength={60}
            placeholder={tp("dayPlaceholder")} aria-label={tp("addDay")} />
        </div>
        <Button type="submit" disabled={pending || !newDay.trim()} className="shrink-0">
          <Plus size={18} aria-hidden /> {tp("addDay")}
        </Button>
      </form>
    </div>
  );
}

function supersetLabels(exercises: PlanExercise[]) {
  const labels = new Map<number, string>();
  for (const e of exercises) {
    if (e.superset_group != null && !labels.has(e.superset_group)) {
      labels.set(e.superset_group, String.fromCharCode(65 + labels.size));
    }
  }
  return labels;
}

function DayCard({ day, mode, first, last }: { day: PlanDay; mode: string; first: boolean; last: boolean }) {
  const t = useTranslations("training");
  const tp = useTranslations("training.plan");
  const { pending, run } = useRun();
  const labels = supersetLabels(day.exercises);

  return (
    <Card id={`tag-${day.id}`} className="flex scroll-mt-4 flex-col gap-3 p-4">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <Input
            aria-label={tp("name")}
            defaultValue={day.name}
            maxLength={60}
            className="h-10 border-transparent bg-transparent px-1 text-lg font-semibold focus:border-primary focus:px-3"
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v && v !== day.name) run(() => updatePlanDay(day.id, { name: v }));
            }}
          />
        </div>
        <button type="button" className={iconBtn} aria-label={tp("moveUp")} disabled={first || pending}
          onClick={() => run(() => movePlanDay(day.id, -1))}><ArrowUp size={18} /></button>
        <button type="button" className={iconBtn} aria-label={tp("moveDown")} disabled={last || pending}
          onClick={() => run(() => movePlanDay(day.id, 1))}><ArrowDown size={18} /></button>
        <ConfirmButton variant="ghost" className="h-9 w-9 px-0 text-muted" ariaLabel={tp("deleteDay")}
          title={tp("deleteDay")} text={tp("deleteDayConfirm", { name: day.name })} confirmLabel={tp("deleteDay")}
          action={() => deletePlanDay(day.id)}>
          <Trash2 size={18} />
        </ConfirmButton>
      </div>

      {mode === "weekdays" && (
        <Select
          aria-label={tp("weekday")}
          value={day.weekday ?? ""}
          onChange={(e) => run(() => updatePlanDay(day.id, { weekday: e.target.value ? Number(e.target.value) : null }))}
          className="h-10 text-sm"
        >
          <option value="">{tp("noWeekday")}</option>
          {WEEKDAYS.map((w) => <option key={w} value={w}>{t(`weekdays.${w}`)}</option>)}
        </Select>
      )}

      {day.exercises.length === 0 ? (
        <p className="text-sm text-muted">{tp("noExercises")}</p>
      ) : (
        <ol className="flex flex-col">
          {day.exercises.map((pe, i) => {
            const next = day.exercises[i + 1];
            const linkedNext = next && pe.superset_group != null && pe.superset_group === next.superset_group;
            const linkedPrev = i > 0 && pe.superset_group != null &&
              day.exercises[i - 1].superset_group === pe.superset_group;
            return (
              <li key={pe.id} className="flex flex-col">
                <ExerciseRow
                  pe={pe}
                  label={pe.superset_group != null ? labels.get(pe.superset_group) : undefined}
                  first={i === 0}
                  last={i === day.exercises.length - 1}
                  linkedPrev={linkedPrev}
                  linkedNext={!!linkedNext}
                />
                {next && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => toggleSupersetWithNext(pe.id))}
                    aria-label={linkedNext ? tp("unlinkNext") : tp("linkNext")}
                    title={linkedNext ? tp("unlinkNext") : tp("linkNext")}
                    className={cn(
                      "mx-auto my-0.5 flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition",
                      linkedNext ? "bg-primary text-primary-fg" : "text-muted hover:bg-surface-2",
                    )}
                  >
                    {linkedNext ? <Unlink2 size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}
                    {linkedNext ? tp("superset", { label: labels.get(pe.superset_group!) ?? "" }) : null}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {day.exercises.some((e) => e.superset_group != null) && (
        <p className="text-xs text-muted">{tp("supersetHint")}</p>
      )}

      <Link href={`/training/uebungen?waehlen=tag:${day.id}`}
        className="flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm font-semibold text-primary">
        <Plus size={18} aria-hidden /> {tp("addExercise")}
      </Link>
    </Card>
  );
}

const REST_OPTIONS = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];

function ExerciseRow({
  pe, label, first, last, linkedPrev, linkedNext,
}: {
  pe: PlanExercise; label?: string; first: boolean; last: boolean; linkedPrev: boolean; linkedNext: boolean;
}) {
  const tp = useTranslations("training.plan");
  const t = useTranslations("training");
  const { pending, error, run } = useRun();
  const cardio = pe.exercise.type === "cardio";
  const save = (values: Parameters<typeof updatePlanExercise>[1]) => run(() => updatePlanExercise(pe.id, values));
  const num = (v: string) => (v.trim() === "" ? null : Math.max(1, Math.min(100, Math.round(Number(v)) || 1)));
  const restOptions = REST_OPTIONS.includes(pe.rest_seconds) ? REST_OPTIONS : [...REST_OPTIONS, pe.rest_seconds].sort((a, b) => a - b);

  return (
    <div className={cn(
      "flex flex-col gap-2 rounded-xl bg-surface-2 p-3",
      label && "border-l-4 border-primary",
      linkedPrev && "rounded-t-md",
      linkedNext && "rounded-b-md",
    )}>
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          {label && <p className="text-xs font-semibold text-primary">{tp("superset", { label })}</p>}
          <p className="truncate font-medium">{pe.exercise.name}</p>
          <p className="truncate text-xs text-muted">
            {t(`muscles.${pe.exercise.muscle_primary}`)} · {t(`equipment.${pe.exercise.equipment}`)}
          </p>
        </div>
        <button type="button" className={iconBtn} aria-label={tp("moveUp")} disabled={first || pending}
          onClick={() => run(() => movePlanExercise(pe.id, -1))}><ArrowUp size={16} /></button>
        <button type="button" className={iconBtn} aria-label={tp("moveDown")} disabled={last || pending}
          onClick={() => run(() => movePlanExercise(pe.id, 1))}><ArrowDown size={16} /></button>
        <button type="button" className={iconBtn} aria-label={`${pe.exercise.name}: ${tp("remove")}`} disabled={pending}
          onClick={() => run(() => deletePlanExercise(pe.id))}><X size={16} /></button>
      </div>
      <div className={cn("grid gap-2", cardio ? "grid-cols-1" : "grid-cols-[1fr_1.6fr_1.3fr]")}>
        {!cardio && (
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">{tp("sets")}</span>
            <Input type="number" inputMode="numeric" min={1} max={20} defaultValue={pe.target_sets}
              className="h-10 px-2 text-center"
              onBlur={(e) => {
                const v = Math.max(1, Math.min(20, Math.round(Number(e.target.value)) || 1));
                if (v !== pe.target_sets) save({ target_sets: v });
              }} />
          </label>
        )}
        {!cardio && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">{tp("reps")}</span>
            <div className="flex items-center gap-1">
              <Input type="number" inputMode="numeric" min={1} max={100} defaultValue={pe.reps_min ?? ""}
                aria-label={`${tp("reps")} min`} className="h-10 px-1 text-center"
                onBlur={(e) => { const v = num(e.target.value); if (v !== pe.reps_min) save({ reps_min: v }); }} />
              <span className="text-muted">–</span>
              <Input type="number" inputMode="numeric" min={1} max={100} defaultValue={pe.reps_max ?? ""}
                aria-label={`${tp("reps")} max`} className="h-10 px-1 text-center"
                onBlur={(e) => { const v = num(e.target.value); if (v !== pe.reps_max) save({ reps_max: v }); }} />
            </div>
          </div>
        )}
        {!cardio && (
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">{tp("rest")}</span>
            <Select defaultValue={pe.rest_seconds} className="h-10 px-2 pr-2 text-sm"
              onChange={(e) => save({ rest_seconds: Number(e.target.value) })}>
              {restOptions.map((s) => (
                <option key={s} value={s}>{s >= 60 && s % 60 === 0 ? `${s / 60} min` : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min` : tp("seconds", { s })}</option>
              ))}
            </Select>
          </label>
        )}
      </div>
      {error && <p className="text-xs text-danger">{tp("saveError")}</p>}
    </div>
  );
}
