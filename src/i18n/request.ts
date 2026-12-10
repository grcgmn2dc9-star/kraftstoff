import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { COOKIE, parseLocale } from "@/lib/preferences";
import de from "../../messages/de.json";

type Messages = { [key: string]: string | Messages };

/** Fehlende Übersetzungen fallen auf Deutsch zurück (Englisch wird in Etappe 4 vervollständigt). */
function withFallback(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const [k, v] of Object.entries(override)) {
    const b = base[k];
    out[k] = typeof v === "object" && typeof b === "object" ? withFallback(b, v) : v;
  }
  return out;
}

export default getRequestConfig(async () => {
  const locale = parseLocale((await cookies()).get(COOKIE.locale)?.value);
  const messages =
    locale === "de"
      ? de
      : withFallback(de, (await import(`../../messages/${locale}.json`)).default);
  return { locale, timeZone: "Europe/Berlin", messages };
});
