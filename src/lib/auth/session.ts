import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  display_name: string | null;
  weight_unit: "kg" | "lbs";
  locale: "de" | "en";
  theme: string;
  color_mode: "light" | "dark" | "system";
  effort_scale: "rir" | "rpe";
  goals_mode: "auto" | "manual";
  water_goal_ml: number;
};

/** Aktueller Nutzer + Profil. Pro Request nur einmal geladen.
 *  Leitet zum Login, wenn keine gültige Session besteht. */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, weight_unit, locale, theme, color_mode, effort_scale, goals_mode, water_goal_ml")
    .eq("id", claims.sub)
    .single<Profile>();

  return { id: claims.sub, email: (claims.email as string | undefined) ?? "", profile };
});
