/** Serien und Erfolge – reine Logik (Client + Server). */

export type AchievementStats = {
  water_current: number;
  water_today: boolean;
  water_best: number;
  log_current: number;
  log_today: boolean;
  log_best: number;
  week_current: number;
  week_best: number;
  workouts: number;
  kcal_goal_days: number;
  log_days: number;
  water_days: number;
};

export const EMPTY_STATS: AchievementStats = {
  water_current: 0, water_today: false, water_best: 0,
  log_current: 0, log_today: false, log_best: 0,
  week_current: 0, week_best: 0, workouts: 0, kcal_goal_days: 0, log_days: 0, water_days: 0,
};

type Metric = "workouts" | "week_best" | "log_best" | "water_best" | "kcal_goal_days";
export type AchievementKind = "workouts" | "weeks" | "log" | "water" | "kcal";

const DEFS: Array<{ kind: AchievementKind; metric: Metric; levels: number[] }> = [
  { kind: "workouts", metric: "workouts", levels: [1, 10, 25, 50, 100, 250] },
  { kind: "weeks", metric: "week_best", levels: [2, 4, 12, 26, 52] },
  { kind: "log", metric: "log_best", levels: [3, 7, 30, 100] },
  { kind: "water", metric: "water_best", levels: [3, 7, 30, 100] },
  { kind: "kcal", metric: "kcal_goal_days", levels: [5, 10, 50, 100] },
];

export type Achievement = {
  id: string;
  kind: AchievementKind;
  target: number;
  value: number;
  unlocked: boolean;
};

/** Alle Stufen aller Erfolge, mit aktuellem Stand. */
export function achievements(s: AchievementStats): Achievement[] {
  return DEFS.flatMap((d) =>
    d.levels.map((target) => ({
      id: `${d.kind}-${target}`,
      kind: d.kind,
      target,
      value: Number(s[d.metric]) || 0,
      unlocked: (Number(s[d.metric]) || 0) >= target,
    })),
  );
}

/** Pro Erfolgsart: höchste erreichte Stufe und das nächste Ziel. */
export function achievementSummary(s: AchievementStats) {
  const all = achievements(s);
  return DEFS.map((d) => {
    const mine = all.filter((a) => a.kind === d.kind);
    const done = mine.filter((a) => a.unlocked);
    const next = mine.find((a) => !a.unlocked) ?? null;
    return { kind: d.kind, value: mine[0].value, reached: done.at(-1) ?? null, next, levels: mine };
  });
}
