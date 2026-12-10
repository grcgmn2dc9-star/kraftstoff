"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteFood } from "@/app/(app)/ernaehrung/actions";

export function DeleteFoodButton({ foodId, back }: { foodId: string; back: string }) {
  const t = useTranslations("food");
  const [pending, start] = useTransition();
  return (
    <Button type="button" variant="danger" disabled={pending}
      onClick={() => { if (confirm(t("deleteConfirm"))) start(() => deleteFood(foodId, back)); }}>
      <Trash2 size={18} aria-hidden /> {t("delete")}
    </Button>
  );
}
