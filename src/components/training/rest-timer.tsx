"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus, X } from "lucide-react";
import { formatDuration } from "@/lib/training/constants";

/* ------------------------------------------------------------------ */
/* Pausen-Zustand in localStorage: übersteht Neuladen / App-Wechsel     */
/* ------------------------------------------------------------------ */

type RestState = { endAt: number; total: number };
const EVENT = "ks-rest";
const keyFor = (workoutId: string) => `ks_rest_${workoutId}`;

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function writeRest(workoutId: string, rest: RestState | null) {
  if (rest) localStorage.setItem(keyFor(workoutId), JSON.stringify(rest));
  else localStorage.removeItem(keyFor(workoutId));
  window.dispatchEvent(new Event(EVENT));
}

/** Pause starten (wird aus Event-Handlern aufgerufen). */
export function startRest(workoutId: string, seconds: number) {
  writeRest(workoutId, { endAt: Date.now() + seconds * 1000, total: seconds });
}

function useRest(workoutId: string): RestState | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(keyFor(workoutId)),
    () => null,
  );
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RestState;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Ton & Vibration                                                     */
/* ------------------------------------------------------------------ */

let audioCtx: AudioContext | null = null;

/** Muss in einer Nutzer-Geste aufgerufen werden (iOS gibt Audio sonst nicht frei). */
export function unlockAudio() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch {
    /* kein Audio verfügbar */
  }
}

function beep() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  [0, 0.25, 0.5].forEach((offset, i) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    osc.frequency.value = i === 2 ? 1320 : 880;
    gain.gain.setValueAtTime(0.0001, t0 + offset);
    gain.gain.exponentialRampToValueAtTime(0.3, t0 + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(t0 + offset);
    osc.stop(t0 + offset + 0.2);
  });
}

/* ------------------------------------------------------------------ */
/* Anzeige                                                             */
/* ------------------------------------------------------------------ */

export function RestTimer({ workoutId }: { workoutId: string }) {
  const t = useTranslations("training.session");
  const rest = useRest(workoutId);
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef<number | null>(null);
  const [doneAt, setDoneAt] = useState<number | null>(null);

  const finish = useCallback(() => {
    writeRest(workoutId, null);
    setDoneAt(Date.now());
  }, [workoutId]);

  useEffect(() => {
    if (!rest && !doneAt) return;
    const id = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (rest && n >= rest.endAt && fired.current !== rest.endAt) {
        fired.current = rest.endAt;
        navigator.vibrate?.([200, 100, 200]);
        beep();
        finish();
      }
      if (doneAt && n - doneAt > 4000) setDoneAt(null);
    }, 250);
    return () => window.clearInterval(id);
  }, [rest, doneAt, finish]);

  if (!rest) {
    if (!doneAt) return null;
    return (
      <Bar>
        <p role="status" className="flex-1 text-center font-semibold text-primary">{t("restDone")}</p>
      </Bar>
    );
  }

  // `now` kann beim ersten Rendern kurz veraltet sein → auf Gesamtdauer begrenzen
  const remaining = Math.min(rest.total, Math.max(0, (rest.endAt - now) / 1000));
  const pct = rest.total > 0 ? Math.min(100, (remaining / rest.total) * 100) : 0;
  const adjust = (delta: number) => {
    const endAt = Math.max(Date.now() + 1000, rest.endAt + delta * 1000);
    writeRest(workoutId, { endAt, total: Math.max(rest.total + delta, 1) });
  };

  return (
    <Bar progress={pct}>
      <button type="button" onClick={() => adjust(-15)} aria-label="−15 s"
        className="flex h-11 items-center gap-0.5 rounded-xl bg-surface-2 px-3 text-sm font-semibold">
        <Minus size={14} aria-hidden />15
      </button>
      <div className="flex-1 text-center" role="timer" aria-live="off">
        <p className="text-xs font-medium text-muted">{t("rest")}</p>
        <p className="tabular text-2xl font-bold leading-tight">{formatDuration(remaining)}</p>
      </div>
      <button type="button" onClick={() => adjust(15)} aria-label="+15 s"
        className="flex h-11 items-center gap-0.5 rounded-xl bg-surface-2 px-3 text-sm font-semibold">
        <Plus size={14} aria-hidden />15
      </button>
      <button type="button" onClick={() => writeRest(workoutId, null)} aria-label={t("skip")}
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-fg">
        <X size={18} aria-hidden />
      </button>
    </Bar>
  );
}

function Bar({ children, progress }: { children: React.ReactNode; progress?: number }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-3 pb-2">
      <div className="relative mx-auto flex max-w-xl items-center gap-2 overflow-hidden rounded-2xl border border-border bg-surface p-2 shadow-xl">
        {progress != null && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-surface-2">
            <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bildschirm wach halten                                              */
/* ------------------------------------------------------------------ */

export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (document.visibilityState === "visible" && "wakeLock" in navigator) {
          lock = await navigator.wakeLock.request("screen");
          if (cancelled) void lock.release();
        }
      } catch {
        /* nicht unterstützt oder abgelehnt */
      }
    };
    void request();
    const onVisible = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, []);
}
