"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Disc3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { toInput } from "@/lib/num";
import { kgToUnit, parseDecimal } from "@/lib/nutrition/calc";
import { BARS, PLATES, platesPerSide } from "@/lib/training/constants";
import { cn } from "@/lib/cn";

type Unit = "kg" | "lbs";

/** Scheibengröße → Höhe der Darstellung (größer = höher). */
const plateHeight = (p: number, max: number) => 36 + Math.round((p / max) * 56);

export function PlateCalculator({ unit, initialKg }: { unit: Unit; initialKg: number | null }) {
  const t = useTranslations("training.plates");
  const L = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const bars = BARS[unit];
  const plates = PLATES[unit];
  const [bar, setBar] = useState<number>(bars[0]);
  const initial = initialKg != null ? toInput(Math.round(kgToUnit(initialKg, unit) * 100) / 100, L, 2) : "";
  const [total, setTotal] = useState(initial);

  const value = parseDecimal(total);
  const result = value != null && value > 0 ? platesPerSide(value, bar, plates) : null;
  const tooLight = value != null && value > 0 && value < bar;
  const n = (x: number) => toInput(x, L, 2);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTotal(initial);
          dialog.current?.showModal();
        }}
        aria-label={t("open")}
        title={t("open")}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-text"
      >
        <Disc3 size={18} />
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-border bg-surface p-0 text-left text-text shadow-xl backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="flex flex-col gap-4 p-5">
          <p className="text-lg font-semibold">{t("title")}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("total", { unit })} htmlFor="plate-total">
              <Input id="plate-total" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t("bar")}</span>
              <div role="radiogroup" aria-label={t("bar")} className="grid h-12 grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
                {bars.map((b) => (
                  <button key={b} type="button" role="radio" aria-checked={bar === b} onClick={() => setBar(b)}
                    className={cn("tabular rounded-lg text-sm font-semibold", bar === b ? "bg-surface shadow-sm" : "text-muted")}>
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-surface-2 p-4" aria-live="polite">
            {!result || tooLight ? (
              <p className="text-sm text-muted">{tooLight ? t("tooLight", { bar: n(bar), unit }) : t("enter")}</p>
            ) : result.plates.length === 0 ? (
              <p className="text-sm">{t("barOnly")}</p>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t("perSide")}</p>
                <div className="mt-3 flex h-24 items-center gap-1" aria-hidden>
                  <span className="h-3 w-6 rounded-l bg-muted/50" />
                  {result.plates.map((p, i) => (
                    <span key={i}
                      className="tabular flex w-7 items-center justify-center rounded bg-primary text-[0.65rem] font-bold text-primary-fg [writing-mode:vertical-rl]"
                      style={{ height: plateHeight(p, plates[0]) }}>
                      {n(p)}
                    </span>
                  ))}
                  <span className="h-3 flex-1 rounded-r bg-muted/50" />
                </div>
                <p className="tabular mt-3 text-base font-semibold">
                  {summarize(result.plates).map(([p, c]) => `${c} × ${n(p)}`).join(" + ")} {unit}
                </p>
                {result.rest > 0 && (
                  <p className="mt-1 text-xs text-danger">{t("rest", { rest: n(result.rest * 2), unit })}</p>
                )}
              </>
            )}
          </div>

          <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>{t("close")}</Button>
        </div>
      </dialog>
    </>
  );
}

function summarize(plates: number[]): Array<[number, number]> {
  const m = new Map<number, number>();
  for (const p of plates) m.set(p, (m.get(p) ?? 0) + 1);
  return [...m.entries()];
}
