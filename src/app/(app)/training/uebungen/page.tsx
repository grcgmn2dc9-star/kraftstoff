import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Plus, Search, User } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { MUSCLES, isIn } from "@/lib/training/constants";
import { listExercises } from "@/lib/training/data";
import { createClient } from "@/lib/supabase/server";
import { addExerciseToDay, addExerciseToWorkout } from "../actions";
import { parsePick } from "./pick";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("exercises");

export default async function ExercisesPage({ searchParams }: PageProps<"/training/uebungen">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const muscle = isIn(MUSCLES, params.muskel) ? params.muskel : undefined;
  const pick = parsePick(params.waehlen);
  const [t, tl, exercises] = await Promise.all([
    getTranslations("training"),
    getTranslations("training.exerciseList"),
    listExercises({ q, muscle }),
  ]);

  // Zurück-Ziel im Auswahlmodus
  let back = "/training";
  if (pick?.kind === "training") back = `/training/session/${pick.id}`;
  if (pick?.kind === "tag") {
    const supabase = await createClient();
    const { data } = await supabase.from("plan_days").select("plan_id").eq("id", pick.id).maybeSingle();
    if (data) back = `/training/plaene/${data.plan_id}#tag-${pick.id}`;
  }

  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const all = { q: q || undefined, muskel: muscle, waehlen: pick ? `${pick.kind}:${pick.id}` : undefined, ...extra };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  const selfUrl = `/training/uebungen${qs({})}`;
  const addAction = pick?.kind === "tag" ? addExerciseToDay : addExerciseToWorkout;

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={back} />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{pick ? tl("pickTitle") : tl("title")}</h1>
        <Link href={`/training/uebungen/neu?zurueck=${encodeURIComponent(selfUrl)}`}
          className="flex items-center gap-1 text-sm font-semibold text-primary">
          <Plus size={16} aria-hidden /> {tl("create")}
        </Link>
      </div>

      <form role="search" className="relative">
        {pick && <input type="hidden" name="waehlen" value={`${pick.kind}:${pick.id}`} />}
        {muscle && <input type="hidden" name="muskel" value={muscle} />}
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <Input type="search" name="q" defaultValue={q} placeholder={tl("search")} aria-label={tl("search")}
          className="pl-11" enterKeyHint="search" />
      </form>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={tl("allMuscles")}>
        <Link href={`/training/uebungen${qs({ muskel: undefined })}`} aria-current={!muscle ? "page" : undefined}
          className={chip(!muscle)}>
          {tl("allMuscles")}
        </Link>
        {MUSCLES.map((m) => (
          <Link key={m} href={`/training/uebungen${qs({ muskel: m })}`} aria-current={muscle === m ? "page" : undefined}
            className={chip(muscle === m)}>
            {t(`muscles.${m}`)}
          </Link>
        ))}
      </nav>

      <Card className="py-1">
        {exercises.length === 0 ? (
          <p className="py-4 text-sm text-muted">{tl("empty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {exercises.map((e) => {
              const content = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="truncate">{e.name}</span>
                      {e.owner_id && <User size={14} className="shrink-0 text-primary" aria-label={tl("own")} />}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {t(`muscles.${e.muscle_primary}`)} · {t(`equipment.${e.equipment}`)}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={e.id}>
                  {pick ? (
                    <form action={addAction} className="flex items-center gap-3 py-2.5">
                      <input type="hidden" name={pick.kind === "tag" ? "dayId" : "workoutId"} value={pick.id} />
                      <input type="hidden" name="exerciseId" value={e.id} />
                      {content}
                      <button type="submit" aria-label={`${e.name}: ${tl("add")}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                        <Plus size={20} aria-hidden />
                      </button>
                    </form>
                  ) : (
                    <Link href={`/training/uebungen/${e.id}`} className="flex items-center gap-3 py-3">
                      {content}
                      <ChevronRight size={18} className="text-muted" aria-hidden />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function chip(active: boolean) {
  return cn(
    "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium",
    active ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted hover:text-text",
  );
}
