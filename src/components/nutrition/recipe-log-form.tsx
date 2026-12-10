"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toInput } from "@/lib/num";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { MEALS, parseDecimal, type Macros } from "@/lib/nutrition/calc";
import type { AddContext } from "@/lib/nutrition/context";
import { logRecipe } from "@/app/(app)/ernaehrung/rezepte/actions";

const QUICK = [0.5, 1, 1.5, 2];

export function RecipeLogForm({ recipeId, perServing, ctx }: { recipeId: string; perServing: Macros; ctx: AddContext }) {
  const t = useTranslations("recipes");
  const tn = useTranslations("nutrition");
  const tm = useTranslations("meals");
  const L = useLocale();
  const [state, action, pending] = useActionState(logRecipe, {});
  const [servings, setServings] = useState("1");
  const n = parseDecimal(servings);
  const valid = n != null && n > 0 && n <= 100;
  const m = (v: number) => Math.round(v * (valid ? n! : 0));

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="recipeId" value={recipeId} />
      <input type="hidden" name="date" value={ctx.date} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("servings")} htmlFor="log-servings">
          <Input id="log-servings" name="servings" inputMode="decimal" value={servings}
            onChange={(e) => setServings(e.target.value)} required className="text-center" />
        </Field>
        <Field label={tn("meal")} htmlFor="log-meal">
          <Select id="log-meal" name="meal" defaultValue={ctx.meal}>
            {MEALS.map((x) => <option key={x} value={x}>{tm(x)}</option>)}
          </Select>
        </Field>
      </div>
      <div className="flex gap-2">
        {QUICK.map((q) => (
          <button key={q} type="button" onClick={() => setServings(toInput(q, L))}
            className="h-9 flex-1 rounded-lg bg-surface-2 text-sm font-medium">
            {toInput(q, L)}
          </button>
        ))}
      </div>
      <p className="tabular grid grid-cols-4 gap-2 rounded-xl bg-surface-2 p-3 text-center text-xs">
        <span><b className="block text-base">{m(perServing.kcal)}</b>kcal</span>
        <span><b className="block text-base">{m(perServing.protein)}</b>{tn("proteinShort")}</span>
        <span><b className="block text-base">{m(perServing.carbs)}</b>{tn("carbsShort")}</span>
        <span><b className="block text-base">{m(perServing.fat)}</b>{tn("fatShort")}</span>
      </p>
      {state.error && <Alert>{t(`errors.${state.error}`)}</Alert>}
      <Button type="submit" disabled={pending || !valid}>{t("log", { meal: tm(ctx.meal) })}</Button>
    </form>
  );
}
