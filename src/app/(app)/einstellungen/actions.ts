"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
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
  | { key: "effort_scale"; value: string };

const COOKIE_FOR = { theme: COOKIE.theme, color_mode: COOKIE.mode, locale: COOKIE.locale } as const;

export async function updatePreference(pref: Pref): Promise<{ ok: boolean }> {
  const valid =
    (pref.key === "theme" && isThemeId(pref.value)) ||
    (pref.key === "color_mode" && isColorMode(pref.value)) ||
    (pref.key === "locale" && isLocale(pref.value)) ||
    (pref.key === "weight_unit" && isWeightUnit(pref.value)) ||
    (pref.key === "effort_scale" && (pref.value === "rir" || pref.value === "rpe"));
  if (!valid) return { ok: false };

  const { id } = await getCurrentUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ [pref.key]: pref.value })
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
