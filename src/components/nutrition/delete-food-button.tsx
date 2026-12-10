"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteFood } from "@/app/(app)/ernaehrung/actions";

export function DeleteFoodButton({ foodId, back }: { foodId: string; back: string }) {
  const t = useTranslations("food");
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <>
      <Button type="button" variant="danger" disabled={pending}
        onClick={() => {
          if (confirm(t("deleteConfirm"))) start(async () => {
            const res = await deleteFood(foodId, back);
            setError(!!res?.error);
          });
        }}>
        <Trash2 size={18} aria-hidden /> {t("delete")}
      </Button>
      {error && <p role="alert" className="text-sm text-danger">{t("inRecipe")}</p>}
    </>
  );
}
