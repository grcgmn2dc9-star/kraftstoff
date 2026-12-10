import { getTranslations } from "next-intl/server";
import { Hammer } from "lucide-react";
import { Card } from "@/components/ui/card";

export async function Placeholder({ stage }: { stage: number }) {
  const t = await getTranslations("placeholder");
  return (
    <Card className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Hammer size={26} aria-hidden />
      </span>
      <p className="text-lg font-semibold">{t("title")}</p>
      <p className="max-w-60 text-sm text-muted">{t("text", { stage })}</p>
    </Card>
  );
}
