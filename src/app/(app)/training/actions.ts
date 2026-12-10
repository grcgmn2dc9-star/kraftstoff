"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  DEFAULT_REST_SECONDS,
  EQUIPMENT,
  EXERCISE_TYPES,
  MUSCLES,
  SCHEDULE_MODES,
  SET_TYPES,
} from "@/lib/training/constants";
import { getLastSets, getPlanFull, getWorkoutFull } from "@/lib/training/data";

const uuid = z.string().uuid();
const ok = { ok: true as const };
const fail = { ok: false as const };
type Result = { ok: boolean };

const planUrl = (id: string) => `/training/plaene/${id}`;
const sessionUrl = (id: string) => `/training/session/${id}`;

/* ================================================================== */
/* Pläne                                                               */
/* ================================================================== */

export async function createPlan(formData: FormData) {
  const parsed = z
    .object({ name: z.string().trim().min(1).max(60), schedule_mode: z.enum(SCHEDULE_MODES) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();

  // Erster Plan wird automatisch aktiv
  const { count } = await supabase.from("plans").select("id", { count: "exact", head: true }).eq("user_id", userId);
  const { data, error } = await supabase
    .from("plans")
    .insert({ user_id: userId, ...parsed.data, is_active: (count ?? 0) === 0 })
    .select("id")
    .single();
  if (error || !data) return;
  revalidatePath("/training", "layout");
  redirect(planUrl(data.id));
}

export async function updatePlan(planId: string, values: { name?: string; schedule_mode?: string }): Promise<Result> {
  const parsed = z
    .object({ name: z.string().trim().min(1).max(60).optional(), schedule_mode: z.enum(SCHEDULE_MODES).optional() })
    .safeParse(values);
  if (!uuid.safeParse(planId).success || !parsed.success) return fail;
  const supabase = await createClient();
  const { error } = await supabase.from("plans").update(parsed.data).eq("id", planId);
  revalidatePath("/training", "layout");
  return error ? fail : ok;
}

export async function setActivePlan(planId: string, active: boolean): Promise<Result> {
  if (!uuid.safeParse(planId).success) return fail;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  if (active) {
    await supabase.from("plans").update({ is_active: false }).eq("user_id", userId).eq("is_active", true);
  }
  const { error } = await supabase.from("plans").update({ is_active: active }).eq("id", planId);
  revalidatePath("/training", "layout");
  return error ? fail : ok;
}

export async function duplicatePlan(planId: string) {
  if (!uuid.safeParse(planId).success) return;
  const plan = await getPlanFull(planId);
  if (!plan) return;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { data: copy } = await supabase
    .from("plans")
    .insert({ user_id: userId, name: `${plan.name} ${(await getTranslations("training"))("copySuffix")}`.slice(0, 60), schedule_mode: plan.schedule_mode })
    .select("id")
    .single();
  if (!copy) return;
  for (const day of plan.days) {
    const { data: d } = await supabase
      .from("plan_days")
      .insert({ user_id: userId, plan_id: copy.id, name: day.name, weekday: day.weekday, position: day.position })
      .select("id")
      .single();
    if (!d || day.exercises.length === 0) continue;
    await supabase.from("plan_exercises").insert(
      day.exercises.map((e) => ({
        user_id: userId,
        plan_day_id: d.id,
        exercise_id: e.exercise_id,
        position: e.position,
        superset_group: e.superset_group,
        target_sets: e.target_sets,
        reps_min: e.reps_min,
        reps_max: e.reps_max,
        rest_seconds: e.rest_seconds,
        notes: e.notes,
      })),
    );
  }
  revalidatePath("/training", "layout");
  redirect(planUrl(copy.id));
}

export async function deletePlan(planId: string) {
  if (!uuid.safeParse(planId).success) return;
  const supabase = await createClient();
  await supabase.from("plans").delete().eq("id", planId);
  revalidatePath("/training", "layout");
  redirect("/training");
}

/* ------------------------------------------------------------------ */
/* Einheiten                                                           */
/* ------------------------------------------------------------------ */

export async function addPlanDay(planId: string, name: string): Promise<Result> {
  const parsedName = z.string().trim().min(1).max(60).safeParse(name);
  if (!uuid.safeParse(planId).success || !parsedName.success) return fail;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("plan_days")
    .select("position")
    .eq("plan_id", planId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("plan_days")
    .insert({ user_id: userId, plan_id: planId, name: parsedName.data, position: (last?.position ?? -1) + 1 });
  revalidatePath(planUrl(planId));
  return error ? fail : ok;
}

export async function updatePlanDay(dayId: string, values: { name?: string; weekday?: number | null }): Promise<Result> {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(60).optional(),
      weekday: z.number().int().min(1).max(7).nullable().optional(),
    })
    .safeParse(values);
  if (!uuid.safeParse(dayId).success || !parsed.success) return fail;
  const supabase = await createClient();
  const { error } = await supabase.from("plan_days").update(parsed.data).eq("id", dayId);
  revalidatePath("/training", "layout");
  return error ? fail : ok;
}

export async function deletePlanDay(dayId: string): Promise<Result> {
  if (!uuid.safeParse(dayId).success) return fail;
  const supabase = await createClient();
  const { error } = await supabase.from("plan_days").delete().eq("id", dayId);
  revalidatePath("/training", "layout");
  return error ? fail : ok;
}

/** Tauscht die Position mit dem Nachbarn (dir = -1 hoch, +1 runter). */
async function swapPosition(
  table: "plan_days" | "plan_exercises",
  parentCol: "plan_id" | "plan_day_id",
  id: string,
  dir: -1 | 1,
): Promise<Result> {
  if (!uuid.safeParse(id).success) return fail;
  const supabase = await createClient();
  const { data: row } = await supabase.from(table).select(`id, position, ${parentCol}`).eq("id", id).maybeSingle();
  if (!row) return fail;
  const parentId = (row as Record<string, unknown>)[parentCol] as string;
  const { data: siblings } = await supabase
    .from(table)
    .select("id, position")
    .eq(parentCol, parentId)
    .order("position");
  const list = siblings ?? [];
  const i = list.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return ok;
  // Positionen neu durchnummerieren, dann tauschen
  const reordered = [...list];
  [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  await Promise.all(
    reordered.map((s, idx) => (s.position !== idx || s.id === id || s.id === list[j].id
      ? supabase.from(table).update({ position: idx }).eq("id", s.id)
      : Promise.resolve())),
  );
  revalidatePath("/training", "layout");
  return ok;
}

export async function movePlanDay(dayId: string, dir: -1 | 1) {
  return swapPosition("plan_days", "plan_id", dayId, dir);
}

/* ------------------------------------------------------------------ */
/* Übungen im Plan                                                     */
/* ------------------------------------------------------------------ */

export async function addExerciseToDay(formData: FormData) {
  const dayId = String(formData.get("dayId"));
  const exerciseId = String(formData.get("exerciseId"));
  if (!uuid.safeParse(dayId).success || !uuid.safeParse(exerciseId).success) return;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const [{ data: day }, { data: last }, { data: ex }] = await Promise.all([
    supabase.from("plan_days").select("plan_id").eq("id", dayId).maybeSingle(),
    supabase.from("plan_exercises").select("position").eq("plan_day_id", dayId)
      .order("position", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("exercises").select("type").eq("id", exerciseId).maybeSingle(),
  ]);
  if (!day) return;
  const cardio = ex?.type === "cardio";
  await supabase.from("plan_exercises").insert({
    user_id: userId,
    plan_day_id: dayId,
    exercise_id: exerciseId,
    position: (last?.position ?? -1) + 1,
    target_sets: cardio ? 1 : 3,
    reps_min: cardio ? null : 8,
    reps_max: cardio ? null : 12,
    rest_seconds: cardio ? 0 : DEFAULT_REST_SECONDS,
  });
  revalidatePath("/training", "layout");
  redirect(`${planUrl(day.plan_id)}#tag-${dayId}`);
}

export async function updatePlanExercise(
  id: string,
  values: { target_sets?: number; reps_min?: number | null; reps_max?: number | null; rest_seconds?: number; notes?: string | null },
): Promise<Result> {
  const parsed = z
    .object({
      target_sets: z.number().int().min(1).max(20).optional(),
      reps_min: z.number().int().min(1).max(100).nullable().optional(),
      reps_max: z.number().int().min(1).max(100).nullable().optional(),
      rest_seconds: z.number().int().min(0).max(900).optional(),
      notes: z.string().max(500).nullable().optional(),
    })
    .safeParse(values);
  if (!uuid.safeParse(id).success || !parsed.success) return fail;
  const d = { ...parsed.data };
  if (d.reps_min != null && d.reps_max != null && d.reps_max < d.reps_min) d.reps_max = d.reps_min;
  const supabase = await createClient();
  const { error } = await supabase.from("plan_exercises").update(d).eq("id", id);
  revalidatePath("/training", "layout");
  return error ? fail : ok;
}

export async function movePlanExercise(id: string, dir: -1 | 1) {
  return swapPosition("plan_exercises", "plan_day_id", id, dir);
}

export async function deletePlanExercise(id: string): Promise<Result> {
  if (!uuid.safeParse(id).success) return fail;
  const supabase = await createClient();
  const { error } = await supabase.from("plan_exercises").delete().eq("id", id);
  revalidatePath("/training", "layout");
  return error ? fail : ok;
}

/** Verbindet eine Übung mit der nächsten zu einem Supersatz bzw. löst die Verbindung. */
export async function toggleSupersetWithNext(id: string): Promise<Result> {
  if (!uuid.safeParse(id).success) return fail;
  const supabase = await createClient();
  const { data: row } = await supabase.from("plan_exercises").select("id, plan_day_id").eq("id", id).maybeSingle();
  if (!row) return fail;
  const { data: list } = await supabase
    .from("plan_exercises")
    .select("id, position, superset_group")
    .eq("plan_day_id", row.plan_day_id)
    .order("position");
  const items = list ?? [];
  const i = items.findIndex((x) => x.id === id);
  const cur = items[i];
  const next = items[i + 1];
  if (!cur || !next) return fail;

  const linked = cur.superset_group != null && cur.superset_group === next.superset_group;
  if (linked) {
    // Verbindung lösen: alles ab "next" bekommt eine neue Gruppe (oder keine, wenn allein)
    const group = cur.superset_group!;
    const after = items.slice(i + 1).filter((x) => x.superset_group === group);
    const before = items.slice(0, i + 1).filter((x) => x.superset_group === group);
    const used = new Set(items.map((x) => x.superset_group).filter((g): g is number => g != null));
    let newGroup = 1;
    while (used.has(newGroup)) newGroup++;
    await Promise.all([
      ...after.map((x) => supabase.from("plan_exercises")
        .update({ superset_group: after.length > 1 ? newGroup : null }).eq("id", x.id)),
      ...(before.length === 1 ? [supabase.from("plan_exercises").update({ superset_group: null }).eq("id", cur.id)] : []),
    ]);
  } else {
    const used = new Set(items.map((x) => x.superset_group).filter((g): g is number => g != null));
    let group = cur.superset_group ?? next.superset_group;
    if (group == null) {
      group = 1;
      while (used.has(group)) group++;
    }
    const oldNextGroup = next.superset_group;
    const updates = [cur.id, next.id];
    if (oldNextGroup != null && oldNextGroup !== group) {
      items.filter((x) => x.superset_group === oldNextGroup).forEach((x) => updates.push(x.id));
    }
    await supabase.from("plan_exercises").update({ superset_group: group }).in("id", updates);
  }
  revalidatePath("/training", "layout");
  return ok;
}

/* ================================================================== */
/* Eigene Übungen                                                      */
/* ================================================================== */

export type ExerciseFormState = { error?: string };

export async function saveExercise(_prev: ExerciseFormState, formData: FormData): Promise<ExerciseFormState> {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(80),
      type: z.enum(EXERCISE_TYPES),
      equipment: z.enum(EQUIPMENT),
      muscle_primary: z.enum(MUSCLES),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  const secondary = formData.getAll("muscles_secondary").filter((m): m is (typeof MUSCLES)[number] =>
    (MUSCLES as readonly string[]).includes(String(m)));
  const exerciseId = formData.get("exerciseId");
  const back = String(formData.get("back") ?? "/training/uebungen");
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const row = { ...parsed.data, muscles_secondary: secondary.filter((m) => m !== parsed.data.muscle_primary) };

  const { error } = typeof exerciseId === "string" && uuid.safeParse(exerciseId).success
    ? await supabase.from("exercises").update(row).eq("id", exerciseId).eq("owner_id", userId)
    : await supabase.from("exercises").insert({ ...row, owner_id: userId });
  if (error) return { error: error.code === "23505" ? "duplicate" : "save" };
  revalidatePath("/training", "layout");
  redirect(back.startsWith("/training") ? back : "/training/uebungen");
}

export async function deleteExercise(exerciseId: string): Promise<{ ok: boolean; error?: string }> {
  if (!uuid.safeParse(exerciseId).success) return fail;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("exercises").delete().eq("id", exerciseId).eq("owner_id", userId);
  // 23503: Übung wird in Trainings verwendet → Historie bleibt geschützt
  if (error) return { ok: false, error: error.code === "23503" ? "inUse" : "save" };
  revalidatePath("/training", "layout");
  return ok;
}

/* ================================================================== */
/* Trainings                                                           */
/* ================================================================== */

type NewSet = {
  set_type: (typeof SET_TYPES)[number];
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  duration_s: number | null;
  distance_m: number | null;
};

/** Sätze für eine Übung vorbereiten: Werte vom letzten Mal, sonst Ziele aus dem Plan. */
function prefillSets(
  last: Array<Omit<NewSet, "set_type"> & { set_type: string }> | undefined,
  targetSets: number,
  repsMin: number | null,
): NewSet[] {
  if (last && last.length > 0) {
    const working = last.filter((s) => s.set_type !== "warmup");
    const result: NewSet[] = last.map((s) => ({
      set_type: s.set_type as NewSet["set_type"],
      reps: s.reps,
      weight_kg: s.weight_kg,
      rir: s.rir,
      duration_s: s.duration_s,
      distance_m: s.distance_m,
    }));
    // Plan verlangt mehr Arbeitssätze als letztes Mal → letzten Satz wiederholen
    const template = result[result.length - 1];
    for (let i = working.length; i < targetSets; i++) result.push({ ...template, set_type: "normal" });
    return result;
  }
  return Array.from({ length: targetSets }, () => ({
    set_type: "normal" as const,
    reps: repsMin,
    weight_kg: null,
    rir: null,
    duration_s: null,
    distance_m: null,
  }));
}

export async function startWorkout(formData: FormData) {
  const dayIdRaw = formData.get("planDayId");
  const dayId = typeof dayIdRaw === "string" && uuid.safeParse(dayIdRaw).success ? dayIdRaw : null;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();

  // Bereits ein laufendes Training? Dann dorthin.
  const { data: running } = await supabase
    .from("workouts").select("id").eq("user_id", userId).is("finished_at", null).maybeSingle();
  if (running) redirect(sessionUrl(running.id));

  let planId: string | null = null;
  let name = (await getTranslations("training"))("freeWorkoutName");
  let planExercises: Array<{
    exercise_id: string; superset_group: number | null; target_sets: number;
    reps_min: number | null; rest_seconds: number; position: number;
  }> = [];

  if (dayId) {
    const { data: day } = await supabase
      .from("plan_days")
      .select("id, name, plan_id, plan_exercises (exercise_id, superset_group, target_sets, reps_min, rest_seconds, position)")
      .eq("id", dayId)
      .maybeSingle();
    if (day) {
      planId = day.plan_id;
      name = day.name;
      planExercises = [...(day.plan_exercises ?? [])].sort((a, b) => a.position - b.position);
    }
  }

  const { data: workout, error } = await supabase
    .from("workouts")
    .insert({ user_id: userId, plan_id: planId, plan_day_id: dayId, name })
    .select("id")
    .single();
  if (error || !workout) {
    // Gleichzeitig gestartet → laufendes Training öffnen
    const { data: again } = await supabase
      .from("workouts").select("id").eq("user_id", userId).is("finished_at", null).maybeSingle();
    if (again) redirect(sessionUrl(again.id));
    redirect("/training");
  }

  if (planExercises.length > 0) {
    const last = await getLastSets(planExercises.map((e) => e.exercise_id));
    const { data: wes } = await supabase
      .from("workout_exercises")
      .insert(
        planExercises.map((e, i) => ({
          user_id: userId,
          workout_id: workout.id,
          exercise_id: e.exercise_id,
          position: i,
          superset_group: e.superset_group,
          rest_seconds: e.rest_seconds,
        })),
      )
      .select("id, position");
    const sets = (wes ?? []).flatMap((we) => {
      const pe = planExercises[we.position];
      return prefillSets(last.get(pe.exercise_id), pe.target_sets, pe.reps_min).map((s, idx) => ({
        ...s,
        user_id: userId,
        workout_exercise_id: we.id,
        position: idx,
      }));
    });
    if (sets.length) await supabase.from("workout_sets").insert(sets);
  }

  revalidatePath("/training", "layout");
  redirect(sessionUrl(workout.id));
}

export async function addExerciseToWorkout(formData: FormData) {
  const workoutId = String(formData.get("workoutId"));
  const exerciseId = String(formData.get("exerciseId"));
  if (!uuid.safeParse(workoutId).success || !uuid.safeParse(exerciseId).success) return;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const [{ data: last }, { data: ex }] = await Promise.all([
    supabase.from("workout_exercises").select("position").eq("workout_id", workoutId)
      .order("position", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("exercises").select("type").eq("id", exerciseId).maybeSingle(),
  ]);
  const cardio = ex?.type === "cardio";
  const { data: we } = await supabase
    .from("workout_exercises")
    .insert({
      user_id: userId,
      workout_id: workoutId,
      exercise_id: exerciseId,
      position: (last?.position ?? -1) + 1,
      rest_seconds: cardio ? 0 : DEFAULT_REST_SECONDS,
    })
    .select("id")
    .single();
  if (we) {
    const lastSets = await getLastSets([exerciseId], workoutId);
    const sets = prefillSets(lastSets.get(exerciseId), cardio ? 1 : 3, null).map((s, idx) => ({
      ...s, user_id: userId, workout_exercise_id: we.id, position: idx,
    }));
    await supabase.from("workout_sets").insert(sets);
  }
  revalidatePath(sessionUrl(workoutId));
  redirect(`${sessionUrl(workoutId)}#ex-${we?.id ?? ""}`);
}

export async function removeWorkoutExercise(id: string): Promise<Result> {
  if (!uuid.safeParse(id).success) return fail;
  const supabase = await createClient();
  const { error } = await supabase.from("workout_exercises").delete().eq("id", id);
  return error ? fail : ok;
}

const setValues = z.object({
  set_type: z.enum(SET_TYPES).optional(),
  reps: z.number().int().min(0).max(1000).nullable().optional(),
  weight_kg: z.number().min(-200).max(1000).nullable().optional(),
  rir: z.number().min(0).max(10).nullable().optional(),
  duration_s: z.number().int().min(0).max(86400).nullable().optional(),
  distance_m: z.number().min(0).max(1000000).nullable().optional(),
  completed: z.boolean().optional(),
});

export async function updateSet(setId: string, values: z.input<typeof setValues>): Promise<Result> {
  const parsed = setValues.safeParse(values);
  if (!uuid.safeParse(setId).success || !parsed.success) return fail;
  const d: Record<string, unknown> = { ...parsed.data };
  if (d.weight_kg != null) d.weight_kg = Math.round((d.weight_kg as number) * 100) / 100;
  if (parsed.data.completed !== undefined) d.completed_at = parsed.data.completed ? new Date().toISOString() : null;
  const supabase = await createClient();
  const { error } = await supabase.from("workout_sets").update(d).eq("id", setId);
  return error ? fail : ok;
}

export async function addSet(workoutExerciseId: string): Promise<{ ok: boolean; set?: Record<string, unknown> }> {
  if (!uuid.safeParse(workoutExerciseId).success) return fail;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("workout_sets")
    .select("position, set_type, reps, weight_kg, rir, duration_s, distance_m")
    .eq("workout_exercise_id", workoutExerciseId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("workout_sets")
    .insert({
      user_id: userId,
      workout_exercise_id: workoutExerciseId,
      position: (last?.position ?? -1) + 1,
      set_type: last?.set_type === "warmup" ? "normal" : (last?.set_type ?? "normal"),
      reps: last?.reps ?? null,
      weight_kg: last?.weight_kg ?? null,
      rir: last?.rir ?? null,
      duration_s: last?.duration_s ?? null,
      distance_m: last?.distance_m ?? null,
    })
    .select("id, workout_exercise_id, position, set_type, reps, weight_kg, rir, duration_s, distance_m, completed")
    .single();
  if (error || !data) return fail;
  return { ok: true, set: data };
}

export async function deleteSet(setId: string): Promise<Result> {
  if (!uuid.safeParse(setId).success) return fail;
  const supabase = await createClient();
  const { error } = await supabase.from("workout_sets").delete().eq("id", setId);
  return error ? fail : ok;
}

export async function updateWorkoutNotes(workoutId: string, notes: string): Promise<Result> {
  if (!uuid.safeParse(workoutId).success) return fail;
  const supabase = await createClient();
  const { error } = await supabase
    .from("workouts")
    .update({ notes: notes.trim().slice(0, 2000) || null })
    .eq("id", workoutId);
  return error ? fail : ok;
}

export async function updateWorkoutExerciseNotes(id: string, notes: string): Promise<Result> {
  if (!uuid.safeParse(id).success) return fail;
  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_exercises")
    .update({ notes: notes.trim().slice(0, 500) || null })
    .eq("id", id);
  return error ? fail : ok;
}

/** Training abschließen: nicht abgehakte Sätze und leere Übungen werden entfernt. */
export async function finishWorkout(workoutId: string) {
  if (!uuid.safeParse(workoutId).success) return;
  const w = await getWorkoutFull(workoutId);
  if (!w || w.finished_at) redirect("/training");
  const supabase = await createClient();

  const openSetIds = w.exercises.flatMap((e) => e.sets.filter((s) => !s.completed).map((s) => s.id));
  const emptyExerciseIds = w.exercises.filter((e) => !e.sets.some((s) => s.completed)).map((e) => e.id);
  if (openSetIds.length) await supabase.from("workout_sets").delete().in("id", openSetIds);
  if (emptyExerciseIds.length) await supabase.from("workout_exercises").delete().in("id", emptyExerciseIds);

  if (emptyExerciseIds.length === w.exercises.length) {
    // Nichts erledigt → Training verwerfen
    await supabase.from("workouts").delete().eq("id", workoutId);
    revalidatePath("/", "layout");
    redirect("/training");
  }

  await supabase.from("workouts").update({ finished_at: new Date().toISOString() }).eq("id", workoutId);
  revalidatePath("/", "layout");
  redirect(`/training/verlauf/${workoutId}?neu=1`);
}

export async function discardWorkout(workoutId: string) {
  if (!uuid.safeParse(workoutId).success) return;
  const supabase = await createClient();
  await supabase.from("workouts").delete().eq("id", workoutId);
  revalidatePath("/", "layout");
  redirect("/training");
}

export async function deleteWorkout(workoutId: string) {
  return discardWorkout(workoutId);
}
