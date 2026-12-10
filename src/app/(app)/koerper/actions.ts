"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  goalsChangedNoticeably,
  goalsFromBody,
  parseDecimal,
  parseISODate,
  round,
  todayISO,
  unitToKg,
  type Goals,
} from "@/lib/nutrition/calc";
import { getBodyProfile, getGoalsFor, getLatestWeightKg } from "@/lib/nutrition/data";
import { MEASURES } from "@/lib/body";

export type FormState = { ok?: boolean; error?: string };
export type WeightState = FormState & { proposal?: { current: Goals | null; next: Goals } };

/** Neue automatische Tagesziele, falls sie sich merklich von den aktuellen unterscheiden. */
async function autoGoalsProposal(): Promise<{ current: Goals | null; next: Goals } | null> {
  const { profile } = await getCurrentUser();
  if (profile?.goals_mode !== "auto") return null;
  const [body, weightKg, current] = await Promise.all([getBodyProfile(), getLatestWeightKg(), getGoalsFor(todayISO())]);
  const next = goalsFromBody(body, weightKg);
  if (!next || !goalsChangedNoticeably(current, next)) return null;
  return { current, next };
}

const date = z.preprocess((v) => parseISODate(v), z.string()).refine((d) => d <= todayISO(), "future");

export async function saveWeight(_prev: WeightState, formData: FormData): Promise<WeightState> {
  const { id, profile } = await getCurrentUser();
  const unit = profile?.weight_unit ?? "kg";
  const parsedDate = date.safeParse(formData.get("date"));
  const value = parseDecimal(formData.get("weight") as string);
  if (!parsedDate.success) return { error: "date" };
  const kg = value == null ? null : unitToKg(value, unit);
  if (kg == null || kg < 20 || kg > 400) return { error: "weight" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("body_weights")
    .upsert({ user_id: id, date: parsedDate.data, weight_kg: round(kg, 2) }, { onConflict: "user_id,date" });
  if (error) return { error: "save" };
  revalidatePath("/", "layout");
  // Nachfragen, ob die Tagesziele zum neuen (aktuellsten) Gewicht passen sollen
  const proposal = await autoGoalsProposal();
  return proposal ? { ok: true, proposal } : { ok: true };
}

/** Automatische Tagesziele ab heute übernehmen (rechnet serverseitig neu). */
export async function applyAutoGoals(): Promise<{ ok: boolean }> {
  const { id } = await getCurrentUser();
  const [body, weightKg] = await Promise.all([getBodyProfile(), getLatestWeightKg()]);
  const next = goalsFromBody(body, weightKg);
  if (!next) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from("nutrition_goals")
    .upsert({ user_id: id, valid_from: todayISO(), ...next }, { onConflict: "user_id,valid_from" });
  revalidatePath("/", "layout");
  return { ok: !error };
}

export async function deleteWeight(day: string): Promise<{ ok: boolean }> {
  const d = parseISODate(day);
  if (!d) return { ok: false };
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("body_weights").delete().eq("user_id", id).eq("date", d);
  revalidatePath("/", "layout");
  return { ok: !error };
}

const RANGE: Record<string, [number, number]> = {
  waist_cm: [20, 300], chest_cm: [20, 300], hips_cm: [20, 300], neck_cm: [10, 100],
  arm_cm: [10, 100], thigh_cm: [10, 150], calf_cm: [10, 100], body_fat_pct: [2, 70],
};

export async function saveMeasurement(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsedDate = date.safeParse(formData.get("date"));
  if (!parsedDate.success) return { error: "date" };
  const row: Record<string, number | null> = {};
  for (const k of MEASURES) {
    const raw = formData.get(k);
    const v = raw == null || String(raw).trim() === "" ? null : parseDecimal(String(raw));
    if (v != null && (v < RANGE[k][0] || v > RANGE[k][1])) return { error: "range" };
    row[k] = v == null ? null : round(v, 1);
  }
  if (Object.values(row).every((v) => v == null)) return { error: "empty" };
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("body_measurements")
    .upsert({ user_id: id, date: parsedDate.data, ...row }, { onConflict: "user_id,date" });
  if (error) return { error: "save" };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteMeasurement(day: string): Promise<{ ok: boolean }> {
  const d = parseISODate(day);
  if (!d) return { ok: false };
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("body_measurements").delete().eq("user_id", id).eq("date", d);
  revalidatePath("/", "layout");
  return { ok: !error };
}
