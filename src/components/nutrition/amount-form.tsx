"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { fmtNum, toInput } from "@/lib/num";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { MEALS, parseDecimal, scaleMacros, type Meal } from "@/lib/nutrition/calc";
import { addEntry } from "@/app/(app)/ernaehrung/actions";
import { cn } from "@/lib/cn";

type Props = {
  foodId: string;
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  servingG: number | null;
  servingLabel: string | null;
  initialAmount: number;
  meal: Meal;
  date: string;
};

export function AmountForm({ foodId, per100, servingG, servingLabel, initialAmount, meal, date }: Props) {
  const t = useTranslations("nutrition");
  const tm = useTranslations("meals");
  const L = useLocale();
  const [state, action, pending] = useActionState(addEntry, {});
  const [unit, setUnit] = useState<"g" | "serving">("g");
  const [value, setValue] = useState(toInput(initialAmount, L, 1));

  const n = parseDecimal(value);
  const grams = n && n > 0 ? (unit === "serving" && servingG ? n * servingG : n) : null;
  const m = grams ? scaleMacros(per100, grams) : null;

  const quick = [
    ...(servingG ? [{ label: servingLabel ?? t("serving"), unit: "serving" as const, v: 1 }] : []),
    { label: "50 g", unit: "g" as const, v: 50 },
    { label: "100 g", unit: "g" as const, v: 100 },
    { label: "150 g", unit: "g" as const, v: 150 },
  ];

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="foodId" value={foodId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="amount_g" value={grams ?? ""} />

      <div className="flex flex-wrap gap-2">
        {quick.map((q) => {
          const active = unit === q.unit && parseDecimal(value) === q.v;
          return (
            <button key={q.label} type="button"
              onClick={() => { setUnit(q.unit); setValue(String(q.v)); }}
              className={cn("rounded-full px-3 py-1.5 text-sm font-medium transition",
                active ? "bg-primary text-primary-fg" : "bg-surface-2 text-text")}>
              {q.label}
            </button>
          );
        })}
      </div>

      <Field label={t("amount")} htmlFor="amount">
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <Input id="amount" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} required />
          </div>
          {servingG ? (
            <div className="w-32 shrink-0">
              <Select aria-label={t("unit")} value={unit} onChange={(e) => setUnit(e.target.value as "g" | "serving")}>
                <option value="g">g</option>
                <option value="serving">{t("servingShort")}</option>
              </Select>
            </div>
          ) : (
            <span className="flex w-10 items-center justify-center text-muted">g</span>
          )}
        </div>
      </Field>
      <Field label={t("meal")} htmlFor="meal">
        <Select id="meal" name="meal" defaultValue={meal}>
          {MEALS.map((x) => <option key={x} value={x}>{tm(x)}</option>)}
        </Select>
      </Field>

      <div className="tabular grid grid-cols-4 gap-2 rounded-xl bg-surface-2 p-3 text-center text-xs text-muted">
        <span><b className="block text-lg text-text">{m ? Math.round(m.kcal) : "–"}</b>kcal</span>
        <span><b className="block text-lg text-text">{m ? fmtNum(m.protein, L, 1) : "–"}</b>{t("proteinShort")}</span>
        <span><b className="block text-lg text-text">{m ? fmtNum(m.carbs, L, 1) : "–"}</b>{t("carbsShort")}</span>
        <span><b className="block text-lg text-text">{m ? fmtNum(m.fat, L, 1) : "–"}</b>{t("fatShort")}</span>
      </div>
      {unit === "serving" && grams && (
        <p className="-mt-2 text-center text-xs text-muted">= {fmtNum(grams, L, 1)} g</p>
      )}

      {state.error && <Alert>{t(`errors.${state.error}`)}</Alert>}
      <Button type="submit" disabled={pending || !grams}>{t("add")}</Button>
    </form>
  );
}
