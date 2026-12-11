"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

export type ChartDay = { date: string; kcal: number; protein: number; entries: number; goal: number | null; goalProtein: number | null };

/**
 * Kalorien pro Tag als Säulen, Tagesziel als gestrichelte Stufenlinie.
 * Tippen/Hovern wählt einen Tag; dessen Werte stehen in der Anzeige darüber.
 */
export function NutritionChart({ days }: { days: ChartDay[] }) {
  const t = useTranslations("stats.nutrition");
  const format = useFormatter();
  const [sel, setSel] = useState(days.length - 1);
  const max = Math.max(1, ...days.map((d) => Math.max(d.kcal, d.goal ?? 0))) * 1.12;
  const pct = (v: number) => `${(v / max) * 100}%`;
  const num = (v: number) => format.number(Math.round(v));
  const dayLabel = (d: string, long = false) =>
    format.dateTime(new Date(`${d}T12:00:00`), long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "numeric" });
  const s = days[sel];
  const lastGoal = [...days].reverse().find((d) => d.goal)?.goal ?? null;
  const dense = days.length > 14;

  return (
    <div>
      {/* Anzeige des gewählten Tags */}
      <div className="mb-3 flex items-baseline justify-between gap-2" aria-live="polite">
        <span className="text-sm text-muted">{s ? dayLabel(s.date, true) : ""}</span>
        {s && (
          <span className="tabular text-sm">
            {s.entries === 0 ? (
              <span className="text-muted">{t("noEntries")}</span>
            ) : (
              <>
                <b className="text-base">{num(s.kcal)}</b>
                {s.goal ? <span className="text-muted"> / {num(s.goal)} kcal</span> : " kcal"}
                <span className="text-muted"> · {t("proteinShort", { g: num(s.protein) })}</span>
              </>
            )}
          </span>
        )}
      </div>

      <div className="relative h-36">
        {/* Rasterlinie oben (zurückhaltend) */}
        <span className="pointer-events-none absolute inset-x-0 top-[11%] border-t border-border/60" aria-hidden />
        <div className="absolute inset-0 flex items-end gap-[2px]" role="list" aria-label={t("chartTitle")}>
          {days.map((d, i) => {
            const label = t("dayAria", {
              date: dayLabel(d.date, true),
              kcal: num(d.kcal),
              goal: d.goal ? num(d.goal) : "–",
            });
            return (
              <button
                key={d.date}
                type="button"
                role="listitem"
                aria-label={label}
                aria-current={i === sel ? "true" : undefined}
                onClick={() => setSel(i)}
                onMouseEnter={() => setSel(i)}
                onFocus={() => setSel(i)}
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
              >
                {/* Ziel als Stufenlinie */}
                {d.goal != null && (
                  <span className="pointer-events-none absolute inset-x-[-1px] z-10 border-t-2 border-dashed border-text/50"
                    style={{ bottom: pct(d.goal) }} aria-hidden />
                )}
                <span
                  className={cn(
                    "w-full rounded-t-[4px] bg-primary transition-opacity",
                    dense ? "max-w-3" : "max-w-7",
                    i === sel ? "opacity-100" : "opacity-55 group-hover:opacity-80",
                    "group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary",
                  )}
                  style={{ height: d.kcal > 0 ? `max(3px, ${pct(d.kcal)})` : "0" }}
                />
                {d.entries === 0 && <span className="absolute bottom-0 h-[2px] w-1.5 rounded bg-border" aria-hidden />}
              </button>
            );
          })}
        </div>
        {lastGoal != null && (
          <span className="tabular pointer-events-none absolute right-0 -translate-y-full pb-0.5 text-[10px] font-semibold text-muted"
            style={{ bottom: pct(lastGoal) }} aria-hidden>
            {t("goalLabel", { kcal: num(lastGoal) })}
          </span>
        )}
      </div>
      <div className="mt-1 flex gap-[2px] border-t border-border pt-1" aria-hidden>
        {days.map((d, i) => (
          <span key={d.date} className={cn("flex-1 text-center text-[10px] text-muted", i === sel && "font-semibold text-text")}>
            {!dense || i === sel || (days.length - 1 - i) % 7 === 0 ? dayLabel(d.date) : ""}
          </span>
        ))}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-muted">{t("showTable")}</summary>
        <table className="tabular mt-2 w-full text-left text-xs">
          <thead className="text-muted">
            <tr>
              <th className="py-1 font-medium">{t("date")}</th>
              <th className="py-1 text-right font-medium">kcal</th>
              <th className="py-1 text-right font-medium">{t("goal")}</th>
              <th className="py-1 text-right font-medium">{t("protein")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...days].reverse().map((d) => (
              <tr key={d.date}>
                <td className="py-1">{dayLabel(d.date, true)}</td>
                <td className="py-1 text-right">{d.entries ? num(d.kcal) : "–"}</td>
                <td className="py-1 text-right">{d.goal ? num(d.goal) : "–"}</td>
                <td className="py-1 text-right">{d.entries ? `${num(d.protein)} g` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
