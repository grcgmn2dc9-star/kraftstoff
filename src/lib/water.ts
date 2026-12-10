import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

export const GLASS_ML = 250;

export async function getWaterMl(date: string): Promise<number> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase.from("water_intake").select("ml").eq("user_id", id).eq("date", date).maybeSingle();
  return data?.ml ?? 0;
}
