/** Reine Hilfsfunktionen und Konstanten fürs Training (Client + Server). */

export const MUSCLES = [
  "chest", "back", "shoulders", "biceps", "triceps", "forearms", "abs",
  "quads", "hamstrings", "glutes", "calves", "full_body", "cardio",
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT = [
  "barbell", "dumbbell", "machine", "cable", "bodyweight", "kettlebell", "band", "other",
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EXERCISE_TYPES = ["strength", "cardio"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const SET_TYPES = ["normal", "warmup", "drop", "failure"] as const;
export type SetType = (typeof SET_TYPES)[number];

export const SCHEDULE_MODES = ["rotation", "weekdays"] as const;
export type ScheduleMode = (typeof SCHEDULE_MODES)[number];

export const EFFORT_SCALES = ["rir", "rpe"] as const;
export type EffortScale = (typeof EFFORT_SCALES)[number];

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const; // ISO: 1 = Montag

export const DEFAULT_REST_SECONDS = 90;

export const isIn = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

/* ------------------------------------------------------------------ */
/* Anstrengung: gespeichert wird RIR, angezeigt je nach Einstellung    */
/* ------------------------------------------------------------------ */

export function rirToDisplay(rir: number | null, scale: EffortScale): number | null {
  if (rir == null) return null;
  return scale === "rir" ? rir : Math.max(1, 10 - rir);
}

export function displayToRir(value: number | null, scale: EffortScale): number | null {
  if (value == null) return null;
  const rir = scale === "rir" ? value : 10 - value;
  return Math.min(10, Math.max(0, Math.round(rir * 2) / 2));
}

/* ------------------------------------------------------------------ */
/* Volumen                                                             */
/* ------------------------------------------------------------------ */

/** Effektives Gewicht für die Volumenberechnung:
 *  Kurzhantel → ×2 (eingetragen wird eine Hantel),
 *  Körpergewicht → Körpergewicht + Zusatzgewicht. */
export function effectiveLoadKg(
  weightKg: number | null,
  equipment: Equipment,
  bodyWeightKg: number | null,
): number {
  const w = weightKg ?? 0;
  if (equipment === "dumbbell") return w * 2;
  if (equipment === "bodyweight") return (bodyWeightKg ?? 0) + w;
  return w;
}

export type VolumeSet = {
  reps: number | null;
  weight_kg: number | null;
  set_type: SetType;
  completed: boolean;
};

export function setVolumeKg(s: VolumeSet, equipment: Equipment, bodyWeightKg: number | null) {
  if (!s.completed || s.set_type === "warmup" || !s.reps) return 0;
  return s.reps * effectiveLoadKg(s.weight_kg, equipment, bodyWeightKg);
}

/* ------------------------------------------------------------------ */
/* Zeit                                                                */
/* ------------------------------------------------------------------ */

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/** ISO-Wochentag (1 = Montag) in Europe/Berlin. */
export function isoWeekdayBerlin(date = new Date()): number {
  const short = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Berlin" }).format(date);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(short) + 1;
}
