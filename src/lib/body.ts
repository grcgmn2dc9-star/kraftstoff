import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

export const MEASURES = [
  "waist_cm", "chest_cm", "hips_cm", "neck_cm", "arm_cm", "thigh_cm", "calf_cm", "body_fat_pct",
] as const;
export type Measure = (typeof MEASURES)[number];
export type Measurement = { date: string } & Record<Measure, number | null>;

export const RANGES = { "30": 30, "90": 90, "365": 365, alle: null } as const;
export type RangeKey = keyof typeof RANGES;

export function sinceFor(range: RangeKey, today: string): string | null {
  const days = RANGES[range];
  if (days == null) return null;
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function getWeights(since: string | null) {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  let q = supabase.from("body_weights").select("date, weight_kg").eq("user_id", id).order("date");
  if (since) q = q.gte("date", since);
  const { data } = await q.limit(2000);
  return (data ?? []).map((r) => ({ date: r.date as string, weight_kg: Number(r.weight_kg) }));
}

export async function getMeasurements(): Promise<Measurement[]> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("body_measurements")
    .select(`date, ${MEASURES.join(", ")}`)
    .eq("user_id", id)
    .order("date")
    .limit(2000);
  return ((data ?? []) as unknown as Array<Record<string, unknown>>).map((r) => {
    const m = { date: r.date as string } as Measurement;
    for (const k of MEASURES) m[k] = r[k] == null ? null : Number(r[k]);
    return m;
  });
}
