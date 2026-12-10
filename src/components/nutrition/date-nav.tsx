import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, todayISO } from "@/lib/nutrition/calc";

export async function DateNav({ date, basePath }: { date: string; basePath: string }) {
  const [t, format] = await Promise.all([getTranslations("nutrition"), getFormatter()]);
  const today = todayISO();
  const label =
    date === today ? t("today")
    : date === addDays(today, -1) ? t("yesterday")
    : date === addDays(today, 1) ? t("tomorrow")
    : format.dateTime(new Date(`${date}T12:00:00Z`), { weekday: "short", day: "numeric", month: "short" });

  const href = (d: string) => `${basePath}?datum=${d}`;
  const btn = "flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-text hover:bg-border/60";

  return (
    <div className="flex items-center gap-2">
      <Link href={href(addDays(date, -1))} className={btn} aria-label={t("prevDay")}>
        <ChevronLeft size={20} />
      </Link>
      <Link href={href(today)} className="min-w-24 text-center text-sm font-semibold">
        {label}
      </Link>
      <Link href={href(addDays(date, 1))} className={btn} aria-label={t("nextDay")}>
        <ChevronRight size={20} />
      </Link>
    </div>
  );
}
