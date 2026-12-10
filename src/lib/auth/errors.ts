const KNOWN = new Set([
  "invalid_credentials",
  "email_not_confirmed",
  "user_already_exists",
  "weak_password",
  "over_email_send_rate_limit",
  "over_request_rate_limit",
  "same_password",
  "invalid_input",
  "link",
  "signup_disabled",
]);

/** Liefert einen Übersetzungsschlüssel unter auth.errors.* */
export function authErrorKey(error: { code?: string } | null | undefined): string {
  const code = error?.code ?? "unknown";
  if (code === "email_exists") return "user_already_exists";
  return KNOWN.has(code) ? code : "unknown";
}
