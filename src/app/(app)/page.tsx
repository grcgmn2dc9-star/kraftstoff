import { getTranslations } from "next-intl/server";
import { Dumbbell, Utensils } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/session";

export default async function HomePage() {
  const [{ profile }, t] = await Promise.all([getCurrentUser(), getTranslations("home")]);
  const name = profile?.display_name;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">
        {name ? t("greeting", { name }) : t("greetingAnon")}
      </h1>

      <Card className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Utensils size={22} aria-hidden />
        </span>
        <div>
          <p className="font-semibold">{t("nutritionToday")}</p>
          <p className="text-sm text-muted">{t("comingStage", { stage: 1 })}</p>
        </div>
      </Card>

      <Card className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Dumbbell size={22} aria-hidden />
        </span>
        <div>
          <p className="font-semibold">{t("nextWorkout")}</p>
          <p className="text-sm text-muted">{t("comingStage", { stage: 2 })}</p>
        </div>
      </Card>
    </div>
  );
}
