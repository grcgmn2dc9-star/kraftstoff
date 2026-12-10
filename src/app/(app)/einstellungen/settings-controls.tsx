"use client";

import { useActionState, useOptimistic, useRef, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Minus, Monitor, Moon, Plus, Sun, Trash2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COLOR_MODES, COOKIE, COOKIE_OPTIONS, LOCALES, THEMES, WEIGHT_UNITS } from "@/lib/preferences";
import { deleteAccount, updateDisplayName, updatePreference } from "./actions";

const COOKIE_FOR: Record<string, string> = {
  theme: COOKIE.theme,
  color_mode: COOKIE.mode,
  locale: COOKIE.locale,
};

/** Cookie sofort im Browser setzen, damit die Auswahl auch bei schnellem
 *  Neuladen erhalten bleibt (der Server setzt es zusätzlich). */
function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${COOKIE_OPTIONS.maxAge}; samesite=lax`;
}

/** Ändert eine Einstellung sofort sichtbar (optimistisch) und speichert sie im Hintergrund. */
function usePreference(key: Parameters<typeof updatePreference>[0]["key"], current: string) {
  const [optimistic, setOptimistic] = useOptimistic(current);
  const [, startTransition] = useTransition();
  const set = (value: string) =>
    startTransition(async () => {
      setOptimistic(value);
      if (COOKIE_FOR[key]) setCookie(COOKIE_FOR[key], value);
      if (key === "theme") document.documentElement.dataset.theme = value;
      if (key === "color_mode") document.documentElement.dataset.mode = value;
      await updatePreference({ key, value });
    });
  return [optimistic, set] as const;
}

export function ThemePicker({ current }: { current: string }) {
  const t = useTranslations("settings.themes");
  const [value, set] = usePreference("theme", current);
  return (
    <div role="radiogroup" className="grid grid-cols-4 gap-3">
      {THEMES.map((theme) => {
        const selected = value === theme.id;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => set(theme.id)}
            className="flex flex-col items-center gap-1.5 text-xs"
          >
            <span
              className={cn(
                "flex h-12 w-12 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition",
                selected ? "ring-2 ring-text" : "ring-0",
              )}
              style={{ background: theme.swatch }}
            >
              {selected && <Check size={20} className="text-white drop-shadow" aria-hidden />}
            </span>
            <span className={cn(selected ? "font-semibold text-text" : "text-muted")}>{t(theme.id)}</span>
          </button>
        );
      })}
    </div>
  );
}

const MODE_ICONS = { system: Monitor, light: Sun, dark: Moon } as const;

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  icons,
}: {
  options: readonly T[];
  value: string;
  onChange: (v: T) => void;
  label: (v: T) => string;
  icons?: Partial<Record<string, LucideIcon>>;
}) {
  return (
    <div role="radiogroup" className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-surface-2 p-1">
      {options.map((o) => {
        const Icon = icons?.[o];
        const selected = value === o;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o)}
            className={cn(
              "flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition",
              selected ? "bg-surface text-text shadow-card" : "text-muted hover:text-text",
            )}
          >
            {Icon && <Icon size={16} />}
            {label(o)}
          </button>
        );
      })}
    </div>
  );
}

export function ModePicker({ current }: { current: string }) {
  const t = useTranslations("settings.modes");
  const [value, set] = usePreference("color_mode", current);
  return <Segmented options={COLOR_MODES} value={value} onChange={set} label={(m) => t(m)} icons={MODE_ICONS} />;
}

export function LocalePicker({ current }: { current: string }) {
  const t = useTranslations("settings.languages");
  const [value, set] = usePreference("locale", current);
  return <Segmented options={LOCALES} value={value} onChange={set} label={(l) => t(l)} />;
}

export function UnitPicker({ current }: { current: string }) {
  const [value, set] = usePreference("weight_unit", current);
  return <Segmented options={WEIGHT_UNITS} value={value} onChange={set} label={(u) => u} />;
}

export function EffortScalePicker({ current }: { current: string }) {
  const t = useTranslations("settings.effortScales");
  const [value, set] = usePreference("effort_scale", current);
  return <Segmented options={["rir", "rpe"] as const} value={value} onChange={set} label={(v) => t(v)} />;
}

export function DisplayNameForm({ current }: { current: string }) {
  const t = useTranslations("settings");
  const [state, action, pending] = useActionState(updateDisplayName, {});
  return (
    <form action={action} className="flex gap-2">
      <Input name="displayName" defaultValue={current} required maxLength={60}
        aria-label={t("displayName")} aria-invalid={state.error || undefined} />
      <Button type="submit" variant="secondary" disabled={pending} className="shrink-0">
        {state.ok && !pending ? <Check size={18} aria-label={t("saved")} /> : t("save")}
      </Button>
    </form>
  );
}

/** „Konto löschen“ mit Dialog und Passwortabfrage. */
export function DeleteAccountButton() {
  const t = useTranslations("settings");
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(deleteAccount, {});
  return (
    <>
      <Button type="button" variant="danger" className="w-full" onClick={() => dialog.current?.showModal()}>
        <Trash2 size={18} aria-hidden />
        {t("deleteAccount")}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-account-title"
        className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <form action={action} className="flex flex-col gap-4 p-5">
          <p id="delete-account-title" className="text-lg font-semibold">{t("deleteTitle")}</p>
          <p className="text-sm text-muted">{t("deleteText")}</p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="delete-password" className="text-sm font-medium">{t("deletePassword")}</label>
            <Input id="delete-password" name="password" type="password" autoComplete="current-password" required
              aria-invalid={state.error === "password" || undefined}
              aria-describedby={state.error ? "delete-error" : undefined} />
          </div>
          {state.error && (
            <p id="delete-error" role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {t(state.error === "password" ? "deleteWrongPassword" : "deleteFailed")}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => dialog.current?.close()}>
              {t("cancel")}
            </Button>
            <Button type="submit" variant="danger" className="flex-1" disabled={pending}>
              {t("deleteConfirm")}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Trinkziel in 250-ml-Schritten (0,5–8 l). */
export function WaterGoalPicker({ current }: { current: number }) {
  const t = useTranslations("water");
  const L = useLocale();
  const [value, set] = usePreference("water_goal_ml", String(current));
  const ml = Number(value);
  const liters = (ml / 1000).toLocaleString(L === "de" ? "de-DE" : "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const btn = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text disabled:opacity-40";
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} aria-label={t("goalLess")} disabled={ml <= 500}
        onClick={() => set(String(ml - 250))}>
        <Minus size={18} aria-hidden />
      </button>
      <p className="flex-1 text-center" aria-live="polite">
        <span className="tabular text-xl font-semibold">{liters} l</span>
        <span className="block text-xs text-muted">{t("glasses", { count: ml / 250 })}</span>
      </p>
      <button type="button" className={btn} aria-label={t("goalMore")} disabled={ml >= 8000}
        onClick={() => set(String(ml + 250))}>
        <Plus size={18} aria-hidden />
      </button>
    </div>
  );
}
