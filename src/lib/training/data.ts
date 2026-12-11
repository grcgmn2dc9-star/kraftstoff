import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getLocale } from "next-intl/server";
import {
  isoWeekdayBerlin,
  setVolumeKg,
  type EffortScale,
  type Equipment,
  type ExerciseType,
  type Muscle,
  type ScheduleMode,
  type SetType,
} from "./constants";

export type Exercise = {
  id: string;
  owner_id: string | null;
  name: string;
  type: ExerciseType;
  equipment: Equipment;
  muscle_primary: Muscle;
  muscles_secondary: Muscle[];
  /** Englischer Name (nur Standardübungen); `name` ist bereits lokalisiert. */
  name_en?: string | null;
};

export type Plan = {
  id: string;
  name: string;
  schedule_mode: ScheduleMode;
  is_active: boolean;
};

export type PlanExercise = {
  id: string;
  exercise_id: string;
  position: number;
  superset_group: number | null;
  target_sets: number;
  reps_min: number | null;
  reps_max: number | null;
  rest_seconds: number;
  notes: string | null;
  exercise: Exercise;
};

export type PlanDay = {
  id: string;
  plan_id: string;
  name: string;
  weekday: number | null;
  position: number;
  exercises: PlanExercise[];
};

export type WorkoutSet = {
  id: string;
  workout_exercise_id: string;
  position: number;
  set_type: SetType;
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  duration_s: number | null;
  distance_m: number | null;
  completed: boolean;
};

export type WorkoutExercise = {
  id: string;
  exercise_id: string;
  position: number;
  superset_group: number | null;
  rest_seconds: number;
  notes: string | null;
  exercise: Exercise;
  sets: WorkoutSet[];
};

export type Workout = {
  id: string;
  name: string;
  plan_id: string | null;
  plan_day_id: string | null;
  started_at: string;
  finished_at: string | null;
  notes: string | null;
  exercises: WorkoutExercise[];
};

export type LastSet = {
  exercise_id: string;
  started_at: string;
  set_position: number;
  set_type: SetType;
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  duration_s: number | null;
  distance_m: number | null;
};

const EXERCISE_COLS = "id, owner_id, name, name_en, type, equipment, muscle_primary, muscles_secondary";

/** Ersetzt `name` durch den englischen Namen, wenn die Oberfläche Englisch ist. */
export function localizeExercise<T extends { name: string; name_en?: string | null }>(ex: T, locale: string): T {
  return locale === "en" && ex.name_en ? { ...ex, name: ex.name_en } : ex;
}
const SET_COLS =
  "id, workout_exercise_id, position, set_type, reps, weight_kg, rir, duration_s, distance_m, completed";

const n = (v: unknown) => (v == null ? null : Number(v));

function normalizeSet(s: WorkoutSet): WorkoutSet {
  return { ...s, weight_kg: n(s.weight_kg), rir: n(s.rir), distance_m: n(s.distance_m) };
}

/* ------------------------------------------------------------------ */
/* Übungen                                                             */
/* ------------------------------------------------------------------ */

export async function listExercises(opts: { q?: string; muscle?: Muscle } = {}): Promise<Exercise[]> {
  const supabase = await createClient();
  const locale = await getLocale();
  let query = supabase.from("exercises").select(EXERCISE_COLS).order("name").limit(300);
  const q = opts.q?.trim().replace(/[%_,()*\\.]/g, " ").trim();
  if (q) query = query.or(`name.ilike.%${q}%,name_en.ilike.%${q}%`);
  if (opts.muscle) query = query.eq("muscle_primary", opts.muscle);
  const { data } = await query;
  return ((data ?? []) as Exercise[])
    .map((e) => localizeExercise(e, locale))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}

export async function getExercise(id: string): Promise<Exercise | null> {
  const supabase = await createClient();
  const [{ data }, locale] = await Promise.all([
    supabase.from("exercises").select(EXERCISE_COLS).eq("id", id).maybeSingle(),
    getLocale(),
  ]);
  return data ? localizeExercise(data as Exercise, locale) : null;
}

/* ------------------------------------------------------------------ */
/* Pläne                                                               */
/* ------------------------------------------------------------------ */

export async function getPlans(): Promise<Array<Plan & { day_count: number }>> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("plans")
    .select("id, name, schedule_mode, is_active, plan_days(count)")
    .eq("user_id", id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    schedule_mode: p.schedule_mode,
    is_active: p.is_active,
    day_count: (p.plan_days as unknown as Array<{ count: number }>)[0]?.count ?? 0,
  }));
}

