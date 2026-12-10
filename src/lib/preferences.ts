/** Darstellungs- und Spracheinstellungen. Gespeichert im Profil (Supabase)
 *  und zusätzlich als Cookie, damit die Seite ohne Flackern im richtigen
 *  Theme gerendert wird. */

export const THEMES = [
  { id: "kraftstoff", swatch: "oklch(0.68 0.19 45)" },
  { id: "ozean", swatch: "oklch(0.6 0.15 245)" },
  { id: "wald", swatch: "oklch(0.6 0.14 155)" },
  { id: "beere", swatch: "oklch(0.58 0.2 340)" },
  { id: "lavendel", swatch: "oklch(0.6 0.16 290)" },
  { id: "sonne", swatch: "oklch(0.78 0.16 85)" },
  { id: "koralle", swatch: "oklch(0.64 0.19 25)" },
  { id: "graphit", swatch: "oklch(0.45 0.02 260)" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const COLOR_MODES = ["system", "light", "dark"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];
export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const WEIGHT_UNITS = ["kg", "lbs"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const DEFAULT_THEME: ThemeId = "kraftstoff";
export const DEFAULT_MODE: ColorMode = "system";
export const DEFAULT_LOCALE: Locale = "de";

export const COOKIE = {
  theme: "ks_theme",
  mode: "ks_mode",
  locale: "ks_locale",
} as const;

export const COOKIE_OPTIONS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax" as const,
};

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

export const parseTheme = (v: unknown): ThemeId =>
  isIn(THEMES.map((t) => t.id), v) ? v : DEFAULT_THEME;
export const parseMode = (v: unknown): ColorMode => (isIn(COLOR_MODES, v) ? v : DEFAULT_MODE);
export const parseLocale = (v: unknown): Locale => (isIn(LOCALES, v) ? v : DEFAULT_LOCALE);
export const isThemeId = (v: unknown): v is ThemeId => isIn(THEMES.map((t) => t.id), v);
export const isColorMode = (v: unknown): v is ColorMode => isIn(COLOR_MODES, v);
export const isLocale = (v: unknown): v is Locale => isIn(LOCALES, v);
export const isWeightUnit = (v: unknown): v is WeightUnit => isIn(WEIGHT_UNITS, v);
