"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { MEALS, addDays, parseDecimal, parseISODate, round, scaleMacros, todayISO } from "@/lib/nutrition/calc";
import { findFoodByBarcode, getEntry, getFood } from "@/lib/nutrition/data";
import { fetchOffProduct, isValidBarcode } from "@/lib/nutrition/off";

const amount = z.preprocess((v) => parseDecimal(v as string), z.number().gt(0).max(10000));
const uuid = z.string().uuid();
const isoDate = z.preprocess((v) => parseISODate(v), z.string());

const diaryUrl = (date: string) => `/ernaehrung?datum=${date}`;

/* ------------------------------------------------------------------ */
/* Tagebuch                                                            */
/* ------------------------------------------------------------------ */

export async function addEntry(
  _prev: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const parsed = z
    .object({ foodId: uuid, amount_g: amount, date: isoDate, meal: z.enum(MEALS) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "amount" };

  const { foodId, amount_g, date, meal } = parsed.data;
  const food = await getFood(foodId);
  if (!food) return { error: "notFound" };

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const m = scaleMacros(food, amount_g);
  const { error } = await supabase.from("diary_entries").insert({
    user_id: id,
    date,
    meal,
    food_id: food.id,
    amount_g: round(amount_g, 1),
    name: food.name,
    brand: food.brand,
    ...m,
  });
  if (error) return { error: "save" };

  revalidatePath("/", "layout");
  redirect(diaryUrl(date));
}

/** Menge/Mahlzeit ändern. Nährwerte werden proportional aus der gespeicherten
 *  Kopie skaliert – unabhängig davon, ob das Lebensmittel inzwischen geändert wurde. */
export async function updateEntry(formData: FormData): Promise<{ ok: boolean }> {
  const parsed = z
    .object({
      entryId: uuid,
      amount_g: amount.optional(),
      servings: z.preprocess((v) => (v == null || v === "" ? undefined : parseDecimal(v as string)),
        z.number().gt(0).max(100).optional()),
      meal: z.enum(MEALS),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false };

  const entry = await getEntry(parsed.data.entryId);
  if (!entry) return { ok: false };

  // Rezept-Einträge werden in Portionen geändert, alles andere in Gramm
  let f: number;
  let servings = entry.servings;
  if (entry.servings != null && parsed.data.servings != null) {
    f = parsed.data.servings / entry.servings;
    servings = parsed.data.servings;
  } else if (parsed.data.amount_g != null) {
    f = parsed.data.amount_g / entry.amount_g;
    if (servings != null) servings = round(servings * f, 2);
  } else {
    return { ok: false };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("diary_entries")
    .update({
      amount_g: round(Math.min(entry.amount_g * f, 10000), 1),
      servings,
      meal: parsed.data.meal,
      kcal: round(entry.kcal * f, 2),
      protein: round(entry.protein * f, 2),
      carbs: round(entry.carbs * f, 2),
      fat: round(entry.fat * f, 2),
    })
    .eq("id", entry.id);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteEntry(entryId: string): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(entryId).success) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").delete().eq("id", entryId);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Schnell eintragen                                                   */
/* ------------------------------------------------------------------ */

const grams = z.preprocess((v) => parseDecimal(v as string) ?? 0, z.number().min(0).max(1000));
const quickSchema = z.object({
  name: z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().max(200)),
  kcal: z.preprocess((v) => parseDecimal(v as string), z.number().min(0).max(10000)),
  protein: grams,
  carbs: grams,
  fat: grams,
});

/** Platzhalter-Menge für Schnell-Einträge (Spalte ist Pflicht, wird nicht angezeigt). */
const QUICK_AMOUNT_G = 100;

export type QuickState = { error?: string };

export async function addQuickEntry(_prev: QuickState, formData: FormData): Promise<QuickState> {
  const parsed = quickSchema
    .extend({ date: isoDate, meal: z.enum(MEALS) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid" };
  const { name, kcal, protein, carbs, fat, date, meal } = parsed.data;
  if (kcal === 0 && protein + carbs + fat === 0) return { error: "invalid" };

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").insert({
    user_id: id,
    date,
    meal,
    quick: true,
    amount_g: QUICK_AMOUNT_G,
    name: name || (await getTranslations("quick"))("defaultName"),
    kcal: round(kcal, 1),
    protein: round(protein, 1),
    carbs: round(carbs, 1),
    fat: round(fat, 1),
  });
  if (error) return { error: "save" };
  revalidatePath("/", "layout");
  redirect(diaryUrl(date));
}

export async function updateQuickEntry(formData: FormData): Promise<{ ok: boolean }> {
  const parsed = quickSchema
    .extend({ entryId: uuid, meal: z.enum(MEALS) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false };
  const d = parsed.data;
  const update: Record<string, unknown> = {
    meal: d.meal,
    kcal: round(d.kcal, 1),
    protein: round(d.protein, 1),
    carbs: round(d.carbs, 1),
    fat: round(d.fat, 1),
  };
  if (d.name) update.name = d.name;
  const supabase = await createClient();
  const { error } = await supabase.from("diary_entries").update(update).eq("id", d.entryId).eq("quick", true);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Wie gestern                                                         */
/* ------------------------------------------------------------------ */

/** Kopiert alle Einträge einer Mahlzeit vom Vortag auf `date`. */
export async function copyMealFromYesterday(date: string, meal: string): Promise<{ ok: boolean; count?: number }> {
  const to = parseISODate(date);
  if (!to || !(MEALS as readonly string[]).includes(meal)) return { ok: false };
  if (to > addDays(todayISO(), 1)) return { ok: false };
  const from = addDays(to, -1);

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data: src, error: readErr } = await supabase
    .from("diary_entries")
    .select("food_id, amount_g, name, brand, kcal, protein, carbs, fat, recipe_id, servings, quick")
    .eq("user_id", id)
    .eq("date", from)
    .eq("meal", meal)
    .order("created_at")
    .limit(50);
  if (readErr || !src?.length) return { ok: false };

  const { error } = await supabase
    .from("diary_entries")
    .insert(src.map((e) => ({ ...e, user_id: id, date: to, meal })));
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true, count: src.length };
}

/* ------------------------------------------------------------------ */
/* Favoriten                                                           */
/* ------------------------------------------------------------------ */

export async function toggleFavorite(foodId: string, favorite: boolean): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(foodId).success) return { ok: false };
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = favorite
    ? await supabase.from("food_favorites").upsert({ user_id: id, food_id: foodId })
    : await supabase.from("food_favorites").delete().eq("user_id", id).eq("food_id", foodId);
  if (error) return { ok: false };
  revalidatePath("/ernaehrung", "layout");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Barcode                                                             */
/* ------------------------------------------------------------------ */

export type LookupResult =
  | { kind: "food"; foodId: string }
  | { kind: "new"; barcode: string }
  | { kind: "error" };

/** Barcode → eigenes Lebensmittel. Unbekannte Produkte werden bei Open Food Facts
 *  nachgeschlagen und (wenn vollständig) als eigenes Lebensmittel gespeichert. */
export async function lookupBarcode(raw: string): Promise<LookupResult> {
  const barcode = raw.replace(/\D/g, "");
  if (!isValidBarcode(barcode)) return { kind: "new", barcode: "" };

  const existing = await findFoodByBarcode(barcode);
  if (existing) return { kind: "food", foodId: existing.id };

  const off = await fetchOffProduct(barcode);
  if (off.status === "error") return { kind: "error" };
  if (off.status === "not_found" || !off.complete) return { kind: "new", barcode };

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { food } = off;
  const { data, error } = await supabase
    .from("foods")
    .insert({
      owner_id: id,
      source: "off",
      barcode,
      name: food.name,
      brand: food.brand,
      kcal: food.kcal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      sugar: food.sugar,
      fiber: food.fiber,
      salt: food.salt,
      serving_g: food.serving_g,
      serving_label: food.serving_label,
      image_url: food.image_url,
    })
    .select("id")
    .single();
  if (error || !data) {
    // Parallel angelegt? Dann vorhandenen Eintrag nutzen.
    const again = await findFoodByBarcode(barcode);
    return again ? { kind: "food", foodId: again.id } : { kind: "error" };
  }
  return { kind: "food", foodId: data.id };
}

/* ------------------------------------------------------------------ */
/* Eigene Lebensmittel                                                 */
/* ------------------------------------------------------------------ */

const optional = (max: number) =>
  z.preprocess((v) => parseDecimal(v as string) ?? undefined, z.number().min(0).max(max).optional());
const per100 = z.preprocess((v) => parseDecimal(v as string), z.number().min(0).max(100));
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : undefined), z.string().max(max).optional());

