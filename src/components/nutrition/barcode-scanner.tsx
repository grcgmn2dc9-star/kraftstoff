"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { lookupBarcode } from "@/app/(app)/ernaehrung/actions";

type Status = "starting" | "scanning" | "looking_up" | "denied" | "unavailable" | "error";

// Minimal-Typen für die (noch nicht überall typisierte) BarcodeDetector-API
type DetectedBarcode = { rawValue: string };
type BarcodeDetectorLike = { detect(source: CanvasImageSource): Promise<DetectedBarcode[]> };
type BarcodeDetectorCtor = {
  new (opts: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
};

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

export function BarcodeScanner({ query }: { query: string }) {
  const t = useTranslations("scan");
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const handled = useRef(false);
  const [status, setStatus] = useState<Status>("starting");
  const [manual, setManual] = useState("");
  const [lookupError, setLookupError] = useState(false);
  const [pending, start] = useTransition();

  const handleCode = useCallback(
    (code: string) => {
      if (handled.current) return;
      handled.current = true;
      stopRef.current();
      navigator.vibrate?.(60);
      setStatus("looking_up");
      start(async () => {
        const res = await lookupBarcode(code);
        if (res.kind === "food") {
          router.replace(`/ernaehrung/lebensmittel/${res.foodId}?${query}`);
        } else if (res.kind === "new") {
          router.replace(`/ernaehrung/lebensmittel/neu?${query}${res.barcode ? `&barcode=${res.barcode}` : ""}`);
        } else {
          setLookupError(true);
          setStatus("error");
          handled.current = false;
        }
      });
    },
    [query, router],
  );

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let zxingStop: (() => void) | undefined;

    stopRef.current = () => {
      cancelled = true;
      clearTimeout(timer);
      zxingStop?.();
      stream?.getTracks().forEach((tr) => tr.stop());
    };

    async function run() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus("unavailable");
        return;
      }
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      };

      const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
      const nativeOk =
        Detector && (await Detector.getSupportedFormats().catch(() => [])).some((f) => FORMATS.includes(f));

      try {
        if (nativeOk && Detector) {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (cancelled || !video.current) return stream.getTracks().forEach((tr) => tr.stop());
          video.current.srcObject = stream;
          await video.current.play();
          setStatus("scanning");
          const detector = new Detector({ formats: FORMATS });
          const tick = async () => {
            if (cancelled || !video.current) return;
            try {
              const found = await detector.detect(video.current);
              if (found[0]?.rawValue) return handleCode(found[0].rawValue);
            } catch {
              /* einzelner Frame fehlgeschlagen – weiter */
            }
            timer = setTimeout(tick, 200);
          };
          tick();
        } else {
          // Fallback (z. B. iPhone/Safari): ZXing, erst bei Bedarf geladen
          const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
            import("@zxing/browser"),
            import("@zxing/library"),
          ]);
          const hints = new Map();
          hints.set(DecodeHintType.POSSIBLE_FORMATS, [
            BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
          ]);
          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
          if (cancelled || !video.current) return;
          const controls = await reader.decodeFromConstraints(constraints, video.current, (result) => {
            if (result) handleCode(result.getText());
          });
          zxingStop = () => controls.stop();
          if (cancelled) return controls.stop();
          setStatus("scanning");
        }
      } catch (e) {
        if (cancelled) return;
        const name = (e as { name?: string }).name;
        setStatus(name === "NotAllowedError" || name === "SecurityError" ? "denied"
          : name === "NotFoundError" || name === "OverconstrainedError" ? "unavailable" : "error");
      }
    }

    run();
    return () => stopRef.current();
  }, [handleCode]);

  const showVideo = status === "starting" || status === "scanning" || status === "looking_up";

  return (
    <div className="flex flex-col gap-4">
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-black">
        <video ref={video} playsInline muted className={showVideo ? "h-full w-full object-cover" : "hidden"} />
        {showVideo && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-32 w-4/5 rounded-xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        {(status === "starting" || status === "looking_up") && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center">
            <span className="flex items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-sm text-white">
              <Loader2 size={16} className="animate-spin" />
              {status === "starting" ? t("starting") : t("lookingUp")}
            </span>
          </div>
        )}
        {!showVideo && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/90">
            {t(`status.${status}`)}
          </div>
        )}
      </div>
      {status === "scanning" && <p className="text-center text-sm text-muted">{t("hint")}</p>}
      {lookupError && <Alert>{t("lookupError")}</Alert>}

      <form
        className="flex gap-2"
        onSubmit={(e) => { e.preventDefault(); handled.current = false; handleCode(manual); }}
      >
        <Input inputMode="numeric" placeholder={t("manualPlaceholder")} aria-label={t("manualPlaceholder")}
          value={manual} onChange={(e) => setManual(e.target.value)} pattern="[0-9 ]{6,20}" required />
        <Button type="submit" variant="secondary" className="shrink-0" disabled={pending}>{t("manualSubmit")}</Button>
      </form>
    </div>
  );
}
