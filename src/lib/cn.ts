import { twMerge } from "tailwind-merge";

/** Klassen zusammenführen; bei Konflikten (z. B. h-12 vs. h-10) gewinnt die spätere. */
export function cn(...classes: Array<string | false | null | undefined>) {
  return twMerge(classes.filter(Boolean).join(" "));
}
