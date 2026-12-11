import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { QuickForm } from "@/components/nutrition/quick-form";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("quickAdd");

export default async function QuickAddPage({ searchParams }: PageProps<"/ernaehrung/schnell">) {
  const ctx = parseAddContext(await searchParams);
  const [t, tm] = await Promise.all([getTranslations("quick"), getTranslations("meals")]);
  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/hinzufuegen?${contextQuery(ctx)}`} />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted">{t("subtitle", { meal: tm(ctx.meal) })}</p>
      </div>
      <QuickForm meal={ctx.meal} date={ctx.date} />
    </div>
  );
}
