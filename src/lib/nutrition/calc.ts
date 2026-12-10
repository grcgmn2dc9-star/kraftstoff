/** Reine Rechenfunktionen (ohne Server-/Browser-Abhängigkeiten). */

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];
export const isMeal = (v: unknown): v is Meal =>
  typeof v === "string" && (MEALS as readonly string[]).includes(v);

export const SEXES = ["male", "female", "diverse"] as const;
export type Sex = (typeof SEXES)[number];
export const ACTIVITY_LEVELS = ["sedentary", "light", "moderate", "active", "very_active"] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export const BODY_GOALS = ["lose", "maintain", "gain"] as const;
export type BodyGoal = (typeof BODY_GOALS)[number];

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };
export type Goals = { kcal: number; protein_g: number; carbs_g: number; fat_g: number };

/* ------------------------------------------------------------------ */
/* Zahlen                                                              */
/* ------------------------------------------------------------------ */

/** Akzeptiert "12,5" und "12.5". Gibt null bei leer/ungültig zurück. */
export function parseDecimal(input: FormDataEntryValue | string | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).trim().replace(/\s/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const round = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export const KG_PER_LB = 0.45359237;
export const kgToUnit = (kg: number, unit: "kg" | "lbs") => (unit === "kg" ? kg : kg / KG_PER_LB);
export const unitToKg = (v: number, unit: "kg" | "lbs") => (unit === "kg" ? v : v * KG_PER_LB);

/* ------------------------------------------------------------------ */
/* Nährwerte                                                           */
/* ------------------------------------------------------------------ */

/** Nährwerte für eine Menge in Gramm aus Werten pro 100 g. */
export function scaleMacros(per100: Macros, amountG: number): Macros {
  const f = amountG / 100;
  return {
    kcal: round(per100.kcal * f, 1),
    protein: round(per100.protein * f, 1),
    carbs: round(per100.carbs * f, 1),
    fat: round(per100.fat * f, 1),
  };
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (acc, m) => ({
      kcal: acc.kcal + Number(m.kcal),
      protein: acc.protein + Number(m.protein),
      carbs: acc.carbs + Number(m.carbs),
      fat: acc.fat + Number(m.fat),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/* ------------------------------------------------------------------ */
/* Zielberechnung                                                      */
/* ------------------------------------------------------------------ */

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export function ageFrom(birthDate: string, today = new Date()): number {
  const b = new Date(birthDate);
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return age;
}

export type BodyData = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: BodyGoal;
};

/** Grundumsatz nach Mifflin-St Jeor. „Divers“ nutzt den Mittelwert. */
export function bmr({ sex, age, heightCm, weightKg }: BodyData): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const offset = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  return base + offset;
}

export function tdee(d: BodyData): number {
  return bmr(d) * ACTIVITY_FACTOR[d.activity];
}

/**
 * Zielvorschlag:
 * - Diät: −20 % (max. −750 kcal), Aufbau: +10 % (max. +400 kcal)
 * - Protein: 2,0 g/kg (Diät) bzw. 1,8 g/kg
 * - Fett: 25 % der Kalorien (mind. 0,6 g/kg)
 * - Kohlenhydrate: Rest
 */
export function suggestGoals(d: BodyData): Goals {
  const maintenance = tdee(d);
  let kcal = maintenance;
  if (d.goal === "lose") kcal = maintenance - Math.min(maintenance * 0.2, 750);
  if (d.goal === "gain") kcal = maintenance + Math.min(maintenance * 0.1, 400);
  kcal = Math.max(1200, Math.round(kcal / 10) * 10);

  const protein = Math.round(d.weightKg * (d.goal === "lose" ? 2.0 : 1.8));
  const fat = Math.round(Math.max((kcal * 0.25) / 9, d.weightKg * 0.6));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein_g: protein, carbs_g: carbs, fat_g: fat };
}

/* ------------------------------------------------------------------ */
/* Datum (Europe/Berlin)                                               */
/* ------------------------------------------------------------------ */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function todayISO(timeZone = "Europe/Berlin"): string {
  // en-CA liefert YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

export function parseISODate(v: unknown): string | null {
  if (typeof v !== "string" || !ISO_DATE.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : v;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* Automatische Tagesziele                                             */
/* ------------------------------------------------------------------ */

export type GoalsMode = "auto" | "manual";

export type BodyInput = {
  sex?: string | null;
  birth_date?: string | null;
  height_cm?: number | null;
  activity_level?: string | null;
  goal?: string | null;
};

/** Tagesziele aus Körperdaten – `null`, solange etwas fehlt oder unplausibel ist. */
export function goalsFromBody(b: BodyInput | null | undefined, weightKg: number | null | undefined): Goals | null {
  if (!b || !weightKg || !b.height_cm || !b.birth_date) return null;
  if (!(SEXES as readonly string[]).includes(b.sex ?? "")) return null;
  if (!(ACTIVITY_LEVELS as readonly string[]).includes(b.activity_level ?? "")) return null;
  if (!(BODY_GOALS as readonly string[]).includes(b.goal ?? "")) return null;
  const age = ageFrom(b.birth_date);
  if (!(age >= 14 && age <= 110)) return null;
  return suggestGoals({
    sex: b.sex as Sex,
    age,
    heightCm: b.height_cm,
    weightKg,
    activity: b.activity_level as ActivityLevel,
    goal: b.goal as BodyGoal,
  });
}

/** Lohnt sich eine Nachfrage? Kleine Schwankungen (z. B. ±0,5 kg) lösen keine aus. */
export function goalsChangedNoticeably(current: Goals | null, next: Goals): boolean {
  if (!current) return true;
  return Math.abs(current.kcal - next.kcal) >= 50 || Math.abs(current.protein_g - next.protein_g) >= 5;
}
