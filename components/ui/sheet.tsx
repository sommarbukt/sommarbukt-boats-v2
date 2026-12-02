"use client";
import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";
import { IconButton } from "@/components/ui/button";

/** Bottom sheet over a dimmed, blurred backdrop. Its content may scroll; the page never does. */
export default function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-sm" onClick={onClose} />
      <div className={`glass-strong sheet-enter relative mx-auto flex w-full max-w-3xl flex-col rounded-b-none ${tall ? "h-[88dvh]" : "max-h-[85dvh]"}`}>
        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
          <IconButton label="Schließen" onClick={onClose}><X className="h-5 w-5" /></IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">{children}</div>
      </div>
    </div>
  );
}
