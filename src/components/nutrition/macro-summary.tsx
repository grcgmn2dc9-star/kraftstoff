import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { Goals, Macros } from "@/lib/nutrition/calc";
import { cn } from "@/lib/cn";

function Ring({ value, max }: { value: number; max: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(value / max, 1) : 0;
  const over = max > 0 && value > max;
  return (
    <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90" aria-hidden>
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className="stroke-surface-2" />
      <circle
        cx="60" cy="60" r={r} fill="none" strokeWidth="12" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
        className={cn("transition-[stroke-dashoffset] duration-500", over ? "stroke-danger" : "stroke-primary")}
      />
    </svg>
  );
}

function Bar({ label, value, max }: { label: string; value: number; max?: number }) {
  const pct = max ? Math.min((value / max) * 100, 100) : 0;
  const over = max != null && value > max * 1.05;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium">{label}</span>
      <span className="tabular text-xs text-muted">
        {Math.round(value)}{max != null && ` / ${max}`} g
      </span>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn("h-full rounded-full transition-[width] duration-500", over ? "bg-danger" : "bg-primary")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export async function MacroSummary({ totals, goals }: { totals: Macros; goals: Goals | null }) {
  const t = await getTranslations("nutrition");
  const kcal = Math.round(totals.kcal);
  const remaining = goals ? goals.kcal - kcal : null;

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-center gap-5">
        <div className="relative shrink-0">
          <Ring value={kcal} max={goals?.kcal ?? 0} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular text-2xl font-bold leading-none">
              {remaining != null ? Math.abs(remaining) : kcal}
            </span>
            <span className="mt-1 text-xs text-muted">
              {remaining == null ? "kcal" : remaining >= 0 ? t("remaining") : t("over")}
            </span>
          </div>
        </div>
        <dl className="grid flex-1 grid-cols-1 gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">{t("eaten")}</dt>
            <dd className="tabular font-semibold">{kcal} kcal</dd>
          </div>
          {goals && (
            <div className="flex justify-between">
              <dt className="text-muted">{t("goal")}</dt>
              <dd className="tabular font-semibold">{goals.kcal} kcal</dd>
            </div>
          )}
        </dl>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Bar label={t("protein")} value={totals.protein} max={goals?.protein_g} />
        <Bar label={t("carbs")} value={totals.carbs} max={goals?.carbs_g} />
        <Bar label={t("fat")} value={totals.fat} max={goals?.fat_g} />
      </div>
      {!goals && (
        <Link href="/einstellungen/ziele" className="rounded-xl bg-primary-soft px-4 py-3 text-sm">
          {t("noGoals")} <span className="font-semibold text-primary">{t("setGoals")} →</span>
        </Link>
      )}
    </Card>
  );
}
