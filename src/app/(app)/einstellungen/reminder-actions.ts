"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

const FUNCTION_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-reminders`;

/** Ruft die Edge Function im Namen des eingeloggten Nutzers auf. */
async function callFunction(mode: "init" | "test") {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const res = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ mode }),
    cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return null;
  return (await res.json()) as { publicKey?: string; sent?: number };
}

/** Öffentlicher VAPID-Schlüssel (wird beim ersten Mal von der Edge Function erzeugt). */
export async function getVapidPublicKey(): Promise<string | null> {
  await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase.rpc("vapid_public_key");
  if (typeof data === "string" && data) return data;
  return (await callFunction("init"))?.publicKey ?? null;
}

const subSchema = z.object({
  endpoint: z.string().url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
});

export async function saveSubscription(sub: unknown, userAgent: string): Promise<{ ok: boolean }> {
  const parsed = subSchema.safeParse(sub);
  if (!parsed.success) return { ok: false };
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { endpoint, keys } = parsed.data;
  // Gleiches Gerät erneut angemeldet → altes Abo ersetzen
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: id, endpoint, p256dh: keys.p256dh, auth: keys.auth, user_agent: userAgent.slice(0, 300),
  });
  return { ok: !error };
}

export async function removeSubscription(endpoint: string): Promise<{ ok: boolean }> {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { ok: false };
  await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: !error };
}

const entrySchema = z.object({
  enabled: z.boolean(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
const updateSchema = z.object({ water: entrySchema, log: entrySchema, training: entrySchema });

/** Saves the complete reminder settings; the client always sends every kind, so writes never lose a field. */
export async function updateReminders(input: unknown): Promise<{ ok: boolean }> {
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const s = parsed.data;
  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase.from("reminder_settings").upsert(
    {
      user_id: id,
      water_enabled: s.water.enabled, water_time: s.water.time,
      log_enabled: s.log.enabled, log_time: s.log.time,
      training_enabled: s.training.enabled, training_time: s.training.time,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  revalidatePath("/einstellungen");
  return { ok: !error };
}

export async function sendTestReminder(): Promise<{ ok: boolean; sent: number }> {
  await getCurrentUser();
  const res = await callFunction("test");
  return { ok: !!res, sent: res?.sent ?? 0 };
}
