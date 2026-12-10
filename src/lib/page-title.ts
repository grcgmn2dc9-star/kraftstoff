import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** Seitentitel in der aktuellen Sprache: `export const generateMetadata = pageTitle("training");` */
export function pageTitle(key: string) {
  return async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("titles");
    return { title: t(key) };
  };
}
