"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { parseISODate, todayISO } from "@/lib/nutrition/calc";

/** Wasser für einen Tag hoch- oder runterzählen (in 250-ml-Schritten, gebündelt bis 8 l). */
export async function addWater(date: string, deltaMl: number): Promise<{ ml: number | null }> {
  const d = parseISODate(date);
  if (!d || d > todayISO()) return { ml: null };
  if (!Number.isInteger(deltaMl) || deltaMl === 0 || Math.abs(deltaMl) > 8000 || deltaMl % 250 !== 0) return { ml: null };
  await getCurrentUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_water", { p_date: d, p_delta: deltaMl });
  if (error) return { ml: null };
  revalidatePath("/", "layout");
  return { ml: data as number };
}
