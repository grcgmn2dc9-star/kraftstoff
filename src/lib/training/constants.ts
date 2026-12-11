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

/* ------------------------------------------------------------------ */
/* Steigerungsvorschlag                                                */
/* ------------------------------------------------------------------ */

/** Sinnvolle Steigerung je Gerät, in der Anzeige-Einheit. */
const INCREMENTS: Partial<Record<Equipment, { kg: number; lbs: number }>> = {
  barbell: { kg: 2.5, lbs: 5 },
  machine: { kg: 2.5, lbs: 5 },
  cable: { kg: 2.5, lbs: 5 },
  dumbbell: { kg: 2, lbs: 5 },
  kettlebell: { kg: 4, lbs: 8 },
};

export type ProgressionInput = {
  set_type: SetType;
  reps: number | null;
  weight_kg: number | null;
};

/**
 * Wurden beim letzten Mal in allen Arbeitssätzen (ohne Aufwärmen/Drop) die
 * Ziel-Wiederholungen geschafft, wird das schwerste Gewicht + eine Stufe vorgeschlagen.
 * Ergebnis in kg, oder null, wenn es keinen Vorschlag gibt.
 */
export function progressionSuggestion(
  last: ProgressionInput[],
  targetReps: number | null | undefined,
  equipment: Equipment,
  unit: "kg" | "lbs",
): { weightKg: number; fromKg: number; reps: number } | null {
  const inc = INCREMENTS[equipment]?.[unit];
  if (!inc || !targetReps || targetReps < 1) return null;
  const work = last.filter((s) => (s.set_type === "normal" || s.set_type === "failure") && s.weight_kg != null && s.weight_kg > 0);
  if (work.length === 0) return null;
  const top = Math.max(...work.map((s) => s.weight_kg!));
  if (!work.every((s) => s.reps != null && s.reps >= targetReps)) return null;
  const KG_PER_LB = 0.45359237;
  const topInUnit = unit === "kg" ? top : top / KG_PER_LB;
  const next = Math.round((topInUnit + inc) / (inc / 2)) * (inc / 2);
  const weightKg = Math.round((unit === "kg" ? next : next * KG_PER_LB) * 100) / 100;
  return { weightKg, fromKg: top, reps: targetReps };
}

/* ------------------------------------------------------------------ */
/* Scheiben-Rechner                                                    */
/* ------------------------------------------------------------------ */

export const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lbs: [45, 35, 25, 10, 5, 2.5] } as const;
export const BARS = { kg: [20, 15, 10], lbs: [45, 35, 25] } as const;

/** Scheiben pro Seite (gierig, größte zuerst). `rest` = was sich nicht exakt legen lässt (pro Seite). */
export function platesPerSide(total: number, bar: number, plates: readonly number[]): { plates: number[]; rest: number } {
  let side = Math.round(((total - bar) / 2) * 1000) / 1000;
  if (!(side > 0)) return { plates: [], rest: Math.max(0, side) };
  const out: number[] = [];
  for (const p of plates) {
    while (side + 1e-9 >= p && out.length < 30) {
      out.push(p);
      side = Math.round((side - p) * 1000) / 1000;
    }
  }
  return { plates: out, rest: side };
}
