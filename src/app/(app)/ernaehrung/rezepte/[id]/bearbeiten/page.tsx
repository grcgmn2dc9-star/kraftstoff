import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { RecipeEditor } from "@/components/nutrition/recipe-editor";
import { getRecipe } from "@/lib/nutrition/recipes";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";

export const metadata: Metadata = { title: "Rezept bearbeiten" };

export default async function EditRecipePage({ params, searchParams }: PageProps<"/ernaehrung/rezepte/[id]/bearbeiten">) {
  const { id } = await params;
  const query = contextQuery(parseAddContext(await searchParams));
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const recipe = await getRecipe(id);
  if (!recipe) notFound();
  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/rezepte/${id}?${query}`} />
      <RecipeEditor recipe={recipe} query={query} />
    </div>
  );
}
