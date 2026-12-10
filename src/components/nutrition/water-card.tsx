"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { GlassWater, Minus, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { addWater } from "@/app/(app)/ernaehrung/water-actions";

const GLASS = 250;

export function WaterCard({ date, ml, goal }: { date: string; ml: number; goal: number }) {
  const t = useTranslations("water");
  const L = useLocale();
  // Schnelle Tipps sammeln und gebündelt speichern: weniger Anfragen, nichts geht verloren
  const [pending, setPending] = useState(0);
  const unsent = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [, start] = useTransition();
  const [error, setError] = useState(false);
  const shown = Math.max(0, ml + pending);
  const liters = (v: number) => (v / 1000).toLocaleString(L === "de" ? "de-DE" : "en-US", { maximumFractionDigits: 2 });
  const pct = Math.min((shown / goal) * 100, 100);
  const reached = shown >= goal;

  const flush = () => {
    timer.current = null;
    const sent = unsent.current;
    unsent.current = 0;
    if (sent === 0) return;
    start(async () => {
      const res = await addWater(date, sent);
      if (res.ml == null) setError(true);
      // Neuer Serverwert (ml) und Abzug des Gesendeten kommen gemeinsam an
      start(() => setPending((p) => p - sent));
    });
  };

  const change = (delta: number) => {
    if (shown + delta < 0) return;
    setError(false);
    unsent.current += delta;
    setPending((p) => p + delta);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 500);
  };

  // Beim Verlassen der Seite Ausstehendes sofort senden
  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
      const sent = unsent.current;
      unsent.current = 0;
      if (sent !== 0) void addWater(date, sent);
    }
  }, [date]);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <GlassWater size={22} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("title")}</p>
          <p className="tabular text-sm text-muted" aria-live="polite">
            {reached ? t("reached", { amount: liters(shown) }) : t("progress", { amount: liters(shown), goal: liters(goal) })}
          </p>
        </div>
      </div>
      <div
        role="progressbar"
        aria-label={t("title")}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(shown, goal)}
        aria-valuetext={t("progress", { amount: liters(shown), goal: liters(goal) })}
        className="h-3 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => change(-GLASS)}
          disabled={shown <= 0}
          aria-label={t("remove")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text disabled:opacity-40"
        >
          <Minus size={18} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => change(GLASS)}
          className={cn(
            "flex h-11 flex-1 items-center justify-center gap-2 rounded-xl font-semibold",
            reached ? "bg-primary-soft text-primary" : "bg-primary text-primary-fg",
          )}
        >
          <Plus size={18} aria-hidden /> {t("addGlass")}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{t("error")}</p>}
    </Card>
  );
}
