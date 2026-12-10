"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useFormatter } from "next-intl";

export type Point = { date: string; value: number };

/** Saubere Achsenwerte (1, 2, 2,5, 5 × 10^n). */
function niceTicks(min: number, max: number, count = 4) {
  if (min === max) {
    const pad = Math.max(Math.abs(min) * 0.05, 1);
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / (count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

const H = 190;
const PAD = { top: 14, right: 16, bottom: 26, left: 40 };

/**
 * Einzelne Datenreihe über die Zeit: 2px-Linie, leichte Fläche, Endpunkt mit Wert,
 * Fadenkreuz + Tooltip (Maus, Touch, Pfeiltasten) und eine Tabellenansicht.
 */
export function LineChart({
  data,
  unit,
  decimals = 1,
  label,
  tableLabel,
  dateLabel,
}: {
  data: Point[];
  unit: string;
  decimals?: number;
  label: string;
  tableLabel: string;
  dateLabel: string;
}) {
  const format = useFormatter();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fmt = (v: number) => format.number(v, { maximumFractionDigits: decimals, minimumFractionDigits: 0 });
  const fmtDate = (d: string, long = false) =>
    format.dateTime(new Date(`${d}T12:00:00`), long ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short" });

  const geo = useMemo(() => {
    const times = data.map((p) => new Date(`${p.date}T12:00:00`).getTime());
    const values = data.map((p) => p.value);
    const ticks = niceTicks(Math.min(...values), Math.max(...values));
    const yMin = ticks[0];
    const yMax = ticks[ticks.length - 1];
    const t0 = Math.min(...times);
    const t1 = Math.max(...times);
    const plotW = width - PAD.left - PAD.right;
    const plotH = H - PAD.top - PAD.bottom;
    const x = (t: number) => PAD.left + (t1 === t0 ? plotW / 2 : ((t - t0) / (t1 - t0)) * plotW);
    const y = (v: number) => PAD.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;
    const pts = data.map((p, i) => ({ x: x(times[i]), y: y(p.value) }));
    const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const area = pts.length > 1
      ? `${line} L${pts[pts.length - 1].x.toFixed(1)},${PAD.top + plotH} L${pts[0].x.toFixed(1)},${PAD.top + plotH} Z`
      : "";
    return { ticks, y, pts, line, area, plotH };
  }, [data, width]);

  if (data.length === 0) return null;

  const last = data.length - 1;
  const shown = active ?? null;
  const nearest = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect();
    const px = clientX - rect.left;
    let best = 0;
    geo.pts.forEach((p, i) => { if (Math.abs(p.x - px) < Math.abs(geo.pts[best].x - px)) best = i; });
    return best;
  };

  const tip = shown != null ? geo.pts[shown] : null;
  const tipLeft = tip ? Math.min(Math.max(tip.x, 60), width - 60) : 0;

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={box}
        className="relative touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg"
        tabIndex={0}
        role="img"
        aria-label={`${label}: ${fmt(data[0].value)} ${unit} (${fmtDate(data[0].date)}) → ${fmt(data[last].value)} ${unit} (${fmtDate(data[last].date)})`}
        onPointerMove={(e) => setActive(nearest(e.clientX))}
        onPointerDown={(e) => setActive(nearest(e.clientX))}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? last) - 1));
          if (e.key === "ArrowRight") setActive((a) => Math.min(last, (a ?? last - 1) + 1));
          if (e.key === "Escape") setActive(null);
        }}
      >
        <svg width={width} height={H} className="block overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--color-primary)" stopOpacity="0.14" />
              <stop offset="1" stopColor="var(--color-primary)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {geo.ticks.map((tv) => (
            <g key={tv}>
              <line x1={PAD.left} x2={width - PAD.right} y1={geo.y(tv)} y2={geo.y(tv)} stroke="var(--color-border)" strokeWidth={1} />
              <text x={PAD.left - 6} y={geo.y(tv)} dy="0.32em" textAnchor="end" className="tabular fill-muted text-[11px]">
                {fmt(tv)}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={H - 6} className="fill-muted text-[11px]">{fmtDate(data[0].date)}</text>
          {last > 0 && (
            <text x={width - PAD.right} y={H - 6} textAnchor="end" className="fill-muted text-[11px]">{fmtDate(data[last].date)}</text>
          )}
          {geo.area && <path d={geo.area} fill={`url(#${gradientId})`} />}
          {last > 0 && (
            <path d={geo.line} fill="none" stroke="var(--color-primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}
          {tip && (
            <line x1={tip.x} x2={tip.x} y1={PAD.top} y2={PAD.top + geo.plotH} stroke="var(--color-muted)" strokeWidth={1} />
          )}
          {/* Endpunkt (bzw. aktiver Punkt) mit 2px-Ring in Flächenfarbe */}
          {(() => {
            const i = shown ?? last;
            const p = geo.pts[i];
            return <circle cx={p.x} cy={p.y} r={5} fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth={2} />;
          })()}
        </svg>
        {tip && shown != null ? (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-center shadow-card"
            style={{ left: tipLeft }}
          >
            <p className="tabular text-sm font-bold">{fmt(data[shown].value)} {unit}</p>
            <p className="text-xs text-muted">{fmtDate(data[shown].date, true)}</p>
          </div>
        ) : null}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-xs font-medium text-muted">{tableLabel}</summary>
        <table className="tabular mt-2 w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-muted"><th className="py-1 font-medium">{dateLabel}</th><th className="py-1 text-right font-medium">{label}</th></tr>
          </thead>
          <tbody>
            {[...data].reverse().map((p) => (
              <tr key={p.date} className="border-t border-border">
                <td className="py-1.5">{fmtDate(p.date, true)}</td>
                <td className="py-1.5 text-right">{fmt(p.value)} {unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
