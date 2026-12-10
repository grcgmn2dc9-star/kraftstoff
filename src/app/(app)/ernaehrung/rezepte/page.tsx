import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Plus } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { getRecipes } from "@/lib/nutrition/recipes";
import { createRecipe } from "./actions";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("recipes");

export default async function RecipesPage({ searchParams }: PageProps<"/ernaehrung/rezepte">) {
  const params = await searchParams;
  const ctx = parseAddContext(params);
  const [t, recipes] = await Promise.all([getTranslations("recipes"), getRecipes()]);

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung?datum=${ctx.date}`} />
      <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>

      <Card className="py-1">
        {recipes.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {recipes.map((r) => (
              <li key={r.id}>
                <Link href={`/ernaehrung/rezepte/${r.id}?${contextQuery(ctx)}`} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {t("ingredientCount", { count: r.items.length })} · {t("servingsCount", { count: r.servings })}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-right text-xs text-muted">
                    <b className="block text-sm text-text">{Math.round(r.perServing.kcal)}</b>{t("kcalPerServing")}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <form action={createRecipe} className="flex flex-col gap-3">
          <input type="hidden" name="mahlzeit" value={ctx.meal} />
          <input type="hidden" name="datum" value={ctx.date} />
          <p className="font-semibold">{t("new")}</p>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Field label={t("name")} htmlFor="recipe-name">
              <Input id="recipe-name" name="name" required maxLength={100} placeholder={t("namePlaceholder")} autoComplete="off" />
            </Field>
            <Field label={t("servings")} htmlFor="recipe-servings">
              <Input id="recipe-servings" name="servings" inputMode="decimal" defaultValue="1" required className="text-center" />
            </Field>
          </div>
          <Button type="submit"><Plus size={18} aria-hidden /> {t("create")}</Button>
        </form>
      </Card>
    </div>
  );
}
