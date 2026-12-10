import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { Alert } from "@/components/ui/alert";
import { FoodForm, type FoodFormValues } from "@/components/nutrition/food-form";
import { OffAttribution } from "@/components/nutrition/off-attribution";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { fetchOffProduct, isValidBarcode } from "@/lib/nutrition/off";

export const metadata: Metadata = { title: "Neues Lebensmittel" };

export default async function NewFoodPage({ searchParams }: PageProps<"/ernaehrung/lebensmittel/neu">) {
  const sp = await searchParams;
  const ctx = parseAddContext(sp);
  const barcode = typeof sp.barcode === "string" && isValidBarcode(sp.barcode) ? sp.barcode : null;
  const t = await getTranslations("food");

  // Barcode gescannt, aber Produkt unbekannt oder unvollständig → vorbefüllen, was es gibt
  let values: FoodFormValues = { barcode };
  let fromOff = false;
  if (barcode) {
    const off = await fetchOffProduct(barcode);
    if (off.status === "found") {
      values = { ...off.food, name: off.food.name === barcode ? "" : off.food.name };
      fromOff = true;
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/hinzufuegen?${contextQuery(ctx)}`} />
      <h1 className="text-2xl font-bold tracking-tight">{t("newTitle")}</h1>
      {barcode && (
        <Alert tone="success">{fromOff ? t("incompleteHint") : t("unknownHint", { barcode })}</Alert>
      )}
      <FoodForm values={values} meal={ctx.meal} date={ctx.date} />
      {fromOff && <OffAttribution />}
    </div>
  );
}
