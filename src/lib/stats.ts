import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getLocale } from "next-intl/server";
import type { Equipment, ExerciseType, Muscle } from "@/lib/training/constants";
import { EMPTY_STATS, type AchievementStats } from "@/lib/achievements";

const n = (v: unknown) => (v == null ? null : Number(v));

export type PersonalRecord = {
  exercise_id: string;
  name: string;
  equipment: Equipment;
  type: ExerciseType;
  max_weight: number | null;
  max_weight_day: string | null;
  best_e1rm: number | null;
  best_e1rm_day: string | null;
  max_reps: number | null;
  max_reps_day: string | null;
  workouts: number;
  last_day: string;
};

export async function getPersonalRecords(): Promise<PersonalRecord[]> {
  const supabase = await createClient();
  const [{ data }, locale] = await Promise.all([supabase.rpc("personal_records"), getLocale()]);
  const rows = (data ?? []) as PersonalRecord[];
  // Standardübungen auf Englisch benennen (die SQL-Funktion liefert nur den deutschen Namen)
  const en = new Map<string, string>();
  if (locale === "en" && rows.length) {
    const { data: names } = await supabase
      .from("exercises")
      .select("id, name_en")
      .in("id", rows.map((r) => r.exercise_id))
      .not("name_en", "is", null);
    for (const x of names ?? []) en.set(x.id, x.name_en as string);
  }
  return rows.map((r) => ({
    ...r,
    name: en.get(r.exercise_id) ?? r.name,
    max_weight: n(r.max_weight),
    best_e1rm: n(r.best_e1rm),
  }));
}

export type ProgressPoint = {
  workout_id: string;
  day: string;
  max_weight: number | null;
  best_e1rm: number | null;
  max_reps: number | null;
  volume: number;
  sets: number;
};

export async function getExerciseProgress(exerciseId: string): Promise<ProgressPoint[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("exercise_progress", { p_exercise_id: exerciseId });
  return ((data ?? []) as ProgressPoint[]).map((r) => ({
    ...r,
    max_weight: n(r.max_weight),
    best_e1rm: n(r.best_e1rm),
    volume: Number(r.volume),
  }));
}

export type WeekMuscle = { week_start: string; muscle: Muscle; sets: number };

export async function getMuscleSetsByWeek(weeks = 8): Promise<WeekMuscle[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("muscle_sets_by_week", { p_weeks: weeks });
  return ((data ?? []) as WeekMuscle[]).map((r) => ({ ...r, sets: Number(r.sets) }));
}

/** Montage der letzten `weeks` Wochen (Europe/Berlin), älteste zuerst. */
export function lastWeekStarts(today: string, weeks = 8): string[] {
  const d = new Date(`${today}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Montag
  d.setUTCDate(d.getUTCDate() - dow);
  const out: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const w = new Date(d);
    w.setUTCDate(d.getUTCDate() - i * 7);
    out.push(w.toISOString().slice(0, 10));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Ernährung pro Tag + Serien/Erfolge                                  */
/* ------------------------------------------------------------------ */

export type DayNutrition = {
  date: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  entries: number;
  goal_kcal: number | null;
  goal_protein: number | null;
};

export async function getDailyNutrition(from: string, to: string): Promise<DayNutrition[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("daily_nutrition", { p_from: from, p_to: to });
  return ((data ?? []) as DayNutrition[]).map((r) => ({
    date: r.date,
    kcal: Number(r.kcal),
    protein: Number(r.protein),
    carbs: Number(r.carbs),
    fat: Number(r.fat),
    entries: Number(r.entries),
    goal_kcal: n(r.goal_kcal),
    goal_protein: n(r.goal_protein),
  }));
}

export async function getAchievementStats(today: string): Promise<AchievementStats> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("achievement_stats", { p_today: today });
  return { ...EMPTY_STATS, ...((data ?? {}) as Partial<AchievementStats>) };
}