const foodSchema = z.object({
  name: z.string().trim().min(1).max(200),
  brand: optionalText(120),
  barcode: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.replace(/\D/g, "") : undefined),
    z.string().regex(/^[0-9]{6,14}$/).optional(),
  ),
  kcal: z.preprocess((v) => parseDecimal(v as string), z.number().min(0).max(1000)),
  protein: per100,
  carbs: per100,
  fat: per100,
  sugar: optional(100),
  fiber: optional(100),
  salt: optional(100),
  serving_g: z.preprocess(
    (v) => parseDecimal(v as string) ?? undefined,
    z.number().gt(0).max(5000).optional(),
  ),
  serving_label: optionalText(60),
});

export type FoodFormState = { error?: string; field?: string };

export async function saveFood(_prev: FoodFormState, formData: FormData): Promise<FoodFormState> {
  const parsed = foodSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  }
  const d = parsed.data;
  if (d.protein + d.carbs + d.fat > 100.5) return { error: "macrosOver100" };

  const foodId = formData.get("foodId");
  const meal = formData.get("meal");
  const date = parseISODate(formData.get("date"));
  const { id } = await getCurrentUser();
  const supabase = await createClient();

  const row = {
    name: d.name,
    brand: d.brand ?? null,
    barcode: d.barcode ?? null,
    kcal: d.kcal,
    protein: d.protein,
    carbs: d.carbs,
    fat: d.fat,
    sugar: d.sugar ?? null,
    fiber: d.fiber ?? null,
    salt: d.salt ?? null,
    serving_g: d.serving_g ?? null,
    serving_label: d.serving_label ?? null,
  };

  let savedId: string;
  if (typeof foodId === "string" && foodId) {
    if (!uuid.safeParse(foodId).success) return { error: "invalid" };
    const { error } = await supabase
      .from("foods")
      .update({ ...row, source: "custom" })
      .eq("id", foodId)
      .eq("owner_id", id);
    if (error) return { error: error.code === "23505" ? "barcodeExists" : "save" };
    savedId = foodId;
  } else {
    const { data, error } = await supabase
      .from("foods")
      .insert({ ...row, owner_id: id, source: "custom" })
      .select("id")
      .single();
    if (error || !data) return { error: error?.code === "23505" ? "barcodeExists" : "save" };
    savedId = data.id;
  }

  revalidatePath("/ernaehrung", "layout");
  const qs = new URLSearchParams();
  if (typeof meal === "string" && (MEALS as readonly string[]).includes(meal)) qs.set("mahlzeit", meal);
  if (date) qs.set("datum", date);
  redirect(`/ernaehrung/lebensmittel/${savedId}${qs.size ? `?${qs}` : ""}`);
}

export async function deleteFood(foodId: string, back: string): Promise<{ error?: string } | void> {
  if (!uuid.safeParse(foodId).success) return;
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("foods").delete().eq("id", foodId).eq("owner_id", id);
  // 23503: steckt noch in einem Rezept
  if (error?.code === "23503") return { error: "inRecipe" };
  revalidatePath("/ernaehrung", "layout");
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : "/ernaehrung");
}
