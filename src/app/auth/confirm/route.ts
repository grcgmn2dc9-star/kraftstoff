import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncPreferenceCookies } from "@/lib/auth/profile-cookies";

/** Ziel der Links aus Bestätigungs- und Passwort-Mails.
 *  Unterstützt beide Formate: ?token_hash=…&type=… und ?code=… (PKCE). */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  // Nur interne Pfade zulassen (kein Open Redirect)
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const supabase = await createClient();
  let userId: string | undefined;

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) userId = data.user?.id;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) userId = data.user?.id;
  }

  if (!userId) {
    return NextResponse.redirect(new URL("/login?fehler=link", request.url));
  }

  await syncPreferenceCookies(supabase, userId);
  return NextResponse.redirect(new URL(next, request.url));
}
