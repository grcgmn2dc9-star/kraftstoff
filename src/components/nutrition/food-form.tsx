"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toInput } from "@/lib/num";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { saveFood, type FoodFormState } from "@/app/(app)/ernaehrung/actions";

export type FoodFormValues = {
  name?: string | null;
  brand?: string | null;
  barcode?: string | null;
  kcal?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  sugar?: number | null;
  fiber?: number | null;
  salt?: number | null;
  serving_g?: number | null;
  serving_label?: string | null;
};

const s = (v: number | string | null | undefined, L: string) =>
  v == null ? "" : typeof v === "number" ? toInput(v, L, 3) : v;

export function FoodForm({
  foodId,
  values,
  meal,
  date,
}: {
  foodId?: string;
  values: FoodFormValues;
  meal: string;
  date: string;
}) {
  const t = useTranslations("food");
  const L = useLocale();
  const [state, action, pending] = useActionState<FoodFormState, FormData>(saveFood, {});

  const num = (name: keyof FoodFormValues, label: string, required = false) => (
    <Field label={label} htmlFor={name}>
      <Input id={name} name={name} inputMode="decimal" defaultValue={s(values[name], L)} required={required}
        aria-invalid={state.field === name || undefined} />
    </Field>
  );

  return (
    <form action={action} className="flex flex-col gap-5">
      {foodId && <input type="hidden" name="foodId" value={foodId} />}
      <input type="hidden" name="meal" value={meal} />
      <input type="hidden" name="date" value={date} />

      <Card className="flex flex-col gap-4">
        <Field label={t("name")} htmlFor="name">
          <Input id="name" name="name" defaultValue={s(values.name, L)} required maxLength={200} />
        </Field>
        <Field label={t("brand")} htmlFor="brand">
          <Input id="brand" name="brand" defaultValue={s(values.brand, L)} maxLength={120} />
        </Field>
        <Field label={t("barcode")} htmlFor="barcode">
          <Input id="barcode" name="barcode" inputMode="numeric" defaultValue={s(values.barcode, L)}
            aria-invalid={state.field === "barcode" || undefined} />
        </Field>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("per100")}</h2>
        <Card className="grid grid-cols-2 gap-4">
          <div className="col-span-2">{num("kcal", t("kcal"), true)}</div>
          {num("protein", t("proteinG"), true)}
          {num("carbs", t("carbsG"), true)}
          {num("fat", t("fatG"), true)}
          {num("sugar", t("sugarG"))}
          {num("fiber", t("fiberG"))}
          {num("salt", t("saltG"))}
        </Card>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("serving")}</h2>
        <Card className="grid grid-cols-2 gap-4">
          {num("serving_g", t("servingG"))}
          <Field label={t("servingLabel")} htmlFor="serving_label">
            <Input id="serving_label" name="serving_label" defaultValue={s(values.serving_label, L)}
              placeholder={t("servingLabelPlaceholder")} maxLength={60} />
          </Field>
        </Card>
      </section>

      {state.error && (
        <Alert>
          {t(`errors.${state.error}`)}
          {state.field ? ` (${t.has(state.field) ? t(state.field as "name") : state.field})` : ""}
        </Alert>
      )}
      <Button type="submit" disabled={pending}>{t("save")}</Button>
    </form>
  );
}
