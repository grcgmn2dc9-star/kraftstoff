"use client";

import { useActionState, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import {
  ACTIVITY_LEVELS,
  BODY_GOALS,
  SEXES,
  ageFrom,
  parseDecimal,
  suggestGoals,
  unitToKg,
  type Goals,
} from "@/lib/nutrition/calc";
import { saveGoals, type GoalsFormState } from "./actions";

type Props = {
  unit: "kg" | "lbs";
  initial: {
    sex: string;
    birth_date: string;
    height_cm: string;
    weight: string;
    activity_level: string;
    goal: string;
  };
  goals: Goals | null;
};

const fmt = (n: number | undefined) => (n == null ? "" : String(n));

export function GoalsForm({ unit, initial, goals }: Props) {
  const t = useTranslations("goals");
  const [state, action, pending] = useActionState<GoalsFormState, FormData>(saveGoals, {});
  const [body, setBody] = useState(initial);
  const [targets, setTargets] = useState({
    kcal: fmt(goals?.kcal),
    protein_g: fmt(goals?.protein_g),
    carbs_g: fmt(goals?.carbs_g),
    fat_g: fmt(goals?.fat_g),
  });

  const suggestion = useMemo(() => {
    const height = parseDecimal(body.height_cm);
    const weight = parseDecimal(body.weight);
    if (!body.sex || !body.birth_date || !height || !weight || !body.activity_level || !body.goal) {
      return null;
    }
    const age = ageFrom(body.birth_date);
    if (age < 14 || age > 110) return null;
    return suggestGoals({
      sex: body.sex as (typeof SEXES)[number],
      age,
      heightCm: height,
      weightKg: unitToKg(weight, unit),
      activity: body.activity_level as (typeof ACTIVITY_LEVELS)[number],
      goal: body.goal as (typeof BODY_GOALS)[number],
    });
  }, [body, unit]);

  const onBody = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setBody((b) => ({ ...b, [e.target.name]: e.target.value }));
  const onTarget = (e: React.ChangeEvent<HTMLInputElement>) =>
    setTargets((g) => ({ ...g, [e.target.name]: e.target.value }));

  // Kalorien aus Makros zur Kontrolle
  const macroKcal =
    (parseDecimal(targets.protein_g) ?? 0) * 4 +
    (parseDecimal(targets.carbs_g) ?? 0) * 4 +
    (parseDecimal(targets.fat_g) ?? 0) * 9;

  return (
    <form action={action} className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("body")}</h2>
        <Card className="grid grid-cols-2 gap-4">
          <Field label={t("sex")} htmlFor="sex">
            <Select id="sex" name="sex" value={body.sex} onChange={onBody}>
              <option value="">–</option>
              {SEXES.map((s) => <option key={s} value={s}>{t(`sexes.${s}`)}</option>)}
            </Select>
          </Field>
          <Field label={t("birthDate")} htmlFor="birth_date">
            <Input id="birth_date" name="birth_date" type="date" value={body.birth_date} onChange={onBody}
              max={new Date().toISOString().slice(0, 10)} />
          </Field>
          <Field label={t("height")} htmlFor="height_cm">
            <Input id="height_cm" name="height_cm" inputMode="decimal" value={body.height_cm}
              onChange={onBody} placeholder="180" />
          </Field>
          <Field label={t("weight", { unit })} htmlFor="weight">
            <Input id="weight" name="weight" inputMode="decimal" value={body.weight}
              onChange={onBody} placeholder={unit === "kg" ? "80" : "176"} />
          </Field>
          <div className="col-span-2">
            <Field label={t("activity")} htmlFor="activity_level">
              <Select id="activity_level" name="activity_level" value={body.activity_level} onChange={onBody}>
                <option value="">–</option>
                {ACTIVITY_LEVELS.map((a) => <option key={a} value={a}>{t(`activities.${a}`)}</option>)}
              </Select>
            </Field>
          </div>
          <div className="col-span-2">
            <Field label={t("goal")} htmlFor="goal">
              <Select id="goal" name="goal" value={body.goal} onChange={onBody}>
                <option value="">–</option>
                {BODY_GOALS.map((g) => <option key={g} value={g}>{t(`goalTypes.${g}`)}</option>)}
              </Select>
            </Field>
          </div>
        </Card>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("targets")}</h2>
        <Card className="flex flex-col gap-4">
          {suggestion ? (
            <div className="flex flex-col gap-3 rounded-xl bg-primary-soft p-4">
              <p className="text-sm">
                {t("suggestion", {
                  kcal: suggestion.kcal,
                  protein: suggestion.protein_g,
                  carbs: suggestion.carbs_g,
                  fat: suggestion.fat_g,
                })}
              </p>
              <Button type="button" variant="secondary" className="h-10 text-sm"
                onClick={() => setTargets({
                  kcal: String(suggestion.kcal),
                  protein_g: String(suggestion.protein_g),
                  carbs_g: String(suggestion.carbs_g),
                  fat_g: String(suggestion.fat_g),
                })}>
                <Sparkles size={16} aria-hidden /> {t("applySuggestion")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted">{t("suggestionHint")}</p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <Field label={t("kcal")} htmlFor="kcal">
                <Input id="kcal" name="kcal" inputMode="numeric" required value={targets.kcal} onChange={onTarget} />
              </Field>
            </div>
            <Field label={t("protein")} htmlFor="protein_g">
              <Input id="protein_g" name="protein_g" inputMode="numeric" required value={targets.protein_g} onChange={onTarget} />
            </Field>
            <Field label={t("carbs")} htmlFor="carbs_g">
              <Input id="carbs_g" name="carbs_g" inputMode="numeric" required value={targets.carbs_g} onChange={onTarget} />
            </Field>
            <Field label={t("fat")} htmlFor="fat_g">
              <Input id="fat_g" name="fat_g" inputMode="numeric" required value={targets.fat_g} onChange={onTarget} />
            </Field>
          </div>
          {macroKcal > 0 && (
            <p className="text-xs text-muted">{t("macroCheck", { kcal: Math.round(macroKcal) })}</p>
          )}
          <p className="text-xs text-muted">{t("disclaimer")}</p>
        </Card>
      </section>

      {state.error && <Alert>{t(`errors.${state.error}`)}</Alert>}
      {state.ok && !pending && <Alert tone="success">{t("saved")}</Alert>}
      <Button type="submit" disabled={pending}>{t("save")}</Button>
    </form>
  );
}
