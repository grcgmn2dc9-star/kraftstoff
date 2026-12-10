"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { MEALS, parseDecimal, parseISODate, round } from "@/lib/nutrition/calc";
import { searchFoods, getRecentFoods } from "@/lib/nutrition/data";
import { getRecipe } from "@/lib/nutrition/recipes";

const uuid = z.string().uuid();
const dec = (max: number) =>
  z.preprocess((v) => (typeof v === "number" ? v : parseDecimal(v as string)), z.number().gt(0).max(max));
type Result = { ok: boolean };
const editUrl = (id: string) => `/ernaehrung/rezepte/${id}/bearbeiten`;

export async function createRecipe(formData: FormData) {
  const parsed = z
    .object({ name: z.string().trim().min(1).max(100), servings: dec(100) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("recipes")
    .insert({ user_id: userId, name: parsed.data.name, servings: round(parsed.data.servings, 2) })
    .select("id")
    .single();
  if (!data) return;
  // Mahlzeit/Datum weiterreichen, damit „Fertig“ → Eintragen im richtigen Kontext landet
  const ctx = new URLSearchParams();
  for (const k of ["mahlzeit", "datum"]) {
    const v = formData.get(k);
    if (typeof v === "string" && /^[a-z0-9-]{1,20}$/.test(v)) ctx.set(k, v);
  }
  revalidatePath("/ernaehrung", "layout");
  redirect(`${editUrl(data.id)}${ctx.size ? `?${ctx}` : ""}`);
}

export async function updateRecipe(recipeId: string, values: { name?: string; servings?: number | string; notes?: string }): Promise<Result> {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(100).optional(),
      servings: dec(100).optional(),
      notes: z.string().max(2000).optional(),
    })
    .safeParse(values);
  if (!uuid.safeParse(recipeId).success || !parsed.success) return { ok: false };
  const d: Record<string, unknown> = { ...parsed.data };
  if (d.servings != null) d.servings = round(d.servings as number, 2);
  if (d.notes !== undefined) d.notes = (d.notes as string).trim() || null;
  const supabase = await createClient();
  const { error } = await supabase.from("recipes").update(d).eq("id", recipeId);
  revalidatePath("/ernaehrung", "layout");
  return { ok: !error };
}

export async function deleteRecipe(recipeId: string) {
  if (!uuid.safeParse(recipeId).success) return;
  const supabase = await createClient();
  await supabase.from("recipes").delete().eq("id", recipeId);
  revalidatePath("/ernaehrung", "layout");
  redirect("/ernaehrung/rezepte");
}

export async function addRecipeItem(recipeId: string, foodId: string, amountG: number): Promise<Result> {
  const amount = dec(10000).safeParse(amountG);
  if (!uuid.safeParse(recipeId).success || !uuid.safeParse(foodId).success || !amount.success) return { ok: false };
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("recipe_items").select("position").eq("recipe_id", recipeId)
    .order("position", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("recipe_items").insert({
    user_id: userId,
    recipe_id: recipeId,
    food_id: foodId,
    amount_g: round(amount.data, 1),
    position: (last?.position ?? -1) + 1,
  });
  revalidatePath("/ernaehrung", "layout");
  return { ok: !error };
}

export async function updateRecipeItem(itemId: string, amountG: number | string): Promise<Result> {
  const amount = dec(10000).safeParse(amountG);
  if (!uuid.safeParse(itemId).success || !amount.success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("recipe_items").update({ amount_g: round(amount.data, 1) }).eq("id", itemId);
  revalidatePath("/ernaehrung", "layout");
  return { ok: !error };
}

export async function removeRecipeItem(itemId: string): Promise<Result> {
  if (!uuid.safeParse(itemId).success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("recipe_items").delete().eq("id", itemId);
  revalidatePath("/ernaehrung", "layout");
  return { ok: !error };
}

export type FoodHit = { id: string; name: string; brand: string | null; kcal: number; serving_g: number | null };

/** Zutatensuche im Rezept-Editor (leer = zuletzt verwendet). */
export async function findIngredients(query: string): Promise<FoodHit[]> {
  const q = String(query ?? "").slice(0, 60);
  const foods = q.trim() ? await searchFoods(q) : await getRecentFoods();
  return foods.slice(0, 20).map((f) => ({ id: f.id, name: f.name, brand: f.brand, kcal: f.kcal, serving_g: f.serving_g }));
}

/** Rezept ins Tagebuch eintragen – mit Nährwert-Kopie, damit spätere Änderungen alte Tage nicht verfälschen. */
export async function logRecipe(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const parsed = z
    .object({
      recipeId: uuid,
      servings: dec(100),
      meal: z.enum(MEALS),
      date: z.preprocess((v) => parseISODate(v), z.string()),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "amount" };
  const recipe = await getRecipe(parsed.data.recipeId);
  if (!recipe || recipe.items.length === 0) return { error: "empty" };

  const f = parsed.data.servings / recipe.servings;
  const { id: userId } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").insert({
    user_id: userId,
    date: parsed.data.date,
    meal: parsed.data.meal,
    recipe_id: recipe.id,
    servings: round(parsed.data.servings, 2),
    amount_g: round(Math.min(Math.max(recipe.totalGrams * f, 0.1), 10000), 1),
    name: recipe.name,
    brand: null,
    kcal: round(recipe.total.kcal * f, 2),
    protein: round(recipe.total.protein * f, 2),
    carbs: round(recipe.total.carbs * f, 2),
    fat: round(recipe.total.fat * f, 2),
  });
  if (error) return { error: "save" };
  revalidatePath("/", "layout");
  redirect(`/ernaehrung?datum=${parsed.data.date}`);
}