export async function getPlanFull(planId: string): Promise<(Plan & { days: PlanDay[] }) | null> {
  const supabase = await createClient();
  const locale = await getLocale();
  const { data } = await supabase
    .from("plans")
    .select(
      `id, name, schedule_mode, is_active,
       plan_days (id, plan_id, name, weekday, position,
         plan_exercises (id, exercise_id, position, superset_group, target_sets, reps_min, reps_max,
           rest_seconds, notes, exercise:exercises (${EXERCISE_COLS})))`,
    )
    .eq("id", planId)
    .maybeSingle();
  if (!data) return null;
  const days = ((data.plan_days ?? []) as unknown as Array<PlanDay & { plan_exercises: PlanExercise[] }>)
    .map(({ plan_exercises, ...d }) => ({
      ...d,
      exercises: [...(plan_exercises ?? [])]
        .map((pe) => ({ ...pe, exercise: localizeExercise(pe.exercise, locale) }))
        .sort((a, b) => a.position - b.position),
    }))
    .sort((a, b) => a.position - b.position);
  return {
    id: data.id,
    name: data.name,
    schedule_mode: data.schedule_mode,
    is_active: data.is_active,
    days,
  };
}

/** Vorschlag für das nächste Training aus dem aktiven Plan. */
export async function getNextSuggestion(): Promise<{ plan: Plan & { days: PlanDay[] }; day: PlanDay; reason: "today" | "next" | "rotation" } | null> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data: active } = await supabase
    .from("plans")
    .select("id")
    .eq("user_id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (!active) return null;
  const plan = await getPlanFull(active.id);
  if (!plan || plan.days.length === 0) return null;

  if (plan.schedule_mode === "weekdays") {
    const today = isoWeekdayBerlin();
    const withDay = plan.days.filter((d) => d.weekday != null);
    if (withDay.length > 0) {
      const todayDay = withDay.find((d) => d.weekday === today);
      if (todayDay) return { plan, day: todayDay, reason: "today" };
      const next = [...withDay].sort(
        (a, b) => ((a.weekday! - today + 7) % 7) - ((b.weekday! - today + 7) % 7),
      )[0];
      return { plan, day: next, reason: "next" };
    }
  }

  // Rotation: Einheit nach der zuletzt trainierten
  const { data: last } = await supabase
    .from("workouts")
    .select("plan_day_id")
    .eq("user_id", id)
    .eq("plan_id", plan.id)
    .not("finished_at", "is", null)
    .not("plan_day_id", "is", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastIndex = plan.days.findIndex((d) => d.id === last?.plan_day_id);
  const day = plan.days[(lastIndex + 1) % plan.days.length];
  return { plan, day, reason: "rotation" };
}

/* ------------------------------------------------------------------ */
/* Trainings                                                           */
/* ------------------------------------------------------------------ */

/** Abgeschlossene Trainings seit Montag dieser Woche (Europe/Berlin). */
export async function getWorkoutsThisWeek(today: string): Promise<number> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (isoWeekdayBerlin() - 1));
  const monday = d.toISOString().slice(0, 10);
  // Einen Tag Puffer für die Zeitzone, danach exakt nach Berliner Datum filtern
  const from = new Date(`${monday}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 1);
  const { data } = await supabase
    .from("workouts")
    .select("started_at")
    .eq("user_id", id)
    .not("finished_at", "is", null)
    .gte("started_at", from.toISOString());
  const berlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" });
  return (data ?? []).filter((w) => berlin.format(new Date(w.started_at)) >= monday).length;
}

export async function getRunningWorkout(): Promise<{ id: string; name: string; started_at: string } | null> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("workouts")
    .select("id, name, started_at")
    .eq("user_id", id)
    .is("finished_at", null)
    .maybeSingle();
  return data;
}

export async function getWorkoutFull(workoutId: string): Promise<Workout | null> {
  const supabase = await createClient();
  const locale = await getLocale();
  const { data } = await supabase
    .from("workouts")
    .select(
      `id, name, plan_id, plan_day_id, started_at, finished_at, notes,
       workout_exercises (id, exercise_id, position, superset_group, rest_seconds, notes,
         exercise:exercises (${EXERCISE_COLS}),
         workout_sets (${SET_COLS}))`,
    )
    .eq("id", workoutId)
    .maybeSingle();
  if (!data) return null;
  const exercises = ((data.workout_exercises ?? []) as unknown as Array<
    WorkoutExercise & { workout_sets: WorkoutSet[] }
  >)
    .map(({ workout_sets, ...we }) => ({
      ...we,
      exercise: localizeExercise(we.exercise, locale),
      sets: (workout_sets ?? []).map(normalizeSet).sort((a, b) => a.position - b.position),
    }))
    .sort((a, b) => a.position - b.position);
  const { workout_exercises: _omit, ...rest } = data;
  void _omit;
  return { ...rest, exercises } as Workout;
}

export async function getLastSets(exerciseIds: string[], excludeWorkoutId?: string) {
  if (exerciseIds.length === 0) return new Map<string, LastSet[]>();
  const supabase = await createClient();
  const { data } = await supabase.rpc("last_sets", {
    p_exercise_ids: exerciseIds,
    p_exclude_workout: excludeWorkoutId ?? null,
  });
  const map = new Map<string, LastSet[]>();
  for (const r of (data ?? []) as LastSet[]) {
    const row = { ...r, weight_kg: n(r.weight_kg), rir: n(r.rir), distance_m: n(r.distance_m) };
    map.set(r.exercise_id, [...(map.get(r.exercise_id) ?? []), row]);
  }
  return map;
}

export type WorkoutSummary = {
  id: string;
  name: string;
  started_at: string;
  finished_at: string;
  sets: number;
  volume_kg: number;
  exercises: number;
};

export function summarize(w: Workout, bodyWeightKg: number | null): Omit<WorkoutSummary, "id" | "name" | "started_at" | "finished_at"> {
  let sets = 0;
  let volume = 0;
  let exercises = 0;
  for (const we of w.exercises) {
    const done = we.sets.filter((s) => s.completed);
    if (done.length) exercises++;
    sets += done.filter((s) => s.set_type !== "warmup").length;
    for (const s of done) volume += setVolumeKg(s, we.exercise.equipment, bodyWeightKg);
  }
  return { sets, volume_kg: Math.round(volume), exercises };
}

export async function getHistory(limit = 20, bodyWeightKg: number | null = null): Promise<WorkoutSummary[]> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("workouts")
    .select(
      `id, name, plan_id, plan_day_id, started_at, finished_at, notes,
       workout_exercises (id, exercise_id, position, superset_group, rest_seconds, notes,
         exercise:exercises (${EXERCISE_COLS}),
         workout_sets (${SET_COLS}))`,
    )
    .eq("user_id", id)
    .not("finished_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((raw) => {
    const w = {
      ...raw,
      exercises: ((raw.workout_exercises ?? []) as unknown as Array<WorkoutExercise & { workout_sets: WorkoutSet[] }>).map(
        ({ workout_sets, ...we }) => ({ ...we, sets: (workout_sets ?? []).map(normalizeSet) }),
      ),
    } as unknown as Workout;
    return {
      id: w.id,
      name: w.name,
      started_at: w.started_at,
      finished_at: w.finished_at!,
      ...summarize(w, bodyWeightKg),
    };
  });
}

export async function getEffortScale(): Promise<EffortScale> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("effort_scale").eq("id", id).maybeSingle();
  return data?.effort_scale === "rpe" ? "rpe" : "rir";
}

/** Bestwerte (höchstes Gewicht, geschätztes 1RM nach Epley) je Übung aus Trainings vor `beforeISO`. */
export async function getPreviousBests(exerciseIds: string[], beforeISO: string) {
  const bests = new Map<string, { maxWeight: number; e1rm: number }>();
  if (exerciseIds.length === 0) return bests;
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_exercises")
    .select("exercise_id, workouts!inner(started_at, finished_at), workout_sets(weight_kg, reps, set_type, completed)")
    .eq("user_id", id)
    .in("exercise_id", exerciseIds)
    .lt("workouts.started_at", beforeISO)
    .not("workouts.finished_at", "is", null);
  for (const row of data ?? []) {
    const cur = bests.get(row.exercise_id) ?? { maxWeight: 0, e1rm: 0 };
    for (const s of (row.workout_sets ?? []) as Array<{ weight_kg: unknown; reps: number | null; set_type: string; completed: boolean }>) {
      if (!s.completed || s.set_type === "warmup" || s.weight_kg == null) continue;
      const w = Number(s.weight_kg);
      cur.maxWeight = Math.max(cur.maxWeight, w);
      if (s.reps) cur.e1rm = Math.max(cur.e1rm, estimate1rm(w, s.reps));
    }
    bests.set(row.exercise_id, cur);
  }
  return bests;
}

/** Epley-Formel; bei 1 Wiederholung = Gewicht. Über 12 Wdh. ungenau → nicht gewertet. */
export function estimate1rm(weight: number, reps: number) {
  if (reps <= 0 || reps > 12) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}

/** Ziel-Wiederholungen je Übung aus dem Plan-Tag (obere Grenze, sonst untere). */
export async function getPlanDayTargets(planDayId: string | null): Promise<Record<string, number>> {
  if (!planDayId) return {};
  const supabase = await createClient();
  const { data } = await supabase
    .from("plan_exercises")
    .select("exercise_id, reps_min, reps_max")
    .eq("plan_day_id", planDayId);
  const out: Record<string, number> = {};
  for (const r of data ?? []) {
    const target = r.reps_max ?? r.reps_min;
    if (target) out[r.exercise_id] = target;
  }
  return out;
}
