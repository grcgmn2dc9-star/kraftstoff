import { createClient } from "@/lib/supabase/server";

/** Tabellen mit eigenen Daten und eine stabile Sortierung fürs seitenweise Lesen. */
const TABLES: Array<{ table: string; owner: "user_id" | "owner_id" | "id"; order: string[] }> = [
  { table: "profiles", owner: "id", order: ["id"] },
  { table: "nutrition_goals", owner: "user_id", order: ["valid_from"] },
  { table: "body_weights", owner: "user_id", order: ["date"] },
  { table: "body_measurements", owner: "user_id", order: ["date"] },
  { table: "foods", owner: "owner_id", order: ["id"] },
  { table: "food_favorites", owner: "user_id", order: ["food_id"] },
  { table: "diary_entries", owner: "user_id", order: ["id"] },
  { table: "recipes", owner: "user_id", order: ["id"] },
  { table: "recipe_items", owner: "user_id", order: ["id"] },
  { table: "exercises", owner: "owner_id", order: ["id"] },
  { table: "plans", owner: "user_id", order: ["id"] },
  { table: "plan_days", owner: "user_id", order: ["id"] },
  { table: "plan_exercises", owner: "user_id", order: ["id"] },
  { table: "workouts", owner: "user_id", order: ["id"] },
  { table: "workout_exercises", owner: "user_id", order: ["id"] },
  { table: "workout_sets", owner: "user_id", order: ["id"] },
];

const PAGE = 1000; // PostgREST liefert standardmäßig höchstens 1000 Zeilen pro Abfrage

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const data: Record<string, unknown[]> = {};
  for (const { table, owner, order } of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = supabase.from(table).select("*").eq(owner, user.id);
      for (const col of order) q = q.order(col);
      const { data: page, error } = await q.range(from, from + PAGE - 1);
      if (error) return new Response("Export failed", { status: 500 });
      rows.push(...(page ?? []));
      if (!page || page.length < PAGE) break;
    }
    data[table] = rows;
  }

  const now = new Date();
  const body = JSON.stringify(
    {
      app: "Kraftstoff",
      format_version: 1,
      exported_at: now.toISOString(),
      account: { id: user.id, email: user.email, created_at: user.created_at },
      units: "Gewichte in kg, Längen in cm, Distanzen in m, Dauer in s",
      data,
    },
    null,
    2,
  );
  const day = now.toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="kraftstoff-export-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
