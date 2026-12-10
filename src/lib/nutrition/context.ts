import { isMeal, parseISODate, todayISO, type Meal } from "./calc";

/** Kontext „welche Mahlzeit an welchem Tag“, der über die Hinzufügen-Seiten
 *  als Query-Parameter mitgegeben wird. */
export type AddContext = { meal: Meal; date: string };

export function parseAddContext(params: Record<string, string | string[] | undefined>): AddContext {
  const meal = typeof params.mahlzeit === "string" && isMeal(params.mahlzeit) ? params.mahlzeit : "snack";
  const date = parseISODate(params.datum) ?? todayISO();
  return { meal, date };
}

export function contextQuery(ctx: AddContext, extra?: Record<string, string>) {
  return new URLSearchParams({ mahlzeit: ctx.meal, datum: ctx.date, ...extra }).toString();
}
