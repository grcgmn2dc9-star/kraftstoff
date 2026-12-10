import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { FoodForm } from "@/components/nutrition/food-form";
import { DeleteFoodButton } from "@/components/nutrition/delete-food-button";
import { getCurrentUser } from "@/lib/auth/session";
import { getFood } from "@/lib/nutrition/data";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";

export const metadata: Metadata = { title: "Lebensmittel bearbeiten" };

export default async function EditFoodPage({
  params,
  searchParams,
}: PageProps<"/ernaehrung/lebensmittel/[id]/bearbeiten">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = parseAddContext(sp);
  const [food, user, t] = await Promise.all([getFood(id), getCurrentUser(), getTranslations("food")]);
  if (!food || food.owner_id !== user.id) notFound();

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/lebensmittel/${id}?${contextQuery(ctx)}`} />
      <h1 className="text-2xl font-bold tracking-tight">{t("editTitle")}</h1>
      {food.source === "off" && <p className="text-sm text-muted">{t("correctHint")}</p>}
      <FoodForm foodId={food.id} values={food} meal={ctx.meal} date={ctx.date} />
      <DeleteFoodButton foodId={food.id} back={`/ernaehrung/hinzufuegen?${contextQuery(ctx, { tab: "meine" })}`} />
    </div>
  );
}
