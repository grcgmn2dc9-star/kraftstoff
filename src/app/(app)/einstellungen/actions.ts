"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  COOKIE,
  COOKIE_OPTIONS,
  isColorMode,
  isLocale,
  isThemeId,
  isWeightUnit,
} from "@/lib/preferences";

type Pref =
  | { key: "theme"; value: string }
  | { key: "color_mode"; value: string }
  | { key: "locale"; value: string }
  | { key: "weight_unit"; value: string }
  | { key: "effort_scale"; value: string }
  | { key: "water_goal_ml"; value: string };

const COOKIE_FOR = { theme: COOKIE.theme, color_mode: COOKIE.mode, locale: COOKIE.locale } as const;

export async function updatePreference(pref: Pref): Promise<{ ok: boolean }> {
  const valid =
    (pref.key === "theme" && isThemeId(pref.value)) ||
    (pref.key === "color_mode" && isColorMode(pref.value)) ||
    (pref.key === "locale" && isLocale(pref.value)) ||
    (pref.key === "weight_unit" && isWeightUnit(pref.value)) ||
    (pref.key === "effort_scale" && (pref.value === "rir" || pref.value === "rpe")) ||
    (pref.key === "water_goal_ml" && /^\d{3,4}$/.test(pref.value) &&
      Number(pref.value) >= 500 && Number(pref.value) <= 8000 && Number(pref.value) % 250 === 0);
  if (!valid) return { ok: false };

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ [pref.key]: pref.key === "water_goal_ml" ? Number(pref.value) : pref.value })
    .eq("id", id);
  if (error) return { ok: false };

  if (pref.key in COOKIE_FOR) {
    (await cookies()).set(COOKIE_FOR[pref.key as keyof typeof COOKIE_FOR], pref.value, COOKIE_OPTIONS);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateDisplayName(
  _prev: { ok?: boolean; error?: boolean },
  formData: FormData,
): Promise<{ ok?: boolean; error?: boolean }> {
  const parsed = z.string().trim().min(1).max(60).safeParse(formData.get("displayName"));
  if (!parsed.success) return { error: true };

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data })
    .eq("id", id);
  if (error) return { error: true };
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Konto endgültig löschen. Verlangt das Passwort: Die erneute Anmeldung erzeugt ein
 * frisches Token, das `delete_my_account()` in der Datenbank prüft (≤ 5 Minuten alt).
 */
export async function deleteAccount(
  _prev: { error?: "password" | "failed" },
  formData: FormData,
): Promise<{ error?: "password" | "failed" }> {
  const password = z.string().min(1).max(72).safeParse(formData.get("password"));
  if (!password.success) return { error: "password" };

  const { email } = await getCurrentUser();
  if (!email) return { error: "failed" };
  const supabase = await createClient();
  const { error: authError } = await supabase.auth.signInWithPassword({ email, password: password.data });
  if (authError) return { error: authError.code === "invalid_credentials" ? "password" : "failed" };

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "failed" };

  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?geloescht=1");
}
