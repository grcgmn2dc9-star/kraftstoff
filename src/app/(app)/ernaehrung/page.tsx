import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus, ScanBarcode } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { DateNav } from "@/components/nutrition/date-nav";
import { MacroSummary } from "@/components/nutrition/macro-summary";
import { EntryRow } from "@/components/nutrition/entry-row";
import { MEALS, addDays, parseISODate, sumMacros, todayISO, type Meal } from "@/lib/nutrition/calc";
import { getDiary, getGoalsFor } from "@/lib/nutrition/data";
import { getWaterMl } from "@/lib/water";
import { getCurrentUser } from "@/lib/auth/session";
import { WaterCard } from "@/components/nutrition/water-card";
import { CopyMealButton } from "@/components/nutrition/copy-meal-button";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nutrition");

/** Mahlzeit je nach Uhrzeit vorschlagen (für den Scan-Button oben). */
function mealForNow(): Meal {
  const h = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", timeZone: "Europe/Berlin" }).format(new Date()));
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}

export default async function NutritionPage({ searchParams }: PageProps<"/ernaehrung">) {
  const { datum } = await searchParams;
  const date = parseISODate(datum) ?? todayISO();
  const [entries, yesterday, goals, t, tm, water, { profile }] = await Promise.all([
    getDiary(date),
    getDiary(addDays(date, -1)),
    getGoalsFor(date),
    getTranslations("nutrition"),
    getTranslations("meals"),
    getWaterMl(date),
    getCurrentUser(),
  ]);
  const totals = sumMacros(entries);
  const addHref = (meal: Meal) => `/ernaehrung/hinzufuegen?mahlzeit=${meal}&datum=${date}`;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("title")}>
        <DateNav date={date} basePath="/ernaehrung" />
      </PageHeader>

      <MacroSummary totals={totals} goals={goals} />

      <Link
        href={`/ernaehrung/scan?mahlzeit=${mealForNow()}&datum=${date}`}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-fg"
      >
        <ScanBarcode size={20} aria-hidden /> {t("scan")}
      </Link>

      {MEALS.map((meal) => {
        const items = entries.filter((e) => e.meal === meal);
        const kcal = Math.round(sumMacros(items).kcal);
        const prev = items.length === 0 ? yesterday.filter((e) => e.meal === meal) : [];
        return (
          <Card key={meal} className="py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">{tm(meal)}</h2>
                <p className="tabular text-xs text-muted">{kcal} kcal</p>
              </div>
              <Link
                href={addHref(meal)}
                aria-label={t("addTo", { meal: tm(meal) })}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary"
              >
                <Plus size={22} />
              </Link>
            </div>
            {items.length > 0 && (
              <ul className="mt-1 divide-y divide-border border-t border-border">
                {items.map((e) => <EntryRow key={e.id} entry={e} />)}
              </ul>
            )}
            {prev.length > 0 && (
              <CopyMealButton date={date} meal={meal} count={prev.length} kcal={Math.round(sumMacros(prev).kcal)} />
            )}
          </Card>
        );
      })}

      {date <= todayISO() && <WaterCard key={date} date={date} ml={water} goal={profile?.water_goal_ml ?? 2500} />}
    </div>
  );
}
