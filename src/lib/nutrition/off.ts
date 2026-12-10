import "server-only";

/** Anbindung an Open Food Facts (https://world.openfoodfacts.org).
 *  Daten unter Open Database License (ODbL) – Quellenhinweis in der App. */

const BASE = "https://world.openfoodfacts.org/api/v2/product";
const FIELDS = [
  "code",
  "product_name",
  "product_name_de",
  "product_name_en",
  "generic_name",
  "brands",
  "nutriments",
  "serving_size",
  "serving_quantity",
  "image_front_small_url",
].join(",");

// OFF bittet um einen aussagekräftigen User-Agent
const USER_AGENT = "Kraftstoff/0.1 (private nutrition tracker)";

export type OffFood = {
  barcode: string;
  name: string;
  brand: string | null;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  sugar: number | null;
  fiber: number | null;
  salt: number | null;
  serving_g: number | null;
  serving_label: string | null;
  image_url: string | null;
};

export type OffResult =
  | { status: "found"; food: OffFood; complete: boolean }
  | { status: "not_found" }
  | { status: "error" };

const num = (v: unknown, max: number): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > max) return null;
  return Math.round(n * 100) / 100;
};

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim().replace(/\s+/g, " ");
  return s ? s.slice(0, max) : null;
};

export function isValidBarcode(code: string) {
  return /^[0-9]{6,14}$/.test(code);
}

export async function fetchOffProduct(barcode: string): Promise<OffResult> {
  if (!isValidBarcode(barcode)) return { status: "not_found" };

  let res: Response;
  try {
    res = await fetch(`${BASE}/${barcode}.json?fields=${FIELDS}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
  } catch {
    return { status: "error" };
  }
  if (res.status === 404) return { status: "not_found" };
  if (!res.ok) return { status: "error" };

  let body: { status?: number; product?: Record<string, unknown> };
  try {
    body = await res.json();
  } catch {
    return { status: "error" };
  }
  const p = body.product;
  if (!p || body.status === 0) return { status: "not_found" };

  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  let kcal = num(n["energy-kcal_100g"], 1000);
  if (kcal == null) {
    const kj = num(n["energy-kj_100g"] ?? n["energy_100g"], 4200);
    if (kj != null) kcal = Math.round((kj / 4.184) * 10) / 10;
  }

  const name =
    text(p.product_name_de, 200) ??
    text(p.product_name, 200) ??
    text(p.product_name_en, 200) ??
    text(p.generic_name, 200);

  const food: OffFood = {
    barcode,
    name: name ?? barcode,
    brand: text(typeof p.brands === "string" ? p.brands.split(",")[0] : null, 120),
    kcal,
    protein: num(n.proteins_100g, 100),
    carbs: num(n.carbohydrates_100g, 100),
    fat: num(n.fat_100g, 100),
    sugar: num(n.sugars_100g, 100),
    fiber: num(n.fiber_100g, 100),
    salt: num(n.salt_100g, 100),
    serving_g: num(p.serving_quantity, 5000) || null,
    serving_label: text(p.serving_size, 60),
    image_url: text(p.image_front_small_url, 500),
  };

  const complete =
    name != null && kcal != null && food.protein != null && food.carbs != null && food.fat != null;
  return { status: "found", food, complete };
}
