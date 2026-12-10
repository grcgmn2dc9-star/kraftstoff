import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { scaleMacros, sumMacros, type Macros } from "./calc";

export type RecipeItem = {
  id: string;
  food_id: string;
  amount_g: number;
  position: number;
  food: { id: string; name: string; brand: string | null; kcal: number; protein: number; carbs: number; fat: number };
  macros: Macros;
};

export type Recipe = {
  id: string;
  name: string;
  servings: number;
  notes: string | null;
  items: RecipeItem[];
  total: Macros;
  totalGrams: number;
  perServing: Macros;
};

const COLS = `id, name, servings, notes,
  recipe_items (id, food_id, amount_g, position,
    food:foods (id, name, brand, kcal, protein, carbs, fat))`;

type Raw = {
  id: string;
  name: string;
  servings: unknown;
  notes: string | null;
  recipe_items: Array<{
    id: string; food_id: string; amount_g: unknown; position: number;
    food: { id: string; name: string; brand: string | null; kcal: unknown; protein: unknown; carbs: unknown; fat: unknown };
  }>;
};

function build(r: Raw): Recipe {
  const items: RecipeItem[] = (r.recipe_items ?? [])
    .map((i) => {
      const food = {
        ...i.food,
        kcal: Number(i.food.kcal),
        protein: Number(i.food.protein),
        carbs: Number(i.food.carbs),
        fat: Number(i.food.fat),
      };
      const amount = Number(i.amount_g);
      return { id: i.id, food_id: i.food_id, amount_g: amount, position: i.position, food, macros: scaleMacros(food, amount) };
    })
    .sort((a, b) => a.position - b.position);
  const servings = Number(r.servings);
  const total = sumMacros(items.map((i) => i.macros));
  const per = (v: number) => Math.round((v / servings) * 10) / 10;
  return {
    id: r.id,
    name: r.name,
    servings,
    notes: r.notes,
    items,
    total,
    totalGrams: items.reduce((s, i) => s + i.amount_g, 0),
    perServing: { kcal: per(total.kcal), protein: per(total.protein), carbs: per(total.carbs), fat: per(total.fat) },
  };
}

export async function getRecipes(): Promise<Recipe[]> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase.from("recipes").select(COLS).eq("user_id", id).order("name");
  return ((data ?? []) as unknown as Raw[]).map(build);
}

export async function getRecipe(recipeId: string): Promise<Recipe | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("recipes").select(COLS).eq("id", recipeId).maybeSingle();
  return data ? build(data as unknown as Raw) : null;
}
