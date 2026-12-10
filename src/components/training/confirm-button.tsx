"use client";

import { useRef, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Button mit Bestätigungsdialog. `action` wird erst nach Bestätigung ausgeführt. */
export function ConfirmButton({
  children,
  title,
  text,
  confirmLabel,
  action,
  variant = "danger",
  className,
  ariaLabel,
}: {
  children: ReactNode;
  title: string;
  text?: ReactNode;
  confirmLabel: string;
  action: () => Promise<unknown>;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  className?: string;
  ariaLabel?: string;
}) {
  const t = useTranslations("training.session");
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const close = () => dialog.current?.close();

  return (
    <>
      <Button type="button" variant={variant} className={className} aria-label={ariaLabel}
        onClick={() => dialog.current?.showModal()}>
        {children}
      </Button>
      <dialog
        ref={dialog}
        className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-border bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
        onClick={(e) => e.target === dialog.current && close()}
      >
        <div className="flex flex-col gap-4 p-5">
          <p className="text-lg font-semibold">{title}</p>
          {text && <div className="text-sm text-muted">{text}</div>}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={close}>{t("cancel")}</Button>
            <Button type="button" variant={variant === "danger" ? "danger" : "primary"} className="flex-1"
              disabled={pending}
              onClick={() => start(async () => { await action(); close(); })}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
