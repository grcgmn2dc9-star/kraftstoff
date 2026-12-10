"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toInput } from "@/lib/num";
import { X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { deleteMeasurement, deleteWeight, saveMeasurement, saveWeight, type FormState } from "@/app/(app)/koerper/actions";

const MEASURE_KEYS = ["waist_cm", "chest_cm", "hips_cm", "neck_cm", "arm_cm", "thigh_cm", "calf_cm", "body_fat_pct"] as const;

export function WeightForm({ today, unit, last }: { today: string; unit: string; last: string }) {
  const t = useTranslations("body");
  const [state, action, pending] = useActionState<FormState, FormData>(saveWeight, {});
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
      <Button type="submit" disabled={pending}>{t("saveWeight")}</Button>
    </form>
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
