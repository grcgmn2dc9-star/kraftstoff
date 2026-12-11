import { getFormatter, getTranslations } from "next-intl/server";
import { CalendarCheck, Dumbbell, Flame, GlassWater, NotebookPen, Target, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { achievementSummary, type AchievementKind, type AchievementStats } from "@/lib/achievements";

export const KIND_ICONS: Record<AchievementKind, LucideIcon> = {
  workouts: Dumbbell,
  weeks: CalendarCheck,
  log: NotebookPen,
  water: GlassWater,
  kcal: Target,
};

/** Laufende Serien: aktuell + Bestwert. */
export async function StreakTiles({ stats }: { stats: AchievementStats }) {
  const t = await getTranslations("achievements");
  const tiles = [
    { key: "water", icon: GlassWater, current: stats.water_current, best: stats.water_best, unit: "days" },
    { key: "log", icon: NotebookPen, current: stats.log_current, best: stats.log_best, unit: "days" },
    { key: "weeks", icon: CalendarCheck, current: stats.week_current, best: stats.week_best, unit: "weeks" },
  ] as const;
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map(({ key, icon: Icon, current, best, unit }) => (
        <Card key={key} className="flex flex-col gap-1 p-3">
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <Icon size={14} aria-hidden /> {t(`streaks.${key}`)}
          </span>
          <span className="tabular flex items-center gap-1 text-2xl font-bold">
            {current}
            {current > 0 && <Flame size={18} className="text-primary" aria-hidden />}
          </span>
          <span className="text-xs text-muted">{t(`units.${unit}`, { count: current })}</span>
          <span className="tabular text-[11px] text-muted">{t("best", { count: best })}</span>
        </Card>
      ))}
    </div>
  );
}

/** Erfolge mit Stufen: erreichte Stufe + Fortschritt zur nächsten. */
export async function AchievementList({ stats }: { stats: AchievementStats }) {
  const [t, format] = await Promise.all([getTranslations("achievements"), getFormatter()]);
  const rows = achievementSummary(stats);
  return (
    <Card className="py-1">
      <ul className="divide-y divide-border">
        {rows.map((r) => {
          const Icon = KIND_ICONS[r.kind];
          const target = r.next?.target ?? r.reached?.target ?? 1;
          const progress = Math.min(1, r.value / target);
          const unlocked = r.levels.filter((l) => l.unlocked).length;
          return (
            <li key={r.kind} className="flex items-center gap-3 py-3">
              <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
                r.reached ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted")}>
                <Icon size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <span className="font-medium leading-snug">
                    {r.reached ? t(`kinds.${r.kind}`, { count: r.reached.target }) : t(`locked.${r.kind}`)}
                  </span>
                  <span className="tabular shrink-0 pt-0.5 text-xs text-muted" aria-label={t("levelsAria", { done: unlocked, total: r.levels.length })}>
                    {"★".repeat(unlocked)}<span className="opacity-30">{"★".repeat(r.levels.length - unlocked)}</span>
                  </span>
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
                </span>
                <span className="tabular mt-1 block text-xs text-muted">
                  {r.next
                    ? t("next", { value: format.number(r.value), target: format.number(r.next.target), goal: t(`kinds.${r.kind}`, { count: r.next.target }) })
                    : t("allDone")}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
