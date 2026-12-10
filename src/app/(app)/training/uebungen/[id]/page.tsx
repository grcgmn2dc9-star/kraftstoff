import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { ExerciseForm } from "@/components/training/exercise-form";
import { getExercise } from "@/lib/training/data";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("exercise");

export default async function ExercisePage({ params }: PageProps<"/training/uebungen/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [exercise, t, tl] = await Promise.all([
    getExercise(id),
    getTranslations("training"),
    getTranslations("training.exerciseList"),
  ]);
  if (!exercise) notFound();

  return (
    <div className="flex flex-col gap-4">
      <BackLink href="/training/uebungen" />
      <h1 className="text-2xl font-bold tracking-tight">{exercise.owner_id ? tl("editTitle") : exercise.name}</h1>
      <Card>
        {exercise.owner_id ? (
          <ExerciseForm exercise={exercise} back="/training/uebungen" />
        ) : (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">{tl("type")}</dt><dd>{t(`types.${exercise.type}`)}</dd>
            <dt className="text-muted">{tl("equipment")}</dt><dd>{t(`equipment.${exercise.equipment}`)}</dd>
            <dt className="text-muted">{tl("musclePrimary")}</dt><dd>{t(`muscles.${exercise.muscle_primary}`)}</dd>
            {exercise.muscles_secondary.length > 0 && (
              <>
                <dt className="text-muted">{tl("musclesSecondaryShort")}</dt>
                <dd>{exercise.muscles_secondary.map((m) => t(`muscles.${m}`)).join(", ")}</dd>
              </>
            )}
            <dd className="col-span-2 pt-2 text-xs text-muted">{tl("standard")}</dd>
          </dl>
        )}
      </Card>
    </div>
  );
}
