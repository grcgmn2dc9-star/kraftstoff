"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  ACTIVITY_LEVELS,
  BODY_GOALS,
  SEXES,
  parseDecimal,
  round,
  todayISO,
  unitToKg,
} from "@/lib/nutrition/calc";

export type GoalsFormState = { ok?: boolean; error?: string };

const decimal = (min: number, max: number) =>
  z.preprocess((v) => parseDecimal(v as string), z.number().min(min).max(max));
const optionalDecimal = (min: number, max: number) =>
  z.preprocess((v) => parseDecimal(v as string) ?? undefined, z.number().min(min).max(max).optional());
const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : v), z.enum(values).optional());

const schema = z.object({
  sex: optionalEnum(SEXES),
  birth_date: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  ),
  height_cm: optionalDecimal(50, 260),
  weight: optionalDecimal(20, 900),
  activity_level: optionalEnum(ACTIVITY_LEVELS),
  goal: optionalEnum(BODY_GOALS),
  kcal: decimal(800, 8000),
  protein_g: decimal(0, 600),
  carbs_g: decimal(0, 1200),
  fat_g: decimal(0, 400),
});

export async function saveGoals(_prev: GoalsFormState, formData: FormData): Promise<GoalsFormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: String(parsed.error.issues[0]?.path[0] ?? "invalid") };
  }
  const d = parsed.data;
  const { id, profile } = await getCurrentUser();
  const supabase = await createClient();
  const today = todayISO();

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      sex: d.sex ?? null,
      birth_date: d.birth_date ?? null,
      height_cm: d.height_cm ?? null,
      activity_level: d.activity_level ?? null,
      goal: d.goal ?? null,
    })
    .eq("id", id);
  if (profileError) return { error: "save" };

  if (d.weight != null) {
    const weightKg = round(unitToKg(d.weight, profile?.weight_unit ?? "kg"), 2);
    if (weightKg < 20 || weightKg > 400) return { error: "weight" };
    const { error } = await supabase
      .from("body_weights")
      .upsert({ user_id: id, date: today, weight_kg: weightKg });
    if (error) return { error: "save" };
  }

  const { error: goalError } = await supabase.from("nutrition_goals").upsert({
    user_id: id,
    valid_from: today,
    kcal: Math.round(d.kcal),
    protein_g: Math.round(d.protein_g),
    carbs_g: Math.round(d.carbs_g),
    fat_g: Math.round(d.fat_g),
  });
  if (goalError) return { error: "save" };

  revalidatePath("/", "layout");
  return { ok: true };
}
