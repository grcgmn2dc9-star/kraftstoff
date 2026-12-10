import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { BarcodeScanner } from "@/components/nutrition/barcode-scanner";
import { OffAttribution } from "@/components/nutrition/off-attribution";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("scan");

export default async function ScanPage({ searchParams }: PageProps<"/ernaehrung/scan">) {
  const ctx = parseAddContext(await searchParams);
  const [t, tm] = await Promise.all([getTranslations("scan"), getTranslations("meals")]);
  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/hinzufuegen?${contextQuery(ctx)}`} />
      <h1 className="text-2xl font-bold tracking-tight">{t("title", { meal: tm(ctx.meal) })}</h1>
      <BarcodeScanner query={contextQuery(ctx)} />
      <OffAttribution />
    </div>
  );
}
