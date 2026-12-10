import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Pencil } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { RecipeLogForm } from "@/components/nutrition/recipe-log-form";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { getRecipe } from "@/lib/nutrition/recipes";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("recipe");

export default async function RecipePage({ params, searchParams }: PageProps<"/ernaehrung/rezepte/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ctx = parseAddContext(await searchParams);
  const [t, recipe, format] = await Promise.all([getTranslations("recipes"), getRecipe(id), getFormatter()]);
  if (!recipe) notFound();

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/rezepte?${contextQuery(ctx)}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{recipe.name}</h1>
          <p className="text-sm text-muted">{t("makes", { count: recipe.servings, grams: Math.round(recipe.totalGrams) })}</p>
        </div>
        <Link href={`/ernaehrung/rezepte/${recipe.id}/bearbeiten?${contextQuery(ctx)}`}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-surface-2 px-3 text-sm font-semibold">
          <Pencil size={16} aria-hidden /> {t("edit")}
        </Link>
      </div>

      {recipe.items.length === 0 ? (
        <Card><p className="text-sm text-muted">{t("noIngredients")}</p></Card>
      ) : (
        <>
          <Card>
            <RecipeLogForm recipeId={recipe.id} perServing={recipe.perServing} ctx={ctx} />
          </Card>
          <Card className="py-1">
            <p className="pt-3 text-xs font-semibold uppercase tracking-wider text-muted">{t("ingredients")}</p>
            <ul className="divide-y divide-border">
              {recipe.items.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{i.food.name}</span>
                    <span className="tabular block text-xs text-muted">{format.number(i.amount_g)} g</span>
                  </span>
                  <span className="tabular shrink-0 text-muted">{Math.round(i.macros.kcal)} kcal</span>
                </li>
              ))}
            </ul>
          </Card>
          {recipe.notes && <Card><p className="whitespace-pre-line text-sm">{recipe.notes}</p></Card>}
        </>
      )}
    </div>
  );
}
