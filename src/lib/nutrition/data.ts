import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { Goals, Meal } from "./calc";

export type Food = {
  id: string;
  owner_id: string | null;
  barcode: string | null;
  name: string;
  brand: string | null;
  source: "off" | "custom" | "usda";
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sugar: number | null;
  fiber: number | null;
  salt: number | null;
  serving_g: number | null;
  serving_label: string | null;
  image_url: string | null;
};

export type DiaryEntry = {
  id: string;
  date: string;
  meal: Meal;
  food_id: string | null;
  amount_g: number;
  name: string;
  brand: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  recipe_id: string | null;
  servings: number | null;
  /** Schnell eingetragen: nur kcal/Makros, Menge ist ein Platzhalter. */
  quick: boolean;
};

export type BodyProfile = {
  sex: "male" | "female" | "diverse" | null;
  birth_date: string | null;
  height_cm: number | null;
  activity_level: "sedentary" | "light" | "moderate" | "active" | "very_active" | null;
  goal: "lose" | "maintain" | "gain" | null;
};

const FOOD_COLUMNS =
  "id, owner_id, barcode, name, brand, source, kcal, protein, carbs, fat, sugar, fiber, salt, serving_g, serving_label, image_url";
const ENTRY_COLUMNS = "id, date, meal, food_id, amount_g, name, brand, kcal, protein, carbs, fat, recipe_id, servings, quick";

/** Postgres-numeric kommt als String – in Zahlen umwandeln. */
function toNumbers<T extends Record<string, unknown>>(row: T, keys: (keyof T)[]): T {
  const out = { ...row };
  for (const k of keys) {
    const v = out[k];
    if (v != null) (out as Record<keyof T, unknown>)[k] = Number(v);
  }
  return out;
}

const FOOD_NUMS: (keyof Food)[] = [
  "kcal", "protein", "carbs", "fat", "sugar", "fiber", "salt", "serving_g",
];
const ENTRY_NUMS: (keyof DiaryEntry)[] = ["amount_g", "kcal", "protein", "carbs", "fat", "servings"];

const asFood = (r: Food) => toNumbers(r, FOOD_NUMS);
const asEntry = (r: DiaryEntry) => toNumbers(r, ENTRY_NUMS);

/* ------------------------------------------------------------------ */

export async function getGoalsFor(date: string): Promise<Goals | null> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("nutrition_goals")
    .select("kcal, protein_g, carbs_g, fat_g")
    .eq("user_id", id)
    .lte("valid_from", date)
    .order("valid_from", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function getDiary(date: string): Promise<DiaryEntry[]> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("diary_entries")
    .select(ENTRY_COLUMNS)
    .eq("user_id", id)
    .eq("date", date)
    .order("created_at");
  return (data ?? []).map((r) => asEntry(r as DiaryEntry));
}

export async function getEntry(entryId: string): Promise<DiaryEntry | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("diary_entries")
    .select(ENTRY_COLUMNS)
    .eq("id", entryId)
    .maybeSingle();
  return data ? asEntry(data as DiaryEntry) : null;
}

export async function getBodyProfile(): Promise<BodyProfile | null> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("sex, birth_date, height_cm, activity_level, goal")
    .eq("id", id)
    .maybeSingle();
  return data ? { ...data, height_cm: data.height_cm == null ? null : Number(data.height_cm) } : null;
}

export async function getLatestWeightKg(): Promise<number | null> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("body_weights")
    .select("weight_kg")
    .eq("user_id", id)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? Number(data.weight_kg) : null;
}

/* ------------------------------------------------------------------ */
/* Lebensmittel                                                        */
/* ------------------------------------------------------------------ */

export async function getFood(foodId: string): Promise<Food | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("foods").select(FOOD_COLUMNS).eq("id", foodId).maybeSingle();
  return data ? asFood(data as Food) : null;
}

export async function findFoodByBarcode(barcode: string): Promise<Food | null> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("foods")
    .select(FOOD_COLUMNS)
    .eq("barcode", barcode)
    .or(`owner_id.eq.${id},owner_id.is.null`)
    .order("owner_id", { ascending: true, nullsFirst: false }) // eigene zuerst
    .limit(1)
    .maybeSingle();
  return data ? asFood(data as Food) : null;
}

/** Sucht in eigenen (inkl. gescannten) Lebensmitteln und der Grundnahrungsmittel-Liste
 *  nach Name (deutsch oder englisch) oder Marke. Eigene Treffer zuerst. */
export async function searchFoods(query: string): Promise<Food[]> {
  const q = query.trim().slice(0, 60);
  if (!q) return [];
  const supabase = await createClient();
  // Sonderzeichen für den PostgREST-Filter entschärfen
  const safe = q.replace(/[%_,()*\\]/g, " ").trim();
  if (!safe) return [];
  const pattern = `*${safe.split(/\s+/).join("*")}*`;
  const { data } = await supabase
    .from("foods")
    .select(FOOD_COLUMNS)
    .or(`name.ilike.${pattern},name_en.ilike.${pattern},brand.ilike.${pattern},barcode.eq.${/^\d+$/.test(safe) ? safe : "0"}`)
    .order("name")
    .limit(60);
  const foods = (data ?? []).map((r) => asFood(r as Food));
  // Eigene zuerst, dann Treffer, deren Name mit dem Suchwort beginnt
  const first = safe.split(/\s+/)[0].toLowerCase();
  const rank = (f: Food) => (f.owner_id ? 0 : 2) + (f.name.toLowerCase().startsWith(first) ? 0 : 1);
  return foods.sort((a, b) => rank(a) - rank(b)).slice(0, 40);
}

export async function getOwnFoods(): Promise<Food[]> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("foods")
    .select(FOOD_COLUMNS)
    .eq("owner_id", id)
    .order("name")
    .limit(300);
  return (data ?? []).map((r) => asFood(r as Food));
}

/** Zuletzt gegessene Lebensmittel (ohne Duplikate), mit zuletzt genutzter Menge. */
export async function getRecentFoods(limit = 25): Promise<Array<Food & { last_amount_g: number }>> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data: entries } = await supabase
    .from("diary_entries")
    .select("food_id, amount_g")
    .eq("user_id", id)
    .not("food_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(150);

  const lastAmount = new Map<string, number>();
  for (const e of entries ?? []) {
    if (e.food_id && !lastAmount.has(e.food_id)) lastAmount.set(e.food_id, Number(e.amount_g));
    if (lastAmount.size >= limit) break;
  }
  if (lastAmount.size === 0) return [];

  const { data: foods } = await supabase
    .from("foods")
    .select(FOOD_COLUMNS)
    .in("id", [...lastAmount.keys()]);
  const byId = new Map((foods ?? []).map((f) => [f.id, asFood(f as Food)]));
  return [...lastAmount.entries()]
    .filter(([fid]) => byId.has(fid))
    .map(([fid, amount]) => ({ ...byId.get(fid)!, last_amount_g: amount }));
}

export async function getFavoriteFoods(): Promise<Food[]> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("food_favorites")
    .select(`created_at, foods (${FOOD_COLUMNS})`)
    .eq("user_id", id)
    .order("created_at", { ascending: false });
  return (data ?? [])
    .map((r) => r.foods as unknown as Food | null)
    .filter((f): f is Food => f != null)
    .map(asFood);
}

export async function isFavorite(foodId: string): Promise<boolean> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { count } = await supabase
    .from("food_favorites")
    .select("food_id", { count: "exact", head: true })
    .eq("user_id", id)
    .eq("food_id", foodId);
  return (count ?? 0) > 0;
}
