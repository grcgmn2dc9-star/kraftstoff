/** Zahlen passend zur Sprache: Deutsch mit Komma, Englisch mit Punkt. */
const tag = (locale: string) => (locale === "de" ? "de-DE" : "en-US");

/** Wert für ein Eingabefeld (ohne Tausendertrennzeichen). */
export function toInput(n: number | null | undefined, locale: string, digits = 2): string {
  if (n == null || Number.isNaN(n)) return "";
  const s = String(Math.round(n * 10 ** digits) / 10 ** digits);
  return locale === "de" ? s.replace(".", ",") : s;
}

/** Anzeigewert mit Tausendertrennzeichen. */
export function fmtNum(n: number, locale: string, digits = 2): string {
  return n.toLocaleString(tag(locale), { maximumFractionDigits: digits });
}
