import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { ExerciseForm } from "@/components/training/exercise-form";

export const metadata: Metadata = { title: "Eigene Übung" };

export default async function NewExercisePage({ searchParams }: PageProps<"/training/uebungen/neu">) {
  const { zurueck } = await searchParams;
  const back = typeof zurueck === "string" && zurueck.startsWith("/training") ? zurueck : "/training/uebungen";
  const t = await getTranslations("training.exerciseList");
  return (
    <div className="flex flex-col gap-4">
      <BackLink href={back} />
      <h1 className="text-2xl font-bold tracking-tight">{t("newTitle")}</h1>
      <Card>
        <ExerciseForm back={back} />
      </Card>
    </div>
  );
}
