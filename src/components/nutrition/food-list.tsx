import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Food } from "@/lib/nutrition/data";
import { fmtNum } from "@/lib/num";

export function FoodList({
  foods,
  hrefFor,
  empty,
  locale,
}: {
  foods: Array<Food & { last_amount_g?: number }>;
  hrefFor: (f: Food) => string;
  empty: string;
  locale: string;
}) {
  if (foods.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {foods.map((f) => (
        <li key={f.id}>
          <Link href={hrefFor(f)} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{f.name}</span>
              <span className="block truncate text-xs text-muted">
                {[f.brand, f.last_amount_g ? `${fmtNum(f.last_amount_g, locale, 1)} g` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="tabular shrink-0 text-right text-xs text-muted">
              <b className="block text-sm text-text">{Math.round(f.kcal)}</b>kcal/100 g
            </span>
            <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
