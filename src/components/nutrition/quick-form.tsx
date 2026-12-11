"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { addQuickEntry, type QuickState } from "@/app/(app)/ernaehrung/actions";
import type { Meal } from "@/lib/nutrition/calc";

export function QuickForm({ meal, date }: { meal: Meal; date: string }) {
  const t = useTranslations("quick");
  const [state, action, pending] = useActionState<QuickState, FormData>(addQuickEntry, {});
  return (
    <form action={action}>
      <Card className="flex flex-col gap-4">
        <input type="hidden" name="meal" value={meal} />
        <input type="hidden" name="date" value={date} />
        <Field label={t("name")} htmlFor="q-name" hint={t("nameHint")}>
          <Input id="q-name" name="name" maxLength={200} placeholder={t("namePlaceholder")} autoComplete="off" />
        </Field>
        <Field label={t("kcal")} htmlFor="q-kcal">
          <Input id="q-kcal" name="kcal" inputMode="decimal" required autoFocus />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label={t("protein")} htmlFor="q-protein">
            <Input id="q-protein" name="protein" inputMode="decimal" placeholder="0" />
          </Field>
          <Field label={t("carbs")} htmlFor="q-carbs">
            <Input id="q-carbs" name="carbs" inputMode="decimal" placeholder="0" />
          </Field>
          <Field label={t("fat")} htmlFor="q-fat">
            <Input id="q-fat" name="fat" inputMode="decimal" placeholder="0" />
          </Field>
        </div>
        {state.error && <p className="text-sm text-danger" role="alert">{t(`errors.${state.error}`)}</p>}
        <Button type="submit" disabled={pending}>{t("submit")}</Button>
      </Card>
    </form>
  );
}
