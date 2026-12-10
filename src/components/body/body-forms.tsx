"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toInput } from "@/lib/num";
import { X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import {
  applyAutoGoals,
  deleteMeasurement,
  deleteWeight,
  saveMeasurement,
  saveWeight,
  type FormState,
  type WeightState,
} from "@/app/(app)/koerper/actions";
import type { Goals } from "@/lib/nutrition/calc";

const MEASURE_KEYS = ["waist_cm", "chest_cm", "hips_cm", "neck_cm", "arm_cm", "thigh_cm", "calf_cm", "body_fat_pct"] as const;

export function WeightForm({ today, unit, last }: { today: string; unit: string; last: string }) {
  const t = useTranslations("body");
  const [state, action, pending] = useActionState<WeightState, FormData>(saveWeight, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.querySelector<HTMLInputElement>("input[name=weight]")?.blur();
  }, [state]);
  return (
    <form ref={form} action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("date")} htmlFor="w-date">
          <Input id="w-date" type="date" name="date" defaultValue={today} max={today} required />
        </Field>
        <Field label={t("weightIn", { unit })} htmlFor="w-value">
          <Input id="w-value" name="weight" inputMode="decimal" placeholder={last} required className="text-center" />
        </Field>
      </div>
      {state.error && <Alert>{t(`errors.${state.error}`)}</Alert>}
      {state.ok && <Alert tone="success">{t("saved")}</Alert>}
      {state.proposal && <GoalsProposal key={JSON.stringify(state.proposal)} {...state.proposal} />}
      <Button type="submit" disabled={pending}>{t("saveWeight")}</Button>
    </form>
  );
}

/** Nachfrage nach einem neuen Gewicht: neue automatische Tagesziele übernehmen? */
function GoalsProposal({ current, next }: { current: Goals | null; next: Goals }) {
  const t = useTranslations("body.goalsPrompt");
  const L = useLocale();
  const [status, setStatus] = useState<"open" | "applied" | "dismissed" | "error">("open");
  const [pending, start] = useTransition();
  const n = (v: number) => v.toLocaleString(L === "de" ? "de-DE" : "en-US");
  if (status === "dismissed") return null;
  if (status === "applied") return <Alert tone="success">{t("applied")}</Alert>;
  const rows = [
    { key: "kcal", unit: "kcal", from: current?.kcal, to: next.kcal },
    { key: "protein", unit: "g", from: current?.protein_g, to: next.protein_g },
    { key: "carbs", unit: "g", from: current?.carbs_g, to: next.carbs_g },
    { key: "fat", unit: "g", from: current?.fat_g, to: next.fat_g },
  ] as const;
  return (
    <div role="region" aria-labelledby="goals-prompt-title" className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary-soft p-4">
      <p id="goals-prompt-title" className="font-semibold">{t("title")}</p>
      <p className="text-sm text-muted">{t("text")}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {rows.map((r) => (
          <div key={r.key} className="contents">
            <dt className="text-muted">{t(r.key)}</dt>
            <dd className="tabular-nums">
              {r.from != null && <><span className="text-muted">{n(r.from)}</span>{" → "}</>}
              <span className="font-semibold">{n(r.to)} {r.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      {status === "error" && <Alert>{t("error")}</Alert>}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="h-10 flex-1 text-sm" onClick={() => setStatus("dismissed")}>
          {t("dismiss")}
        </Button>
        <Button type="button" className="h-10 flex-1 text-sm" disabled={pending}
          onClick={() => start(async () => setStatus((await applyAutoGoals()).ok ? "applied" : "error"))}>
          {t("apply")}
        </Button>
      </div>
    </div>
  );
}

export function MeasurementForm({ today, latest }: { today: string; latest: Record<string, number | null> | null }) {
  const t = useTranslations("body");
  const L = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(saveMeasurement, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label={t("date")} htmlFor="m-date">
        <Input id="m-date" type="date" name="date" defaultValue={today} max={today} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {MEASURE_KEYS.map((k) => (
          <Field key={k} label={t(`measures.${k}`)} htmlFor={`m-${k}`}>
            <Input id={`m-${k}`} name={k} inputMode="decimal" className="text-center"
              placeholder={latest?.[k] != null ? toInput(latest[k], L, 1) : "–"} />
          </Field>
        ))}
      </div>
      <p className="text-xs text-muted">{t("measureHint")}</p>
      {state.error && <Alert>{t(`errors.${state.error}`)}</Alert>}
      {state.ok && <Alert tone="success">{t("saved")}</Alert>}
      <Button type="submit" disabled={pending}>{t("saveMeasurements")}</Button>
    </form>
  );
}

export function DeleteEntryButton({ day, kind, label }: { day: string; kind: "weight" | "measurement"; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" aria-label={label} disabled={pending}
      onClick={() => start(async () => { await (kind === "weight" ? deleteWeight(day) : deleteMeasurement(day)); })}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 disabled:opacity-40">
      <X size={16} />
    </button>
  );
}
