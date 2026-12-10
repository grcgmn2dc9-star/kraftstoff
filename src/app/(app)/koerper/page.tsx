import Link from "next/link";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { toInput } from "@/lib/num";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { LineChart } from "@/components/charts/line-chart";
import { DeleteEntryButton, MeasurementForm, WeightForm } from "@/components/body/body-forms";
import { cn } from "@/lib/cn";
import { getCurrentUser } from "@/lib/auth/session";
import { kgToUnit, todayISO } from "@/lib/nutrition/calc";
import { MEASURES, RANGES, getMeasurements, getWeights, sinceFor, type Measure, type RangeKey } from "@/lib/body";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("body");

const r1 = (n: number) => Math.round(n * 10) / 10;

export default async function BodyPage({ searchParams }: PageProps<"/koerper">) {
  const params = await searchParams;
  const range: RangeKey = typeof params.zeitraum === "string" && params.zeitraum in RANGES ? (params.zeitraum as RangeKey) : "90";
  const today = todayISO();
  const [{ profile }, t, format, weights, measurements] = await Promise.all([
    getCurrentUser(),
    getTranslations("body"),
    getFormatter(),
    getWeights(sinceFor(range, today)),
    getMeasurements(),
  ]);
  const unit = profile?.weight_unit ?? "kg";
  const series = weights.map((w) => ({ date: w.date, value: r1(kgToUnit(w.weight_kg, unit)) }));
  const current = series.at(-1);
  const delta = series.length > 1 ? r1(series.at(-1)!.value - series[0].value) : null;

  // Maße: nur Felder mit Daten; gewähltes Maß für den Graphen
  const withData = MEASURES.filter((k) => measurements.some((m) => m[k] != null));
  const measure: Measure | undefined =
    typeof params.mass === "string" && (withData as readonly string[]).includes(params.mass) ? (params.mass as Measure) : withData[0];
  const prevOf = (k: Measure) => [...measurements].reverse().filter((m) => m[k] != null)[1]?.[k] ?? null;
  const lastOf = (k: Measure) => [...measurements].reverse().find((m) => m[k] != null)?.[k] ?? null;
  const measureSeries = measure
    ? measurements.filter((m) => m[measure] != null).map((m) => ({ date: m.date, value: m[measure]! }))
    : [];
  const mUnit = (k: Measure) => (k === "body_fat_pct" ? "%" : "cm");
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ zeitraum: range, ...(measure ? { mass: measure } : {}), ...extra });
    return `/koerper?${p}`;
  };
  const sign = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${format.number(Math.abs(n), { maximumFractionDigits: 1 })}`;

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/statistik" />
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("weight")}</h2>
        <Card className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted">{t("current")}</p>
              <p className="text-4xl font-bold leading-tight">
                {current ? format.number(current.value, { maximumFractionDigits: 1 }) : "–"}
                <span className="ml-1 text-lg font-semibold text-muted">{unit}</span>
              </p>
            </div>
            {delta != null && (
              <p className="text-right text-sm text-muted">
                <span className="tabular block text-base font-semibold text-text">{sign(delta)} {unit}</span>
                {t(`rangeSince.${range}`)}
              </p>
            )}
          </div>

          <nav className="flex gap-1 rounded-xl bg-surface-2 p-1" aria-label={t("range")}>
            {(Object.keys(RANGES) as RangeKey[]).map((k) => (
              <Link key={k} href={qs({ zeitraum: k })} scroll={false} aria-current={range === k ? "page" : undefined}
                className={cn("flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-medium",
                  range === k ? "bg-surface text-text shadow-card" : "text-muted")}>
                {t(`ranges.${k}`)}
              </Link>
            ))}
          </nav>

          {series.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">{t("noWeights")}</p>
          ) : (
            <LineChart data={series} unit={unit} label={t("weight")} tableLabel={t("showTable")} dateLabel={t("date")} />
          )}
        </Card>
        <Card>
          <WeightForm today={today} unit={unit} last={current ? toInput(current.value, await getLocale(), 1) : ""} />
        </Card>
        {series.length > 0 && (
          <details className="px-1">
            <summary className="cursor-pointer text-sm font-medium text-primary">{t("manageEntries")}</summary>
            <ul className="mt-2 divide-y divide-border rounded-2xl border border-border bg-surface px-4">
              {[...series].reverse().slice(0, 30).map((w) => (
                <li key={w.date} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>{format.dateTime(new Date(`${w.date}T12:00:00`), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                  <span className="tabular ml-auto font-medium">{format.number(w.value)} {unit}</span>
                  <DeleteEntryButton day={w.date} kind="weight" label={t("deleteEntry")} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("measurements")}</h2>
        {withData.length > 0 && (
          <Card className="flex flex-col gap-4">
            <ul className="grid grid-cols-2 gap-2">
              {withData.map((k) => {
                const v = lastOf(k);
                const p = prevOf(k);
                return (
                  <li key={k}>
                    <Link href={qs({ mass: k })} scroll={false} aria-current={measure === k ? "true" : undefined}
                      className={cn("block rounded-xl border p-3", measure === k ? "border-primary bg-primary-soft" : "border-border")}>
                      <span className="block text-xs text-muted">{t(`measures.${k}`)}</span>
                      <span className="tabular block font-semibold">
                        {v != null ? `${format.number(v)} ${mUnit(k)}` : "–"}
                        {v != null && p != null && <span className="ml-1.5 text-xs font-normal text-muted">{sign(r1(v - p))}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {measure && measureSeries.length > 0 && (
              <LineChart data={measureSeries} unit={mUnit(measure)} label={t(`measures.${measure}`)}
                tableLabel={t("showTable")} dateLabel={t("date")} />
            )}
          </Card>
        )}
        <Card>
          <details open={withData.length === 0}>
            <summary className="cursor-pointer font-semibold">{t("addMeasurements")}</summary>
            <div className="mt-4">
              <MeasurementForm today={today} latest={Object.fromEntries(MEASURES.map((k) => [k, lastOf(k)]))} />
            </div>
          </details>
        </Card>
        {measurements.length > 0 && (
          <details className="px-1">
            <summary className="cursor-pointer text-sm font-medium text-primary">{t("manageEntries")}</summary>
            <ul className="mt-2 divide-y divide-border rounded-2xl border border-border bg-surface px-4">
              {[...measurements].reverse().map((m) => (
                <li key={m.date} className="flex items-center gap-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{format.dateTime(new Date(`${m.date}T12:00:00`), { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span className="block truncate text-xs text-muted">
                      {MEASURES.filter((k) => m[k] != null).map((k) => `${t(`measuresShort.${k}`)} ${format.number(m[k]!)}`).join(" · ")}
                    </span>
                  </span>
                  <DeleteEntryButton day={m.date} kind="measurement" label={t("deleteEntry")} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
