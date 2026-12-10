"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toInput } from "@/lib/num";
import { Plus, Search, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmButton } from "@/components/training/confirm-button";
import { parseDecimal } from "@/lib/nutrition/calc";
import type { Recipe } from "@/lib/nutrition/recipes";
import {
  addRecipeItem,
  deleteRecipe,
  findIngredients,
  removeRecipeItem,
  updateRecipe,
  updateRecipeItem,
  type FoodHit,
} from "@/app/(app)/ernaehrung/rezepte/actions";

export function RecipeEditor({ recipe, query }: { recipe: Recipe; query: string }) {
  const t = useTranslations("recipes");
  const tn = useTranslations("nutrition");
  const L = useLocale();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const run = (fn: () => Promise<{ ok: boolean }>) => start(async () => setError(!(await fn()).ok));

  return (
    <div className="flex flex-col gap-4">
      <Input
        aria-label={t("name")}
        defaultValue={recipe.name}
        maxLength={100}
        className="h-auto border-transparent bg-transparent px-0 text-2xl font-bold tracking-tight focus:border-primary focus:px-3"
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v && v !== recipe.name) run(() => updateRecipe(recipe.id, { name: v }));
        }}
      />

      <Card className="flex flex-col gap-3">
        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">{t("servingsTotal")}</span>
          <div className="w-24 shrink-0">
            <Input inputMode="decimal" defaultValue={toInput(recipe.servings, L)} className="text-center"
              aria-label={t("servingsTotal")}
              onBlur={(e) => {
                const v = parseDecimal(e.target.value);
                if (v && v !== recipe.servings) run(() => updateRecipe(recipe.id, { servings: v }));
              }} />
          </div>
        </label>
        <p className="tabular grid grid-cols-4 gap-2 rounded-xl bg-surface-2 p-3 text-center text-xs">
          <span><b className="block text-base">{Math.round(recipe.perServing.kcal)}</b>kcal</span>
          <span><b className="block text-base">{Math.round(recipe.perServing.protein)}</b>{tn("proteinShort")}</span>
          <span><b className="block text-base">{Math.round(recipe.perServing.carbs)}</b>{tn("carbsShort")}</span>
          <span><b className="block text-base">{Math.round(recipe.perServing.fat)}</b>{tn("fatShort")}</span>
        </p>
        <p className="text-center text-xs text-muted">{t("perServingHint")}</p>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("ingredients")}</h2>
        <Card className="py-1">
          {recipe.items.length === 0 ? (
            <p className="py-4 text-sm text-muted">{t("noIngredients")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {recipe.items.map((i) => (
                <li key={i.id} className="flex items-center gap-2 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{i.food.name}</span>
                    <span className="tabular block text-xs text-muted">{Math.round(i.macros.kcal)} kcal</span>
                  </span>
                  <div className="relative w-24 shrink-0">
                    <Input inputMode="decimal" defaultValue={toInput(i.amount_g, L, 1)}
                      aria-label={`${i.food.name}: ${tn("amountG")}`} className="h-10 pr-7 text-right"
                      onBlur={(e) => {
                        const v = parseDecimal(e.target.value);
                        if (v && v !== i.amount_g) run(() => updateRecipeItem(i.id, v));
                      }} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">g</span>
                  </div>
                  <button type="button" aria-label={`${i.food.name}: ${t("remove")}`} disabled={pending}
                    onClick={() => run(() => removeRecipeItem(i.id))}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <IngredientSearch recipeId={recipe.id} onError={() => setError(true)} />

      {error && <p role="alert" className="text-sm text-danger">{t("errors.save")}</p>}

      <label className="flex flex-col gap-1.5">
        <span className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("notes")}</span>
        <textarea defaultValue={recipe.notes ?? ""} maxLength={2000} rows={3}
          className="rounded-xl border border-border bg-surface px-4 py-3 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/20"
          onBlur={(e) => {
            if (e.target.value !== (recipe.notes ?? "")) run(() => updateRecipe(recipe.id, { notes: e.target.value }));
          }} />
      </label>

      <Link href={`/ernaehrung/rezepte/${recipe.id}?${query}`}
        className="flex h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-fg">
        {t("done")}
      </Link>
      <ConfirmButton variant="ghost" className="text-danger" title={t("delete")} text={t("deleteConfirm", { name: recipe.name })}
        confirmLabel={t("delete")} action={() => deleteRecipe(recipe.id)}>
        <Trash2 size={16} aria-hidden /> {t("delete")}
      </ConfirmButton>
    </div>
  );
}

function IngredientSearch({ recipeId, onError }: { recipeId: string; onError: () => void }) {
  const t = useTranslations("recipes");
  const L = useLocale();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<FoodHit[] | null>(null);
  const [selected, setSelected] = useState<FoodHit | null>(null);
  const [amount, setAmount] = useState("100");
  const [pending, start] = useTransition();

  // Suche mit kurzer Verzögerung; leer = zuletzt verwendete Lebensmittel
  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(async () => {
      const res = await findIngredients(q);
      if (!cancelled) setHits(res);
    }, q ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [q]);

  const add = () => {
    const v = parseDecimal(amount);
    if (!selected || !v) return;
    start(async () => {
      const res = await addRecipeItem(recipeId, selected.id, v);
      if (res.ok) {
        setSelected(null);
        setQ("");
      } else onError();
    });
  };

  return (
    <Card className="flex flex-col gap-3">
      <p className="font-semibold">{t("addIngredient")}</p>
      {selected ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-primary-soft px-3 py-2">
            <span className="min-w-0">
              <span className="block truncate font-medium">{selected.name}</span>
              <span className="block truncate text-xs text-muted">{[selected.brand, `${Math.round(selected.kcal)} kcal/100 g`].filter(Boolean).join(" · ")}</span>
            </span>
            <button type="button" onClick={() => setSelected(null)} aria-label={t("cancel")}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted"><X size={16} /></button>
          </div>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus
                aria-label={t("amount")} className="pr-8 text-right" onKeyDown={(e) => e.key === "Enter" && add()} />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">g</span>
            </div>
            <button type="button" onClick={add} disabled={pending || !parseDecimal(amount)}
              className="flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 font-semibold text-primary-fg disabled:opacity-50">
              <Plus size={18} aria-hidden /> {t("add")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")} className="pl-11" />
          </div>
          {!q && hits && hits.length > 0 && <p className="text-xs font-medium text-muted">{t("recent")}</p>}
          {hits && hits.length === 0 && <p className="text-sm text-muted">{q ? t("noHits") : t("noRecent")}</p>}
          {hits && hits.length > 0 && (
            <ul className="-mx-1 flex max-h-72 flex-col overflow-y-auto">
              {hits.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => { setSelected(f); setAmount(toInput(f.serving_g ?? 100, L, 1)); }}
                    className="flex w-full items-center gap-3 rounded-lg px-1 py-2 text-left hover:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{f.name}</span>
                      {f.brand && <span className="block truncate text-xs text-muted">{f.brand}</span>}
                    </span>
                    <span className="tabular shrink-0 text-xs text-muted">{Math.round(f.kcal)} kcal</span>
                    <Plus size={16} className="shrink-0 text-primary" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">
            {t("missingFood")}{" "}
            <Link href="/ernaehrung/lebensmittel/neu" className="font-medium text-primary">{t("createFood")}</Link>
          </p>
        </>
      )}
    </Card>
  );
}
