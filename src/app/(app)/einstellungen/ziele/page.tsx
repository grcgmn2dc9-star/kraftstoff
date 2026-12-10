import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getBodyProfile, getGoalsFor, getLatestWeightKg } from "@/lib/nutrition/data";
import { kgToUnit, round, todayISO } from "@/lib/nutrition/calc";
import { GoalsForm } from "./goals-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("goals");

export default async function GoalsPage() {
  const [{ profile }, body, weightKg, goals, t] = await Promise.all([
    getCurrentUser(),
    getBodyProfile(),
    getLatestWeightKg(),
    getGoalsFor(todayISO()),
    getTranslations("goals"),
  ]);
  const unit = profile?.weight_unit ?? "kg";

  return (
    <>
      <BackLink href="/einstellungen" />
      <PageHeader title={t("title")} />
      <GoalsForm
        unit={unit}
        goals={goals}
        mode={profile?.goals_mode ?? "auto"}
        initial={{
          sex: body?.sex ?? "",
          birth_date: body?.birth_date ?? "",
          height_cm: body?.height_cm != null ? String(body.height_cm) : "",
          weight: weightKg != null ? String(round(kgToUnit(weightKg, unit), 1)) : "",
          activity_level: body?.activity_level ?? "",
          goal: body?.goal ?? "",
        }}
      />
    </>
  );
}
