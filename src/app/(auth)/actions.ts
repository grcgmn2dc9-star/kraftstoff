"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { syncPreferenceCookies } from "@/lib/auth/profile-cookies";
import { authErrorKey } from "@/lib/auth/errors";
import { SIGNUP_OPEN } from "@/lib/auth/config";

export type FormState = { error?: string; success?: boolean; email?: string };

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(8).max(72);

async function origin() {
  const h = await headers();
  return h.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ email, password: z.string().min(1).max(72) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid_input" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: authErrorKey(error), email: parsed.data.email };

  await syncPreferenceCookies(supabase, data.user.id);
  redirect("/");
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!SIGNUP_OPEN) return { error: "signup_disabled" };
  const parsed = z
    .object({ email, password, displayName: z.string().trim().min(1).max(60) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const pwIssue = parsed.error.issues.some((i) => i.path[0] === "password");
    return { error: pwIssue ? "weak_password" : "invalid_input" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.displayName },
      emailRedirectTo: `${await origin()}/auth/confirm?next=/`,
    },
  });
  if (error) return { error: authErrorKey(error), email: parsed.data.email };

  // E-Mail-Bestätigung ausgeschaltet → direkt eingeloggt
  if (data.session) redirect("/");
  return { success: true, email: parsed.data.email };
}

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "invalid_input" };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await origin()}/auth/confirm?next=/passwort-neu`,
  });
  // Rate-Limit melden, sonst immer Erfolg (verrät nicht, ob ein Konto existiert)
  if (error?.code?.startsWith("over_")) return { error: authErrorKey(error) };
  return { success: true };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ password, displayName: z.string().trim().max(60).optional() })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const pwIssue = parsed.error.issues.some((i) => i.path[0] === "password");
    return { error: pwIssue ? "weak_password" : "invalid_input" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authErrorKey(error) };
  // Eingeladene Personen geben beim ersten Passwort auch ihren Namen an
  if (parsed.data.displayName) {
    await supabase.from("profiles").update({ display_name: parsed.data.displayName }).eq("id", data.user.id);
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
