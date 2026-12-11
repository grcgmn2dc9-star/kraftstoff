"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CopyPlus } from "lucide-react";
import { copyMealFromYesterday } from "@/app/(app)/ernaehrung/actions";
import type { Meal } from "@/lib/nutrition/calc";

/** „Wie gestern“: übernimmt die Einträge dieser Mahlzeit vom Vortag. */
export function CopyMealButton({ date, meal, count, kcal }: { date: string; meal: Meal; count: number; kcal: number }) {
  const t = useTranslations("nutrition");
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <div className="mt-2 border-t border-border pt-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setError(!(await copyMealFromYesterday(date, meal)).ok))}
        className="flex w-full items-center gap-2 rounded-lg py-2 text-left text-sm font-medium text-primary disabled:opacity-50"
      >
        <CopyPlus size={18} aria-hidden />
        <span>{t("copyYesterday")}</span>
        <span className="tabular ml-auto text-xs text-muted">{t("copyYesterdayInfo", { count, kcal })}</span>
      </button>
      {error && <p className="text-xs text-danger" role="alert">{t("saveError")}</p>}
    </div>
  );
}
