import "server-only";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { COOKIE, COOKIE_OPTIONS, parseLocale, parseMode, parseTheme } from "@/lib/preferences";

/** Überträgt Theme/Modus/Sprache aus dem Profil in Cookies (z. B. nach Login),
 *  damit dieselben Einstellungen auf jedem Gerät gelten. */
export async function syncPreferenceCookies(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from("profiles")
    .select("theme, color_mode, locale")
    .eq("id", userId)
    .maybeSingle();
  if (!data) return;

  const store = await cookies();
  store.set(COOKIE.theme, parseTheme(data.theme), COOKIE_OPTIONS);
  store.set(COOKIE.mode, parseMode(data.color_mode), COOKIE_OPTIONS);
  store.set(COOKIE.locale, parseLocale(data.locale), COOKIE_OPTIONS);
}
