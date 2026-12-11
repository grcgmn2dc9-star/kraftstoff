"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellOff, CalendarCheck, GlassWater, NotebookPen, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  getVapidPublicKey,
  removeSubscription,
  saveSubscription,
  sendTestReminder,
  updateReminders,
} from "./reminder-actions";

type Kind = "water" | "log" | "training";
type Settings = Record<Kind, { enabled: boolean; time: string }>;
type Status = "checking" | "unsupported" | "ios-install" | "denied" | "off" | "on";

const ICONS = { water: GlassWater, log: NotebookPen, training: CalendarCheck };

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function detect(): Status {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return ios && !standalone ? "ios-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  return "off";
}

export function ReminderSettings({ initial }: { initial: Settings }) {
  const t = useTranslations("reminders");
  const [status, setStatus] = useState<Status>("checking");
  const [settings, setSettings] = useState(initial);
  const latest = useRef(initial);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const [busy, start] = useTransition();
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    const check = async (): Promise<Status> => {
      const s = detect();
      if (s !== "off") return s;
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      return sub && Notification.permission === "granted" ? "on" : "off";
    };
    check().then(setStatus, () => setStatus("off"));
  }, []);

  const enable = () => start(async () => {
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      const key = await getVapidPublicKey();
      if (!key) throw new Error("key");
      const sub = (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
      const res = await saveSubscription(sub.toJSON(), navigator.userAgent);
      if (!res.ok) throw new Error("save");
      setStatus("on");
      setMessage({ tone: "ok", text: t("enabled") });
    } catch {
      setMessage({ tone: "error", text: t("enableError") });
    }
  });

  const disable = () => start(async () => {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await removeSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setStatus("off");
    setMessage(null);
  });

  const test = () => start(async () => {
    const res = await sendTestReminder();
    setMessage(res.ok && res.sent > 0
      ? { tone: "ok", text: t("testSent") }
      : { tone: "error", text: t("testError") });
  });

  const change = (kind: Kind, patch: Partial<{ enabled: boolean; time: string }>) => {
    const next = { ...latest.current, [kind]: { ...latest.current[kind], ...patch } };
    latest.current = next;
    setSettings(next);
    // Saves run one after another, each with the full state, so the last click always wins.
    saving.current = saving.current.then(async () => {
      const res = await updateReminders(next).catch(() => ({ ok: false }));
      if (!res.ok) setMessage({ tone: "error", text: t("saveError") });
    });
  };

  if (status === "checking") return <p className="text-sm text-muted">…</p>;

  return (
    <div className="flex flex-col gap-4">
      {status === "ios-install" && <p className="rounded-xl bg-surface-2 p-3 text-sm">{t("iosHint")}</p>}
      {status === "unsupported" && <p className="rounded-xl bg-surface-2 p-3 text-sm">{t("unsupported")}</p>}
      {status === "denied" && <p className="rounded-xl bg-surface-2 p-3 text-sm">{t("denied")}</p>}

      {status === "off" && (
        <Button type="button" onClick={enable} disabled={busy}>
          <Bell size={18} aria-hidden /> {t("enable")}
        </Button>
      )}

      {status === "on" && (
        <>
          <ul className="flex flex-col gap-3">
            {(Object.keys(ICONS) as Kind[]).map((kind) => {
              const Icon = ICONS[kind];
              const s = settings[kind];
              return (
                <li key={kind} className="flex items-center gap-3">
                  <Icon size={20} className="shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{t(`kinds.${kind}.title`)}</span>
                    <span className="block text-xs text-muted">{t(`kinds.${kind}.hint`)}</span>
                  </span>
                  <input
                    type="time"
                    value={s.time}
                    step={900}
                    aria-label={t("timeFor", { what: t(`kinds.${kind}.title`) })}
                    disabled={!s.enabled}
                    onChange={(e) => e.target.value && change(kind, { time: e.target.value.slice(0, 5) })}
                    className="tabular h-10 w-24 shrink-0 rounded-lg border border-border bg-surface px-2 text-sm disabled:opacity-40"
                  />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={s.enabled}
                    aria-label={t(`kinds.${kind}.title`)}
                    onClick={() => change(kind, { enabled: !s.enabled })}
                    className={cn("relative h-7 w-12 shrink-0 rounded-full transition",
                      s.enabled ? "bg-primary" : "bg-border")}
                  >
                    <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all",
                      s.enabled ? "left-[1.375rem]" : "left-0.5")} />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted">{t("timing")}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="h-11 text-sm" onClick={test} disabled={busy}>
              <Send size={16} aria-hidden /> {t("test")}
            </Button>
            <Button type="button" variant="ghost" className="h-11 text-sm" onClick={disable} disabled={busy}>
              <BellOff size={16} aria-hidden /> {t("disable")}
            </Button>
          </div>
        </>
      )}

      {message && (
        <p role="status" className={cn("text-sm", message.tone === "error" ? "text-danger" : "text-text")}>{message.text}</p>
      )}
    </div>
  );
}
