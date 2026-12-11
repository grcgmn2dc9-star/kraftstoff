import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

export const REMINDER_KINDS = ["water", "log", "training"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];
export type ReminderSettings = Record<ReminderKind, { enabled: boolean; time: string }>;

export const DEFAULT_REMINDERS: ReminderSettings = {
  water: { enabled: false, time: "15:00" },
  log: { enabled: false, time: "20:00" },
  training: { enabled: false, time: "17:00" },
};

export async function getReminderSettings(): Promise<ReminderSettings> {
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase.from("reminder_settings").select("*").eq("user_id", id).maybeSingle();
  if (!data) return DEFAULT_REMINDERS;
  const out = { ...DEFAULT_REMINDERS };
  for (const k of REMINDER_KINDS) {
    out[k] = { enabled: !!data[`${k}_enabled`], time: String(data[`${k}_time`]).slice(0, 5) };
  }
  return out;
}
