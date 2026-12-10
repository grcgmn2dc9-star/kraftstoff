"use client";

import { useOptimistic, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { toggleFavorite } from "@/app/(app)/ernaehrung/actions";
import { cn } from "@/lib/cn";

export function FavoriteButton({ foodId, initial }: { foodId: string; initial: boolean }) {
  const t = useTranslations("nutrition");
  const [fav, setFav] = useOptimistic(initial);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={fav}
      aria-label={fav ? t("unfavorite") : t("favorite")}
      onClick={() => start(async () => { setFav(!fav); await toggleFavorite(foodId, !fav); })}
      className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 transition",
        fav ? "text-primary" : "text-muted")}
    >
      <Star size={22} fill={fav ? "currentColor" : "none"} />
    </button>
  );
}
