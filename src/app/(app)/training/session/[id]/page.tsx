import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { WorkoutSession } from "@/components/training/workout-session";
import { getCurrentUser } from "@/lib/auth/session";
import { getLastSets, getWorkoutFull } from "@/lib/training/data";

export const metadata: Metadata = { title: "Training läuft" };

export default async function SessionPage({ params }: PageProps<"/training/session/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ profile }, workout] = await Promise.all([getCurrentUser(), getWorkoutFull(id)]);
  if (!workout) notFound();
  if (workout.finished_at) redirect(`/training/verlauf/${id}`);

  const last = await getLastSets([...new Set(workout.exercises.map((e) => e.exercise_id))], id);
  const lastSets = Object.fromEntries(last);
  // Neu mounten, wenn Übungen hinzukommen (z. B. nach der Übungsauswahl)
  const key = workout.exercises.map((e) => e.id).join(",");

  return (
    <WorkoutSession
      key={key}
      workout={workout}
      lastSets={lastSets}
      unit={profile?.weight_unit ?? "kg"}
      scale={profile?.effort_scale ?? "rir"}
    />
  );
}
