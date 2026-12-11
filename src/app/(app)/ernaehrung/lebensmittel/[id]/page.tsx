import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Pencil } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { AmountForm } from "@/components/nutrition/amount-form";
import { FavoriteButton } from "@/components/nutrition/favorite-button";
import { OffAttribution } from "@/components/nutrition/off-attribution";
import { getCurrentUser } from "@/lib/auth/session";
import { getFood, isFavorite } from "@/lib/nutrition/data";
import { contextQuery, parseAddContext } from "@/lib/nutrition/context";
import { parseDecimal } from "@/lib/nutrition/calc";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("food");

export default async function FoodPage({ params, searchParams }: PageProps<"/ernaehrung/lebensmittel/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = parseAddContext(sp);
  const format = await getFormatter();
  const [food, fav, user, t] = await Promise.all([
    getFood(id),
    isFavorite(id),
    getCurrentUser(),
    getTranslations("food"),
  ]);
  if (!food) notFound();

  const menge = parseDecimal(typeof sp.menge === "string" ? sp.menge : null);
  const initialAmount = menge && menge > 0 ? menge : food.serving_g ?? 100;
  const isOwn = food.owner_id === user.id;

  const rows: Array<[string, number | null, string]> = [
    [t("kcal"), food.kcal, "kcal"],
    [t("protein"), food.protein, "g"],
    [t("carbs"), food.carbs, "g"],
    [t("sugar"), food.sugar, "g"],
    [t("fat"), food.fat, "g"],
    [t("fiber"), food.fiber, "g"],
    [t("salt"), food.salt, "g"],
  ];

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={`/ernaehrung/hinzufuegen?${contextQuery(ctx)}`} />
      <div className="flex items-start gap-3">
        {food.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={food.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold leading-tight tracking-tight">{food.name}</h1>
          <p className="text-sm text-muted">
            {food.source === "usda" ? t("basicFood") : [food.brand, food.barcode].filter(Boolean).join(" · ")}
          </p>
        </div>
        <FavoriteButton foodId={food.id} initial={fav} />
      </div>

      <Card>
        <AmountForm
          foodId={food.id}
          per100={food}
          servingG={food.serving_g}
          servingLabel={food.serving_label}
          initialAmount={initialAmount}
          meal={ctx.meal}
          date={ctx.date}
        />
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("per100")}</h2>
        <Card className="py-2">
          <dl className="divide-y divide-border">
            {rows.map(([label, v, unit]) => (
              <div key={label} className="flex justify-between py-2.5 text-sm">
                <dt className={label === t("sugar") ? "pl-4 text-muted" : ""}>{label}</dt>
                <dd className="tabular font-medium">{v == null ? "–" : `${format.number(v, { maximumFractionDigits: 2 })} ${unit}`}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </section>

      {isOwn && (
        <Link href={`/ernaehrung/lebensmittel/${food.id}/bearbeiten?${contextQuery(ctx)}`}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-surface-2 font-semibold">
          <Pencil size={18} aria-hidden /> {food.source === "off" ? t("correct") : t("edit")}
        </Link>
      )}
      {food.source === "off" && <OffAttribution />}
      {food.source === "usda" && <p className="px-1 text-xs text-muted">{t("usdaAttribution")}</p>}
    </div>
  );
}
