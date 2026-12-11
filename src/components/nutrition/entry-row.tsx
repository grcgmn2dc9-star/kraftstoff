"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { fmtNum, toInput } from "@/lib/num";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { MEALS, parseDecimal } from "@/lib/nutrition/calc";
import { deleteEntry, updateEntry, updateQuickEntry } from "@/app/(app)/ernaehrung/actions";
import type { DiaryEntry } from "@/lib/nutrition/data";

export function EntryRow({ entry }: { entry: DiaryEntry }) {
  const t = useTranslations("nutrition");
  const tm = useTranslations("meals");
  const L = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const isRecipe = entry.servings != null;
  const isQuick = entry.quick;
  const base = isRecipe ? entry.servings! : entry.amount_g;
  const [amount, setAmount] = useState(toInput(base, L, 2));
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);

  const newAmount = parseDecimal(amount);
  const factor = newAmount && newAmount > 0 ? newAmount / base : null;

  const close = () => dialog.current?.close();

  return (
    <li>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="flex w-full items-center justify-between gap-3 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{entry.name}</span>
          <span className="block truncate text-xs text-muted">
            {[
              entry.brand,
              isQuick
                ? t("quickLabel")
                : isRecipe
                  ? t("servingsCount", { count: entry.servings! })
                  : `${fmtNum(entry.amount_g, L, 1)} g`,
            ].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="tabular shrink-0 text-sm font-semibold">{Math.round(entry.kcal)} kcal</span>
      </button>

      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && close()}
      >
        <form
          className="flex flex-col gap-4 p-5"
          action={(fd) =>
            start(async () => {
              const res = await (isQuick ? updateQuickEntry(fd) : updateEntry(fd));
              if (res.ok) close();
              setError(!res.ok);
            })
          }
        >
          <input type="hidden" name="entryId" value={entry.id} />
          <div>
            <p className="text-lg font-semibold">{entry.name}</p>
            {entry.brand && <p className="text-sm text-muted">{entry.brand}</p>}
          </div>
          {isQuick ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("name")} htmlFor={`name-${entry.id}`}>
                  <Input id={`name-${entry.id}`} name="name" defaultValue={entry.name} maxLength={200} />
                </Field>
                <Field label={t("meal")} htmlFor={`meal-${entry.id}`}>
                  <Select id={`meal-${entry.id}`} name="meal" defaultValue={entry.meal}>
                    {MEALS.map((m) => <option key={m} value={m}>{tm(m)}</option>)}
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
                  <Field key={k} label={k === "kcal" ? "kcal" : t(`${k}Short`)} htmlFor={`${k}-${entry.id}`}>
                    <Input id={`${k}-${entry.id}`} name={k} inputMode="decimal" className="px-2 text-center"
                      defaultValue={toInput(entry[k], L, 1)} required={k === "kcal"} />
                  </Field>
                ))}
              </div>
            </>
          ) : (
            <>
            <div className="grid grid-cols-2 gap-3">
              <Field label={isRecipe ? t("servings") : t("amountG")} htmlFor={`amount-${entry.id}`}>
                <Input id={`amount-${entry.id}`} name={isRecipe ? "servings" : "amount_g"} inputMode="decimal" value={amount}
                  onChange={(e) => setAmount(e.target.value)} required />
              </Field>
              <Field label={t("meal")} htmlFor={`meal-${entry.id}`}>
                <Select id={`meal-${entry.id}`} name="meal" defaultValue={entry.meal}>
                  {MEALS.map((m) => <option key={m} value={m}>{tm(m)}</option>)}
                </Select>
              </Field>
            </div>
            {factor && (
              <p className="tabular grid grid-cols-4 gap-2 rounded-xl bg-surface-2 p-3 text-center text-xs">
                <span><b className="block text-sm">{Math.round(entry.kcal * factor)}</b>kcal</span>
                <span><b className="block text-sm">{Math.round(entry.protein * factor)}</b>{t("proteinShort")}</span>
                <span><b className="block text-sm">{Math.round(entry.carbs * factor)}</b>{t("carbsShort")}</span>
                <span><b className="block text-sm">{Math.round(entry.fat * factor)}</b>{t("fatShort")}</span>
              </p>
            )}
            </>
          )}
          {error && <p className="text-sm text-danger">{t("saveError")}</p>}
          <div className="flex gap-2">
            <Button type="button" variant="danger" aria-label={t("delete")} disabled={pending}
              onClick={() => start(async () => {
                const res = await deleteEntry(entry.id);
                if (res.ok) close();
                setError(!res.ok);
              })}>
              <Trash2 size={18} />
            </Button>
            <Button type="button" variant="secondary" className="flex-1" onClick={close}>{t("cancel")}</Button>
            <Button type="submit" className="flex-1" disabled={pending || (!isQuick && !factor)}>{t("save")}</Button>
          </div>
        </form>
      </dialog>
    </li>
  );
}
