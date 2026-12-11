import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight, PlusCircle, ScanBarcode, Search, Zap } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FoodList } from "@/components/nutrition/food-list";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { getFavoriteFoods, getOwnFoods, getRecentFoods, searchFoods } from "@/lib/nutrition/data";
import { getRecipes } from "@/lib/nutrition/recipes";
import { cn } from "@/lib/cn";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("add");

const TABS = ["zuletzt", "favoriten", "meine", "rezepte"] as const;

export default async function AddPage({ searchParams }: PageProps<"/ernaehrung/hinzufuegen">) {
  const params = await searchParams;
  const ctx = parseAddContext(params);
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const tab = TABS.find((x) => x === params.tab) ?? "zuletzt";
  const [t, tm, tr] = await Promise.all([getTranslations("add"), getTranslations("meals"), getTranslations("recipes")]);
  const showRecipes = !q && tab === "rezepte";
  const recipes = showRecipes ? await getRecipes() : [];

  const foods = showRecipes
    ? []
    : q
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
        <Link href={`/ernaehrung/schnell?${contextQuery(ctx)}`}
          className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-border font-medium text-muted hover:text-text">
          <Zap size={18} aria-hidden /> {t("quick")}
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
          <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1 pb-2 pt-1" aria-label={t("lists")}>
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
        {showRecipes ? (
          <>
            {recipes.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">{t("empty.rezepte")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {recipes.map((r) => (
                  <li key={r.id}>
                    <Link href={`/ernaehrung/rezepte/${r.id}?${contextQuery(ctx)}`} className="flex items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.name}</span>
                        <span className="block truncate text-xs text-muted">{tr("ingredientCount", { count: r.items.length })}</span>
                      </span>
                      <span className="tabular shrink-0 text-right text-xs text-muted">
                        <b className="block text-sm text-text">{Math.round(r.perServing.kcal)}</b>{tr("kcalPerServing")}
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/ernaehrung/rezepte?${contextQuery(ctx)}`}
              className="block border-t border-border py-3 text-center text-sm font-semibold text-primary">
              {tr("manage")}
            </Link>
          </>
        ) : (
          <FoodList foods={foods} hrefFor={detailHref} locale={await getLocale()} empty={q ? t("noResults") : t(`empty.${tab}`)} />
        )}
      </Card>
      {q && <p className="px-1 text-xs text-muted">{t("searchHint")}</p>}
    </div>
  );
}
