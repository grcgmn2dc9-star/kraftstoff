import { notFound, redirect } from "next/navigation";
import { WorkoutSession } from "@/components/training/workout-session";
import { getCurrentUser } from "@/lib/auth/session";
import { getLastSets, getPlanDayTargets, getWorkoutFull } from "@/lib/training/data";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("session");

export default async function SessionPage({ params }: PageProps<"/training/session/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ profile }, workout] = await Promise.all([getCurrentUser(), getWorkoutFull(id)]);
  if (!workout) notFound();
  if (workout.finished_at) redirect(`/training/verlauf/${id}`);

  const [last, targets] = await Promise.all([
    getLastSets([...new Set(workout.exercises.map((e) => e.exercise_id))], id),
    getPlanDayTargets(workout.plan_day_id),
  ]);
  const lastSets = Object.fromEntries(last);
  // Neu mounten, wenn Übungen hinzukommen (z. B. nach der Übungsauswahl)
  const key = workout.exercises.map((e) => e.id).join(",");

  return (
    <WorkoutSession
      key={key}
      workout={workout}
      lastSets={lastSets}
      targets={targets}
      unit={profile?.weight_unit ?? "kg"}
      scale={profile?.effort_scale ?? "rir"}
    />
  );
}
