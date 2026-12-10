import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PlusCircle, ScanBarcode, Search } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FoodList } from "@/components/nutrition/food-list";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { getFavoriteFoods, getOwnFoods, getRecentFoods, searchFoods } from "@/lib/nutrition/data";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Hinzufügen" };

const TABS = ["zuletzt", "favoriten", "meine"] as const;

export default async function AddPage({ searchParams }: PageProps<"/ernaehrung/hinzufuegen">) {
  const params = await searchParams;
  const ctx = parseAddContext(params);
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const tab = TABS.find((x) => x === params.tab) ?? "zuletzt";
  const [t, tm] = await Promise.all([getTranslations("add"), getTranslations("meals")]);

  const foods = q
    ? await searchFoods(q)
    : tab === "favoriten"
      ? await getFavoriteFoods()
      : tab === "meine"
        ? await getOwnFoods()
        : await getRecentFoods();

  const detailHref = (f: { id: string; last_amount_g?: number }) =>
    `/ernaehrung/lebensmittel/${f.id}?${contextQuery(ctx, f.last_amount_g ? { menge: String(f.last_amount_g) } : undefined)}`;

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung?datum=${ctx.date}`} />
      <h1 className="text-2xl font-bold tracking-tight">{t("title", { meal: tm(ctx.meal) })}</h1>

      <div className="grid grid-cols-2 gap-3">
        <Link href={`/ernaehrung/scan?${contextQuery(ctx)}`}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-fg">
          <ScanBarcode size={20} aria-hidden /> {t("scan")}
        </Link>
        <Link href={`/ernaehrung/lebensmittel/neu?${contextQuery(ctx)}`}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-surface-2 font-semibold">
          <PlusCircle size={20} aria-hidden /> {t("create")}
        </Link>
      </div>

      <form role="search" className="relative">
        <input type="hidden" name="mahlzeit" value={ctx.meal} />
        <input type="hidden" name="datum" value={ctx.date} />
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <Input type="search" name="q" defaultValue={q} placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")} className="pl-11" enterKeyHint="search" />
      </form>

      <Card className="py-2">
        {q ? (
          <p className="pt-2 text-xs font-semibold uppercase tracking-wider text-muted">{t("results", { q })}</p>
        ) : (
          <nav className="flex gap-1 border-b border-border pb-2 pt-1" aria-label={t("lists")}>
            {TABS.map((x) => (
              <Link key={x} href={`/ernaehrung/hinzufuegen?${contextQuery(ctx, { tab: x })}`}
                aria-current={tab === x ? "page" : undefined}
                className={cn("rounded-lg px-3 py-1.5 text-sm font-medium",
                  tab === x ? "bg-primary-soft text-text" : "text-muted hover:text-text")}>
                {t(`tabs.${x}`)}
              </Link>
            ))}
          </nav>
        )}
        <FoodList foods={foods} hrefFor={detailHref} empty={q ? t("noResults") : t(`empty.${tab}`)} />
      </Card>
      {q && <p className="px-1 text-xs text-muted">{t("searchHint")}</p>}
    </div>
  );
}
