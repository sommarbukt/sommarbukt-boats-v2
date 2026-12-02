"use client";
import { useState } from "react";
import { Camera, Check, RotateCcw } from "lucide-react";
import StoredImg from "@/components/stored-img";
import { readAndCompressImage } from "@/lib/image";
import { uploadDataUrl } from "@/lib/upload";
import { cn, getErrorMessage } from "@/lib/utils";

/**
 * Takes a photo with the back camera and uploads it to the id-photos bucket.
 * `keyFor` must return a fresh key per shot: storage has no overwrite policy.
 */
export default function PhotoTile({ label, path, onChange, keyFor, className, compact }: {
  label: string; path: string; onChange: (path: string) => void; keyFor: () => string; className?: string;
  /** Narrow tile: the done badge shows only the check mark. */
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const upload = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await readAndCompressImage(file, { maxSize: 1000, quality: 0.72 });
      onChange(await uploadDataUrl(dataUrl, "id-photos", keyFor()));
    } catch (err) {
      alert(`Foto-Upload fehlgeschlagen: ${getErrorMessage(err)} Bitte noch einmal versuchen.`);
    } finally {
      setBusy(false);
      input.value = "";
    }
  };

  const picker = (
    <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={e => upload(e.target)} />
  );

  if (path) {
    return (
      <div className={cn("glass relative overflow-hidden p-2.5", className)}>
        <StoredImg path={path} className="h-full w-full rounded-2xl object-cover" />
        <span className="absolute bottom-4 left-4 flex sm:bottom-5 sm:left-5 items-center gap-1.5 rounded-full bg-white/90 p-1.5 sm:pr-3 text-[15px] font-semibold text-ink">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-ok text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>
          <span className={compact ? "sr-only" : "hidden sm:inline"}>{label}</span>
        </span>
        <label className="absolute bottom-4 right-4 flex sm:bottom-5 sm:right-5 cursor-pointer items-center gap-1.5 rounded-full bg-ink/60 px-3 py-1.5 text-[15px] font-medium text-white backdrop-blur">
          <RotateCcw className="h-4 w-4" /> {busy ? "Lädt…" : "Neu"}
          {picker}
        </label>
      </div>
    );
  }

  return (
    <label className={cn(
      "relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-fjord/35 bg-white/30 px-2 text-center text-[16px] font-semibold sm:text-[18px] text-fjord transition hover:bg-white/50",
      className
    )}>
      <Camera className="h-9 w-9" strokeWidth={1.8} />
      {busy ? "Lädt hoch…" : label}
      {picker}
    </label>
  );
}
