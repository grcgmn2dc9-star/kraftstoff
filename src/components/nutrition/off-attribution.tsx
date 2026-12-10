import { getTranslations } from "next-intl/server";

export async function OffAttribution() {
  const t = await getTranslations("food");
  return (
    <p className="px-1 text-xs text-muted">
      {t.rich("offAttribution", {
        link: (chunks) => (
          <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline">
            {chunks}
          </a>
        ),
      })}
    </p>
  );
}
