"use client";
import { ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";
import Button, { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One screen of a wizard: close + progress on top, a large title, the step's
 * content filling the rest, and one primary action at the bottom. The page
 * itself never scrolls; the content area only scrolls on screens too small for it.
 */
export default function WizardShell({ step, total, title, sub, onClose, onBack, primary, banner, children }: {
  step: number; total: number; title: string; sub?: ReactNode;
  onClose: () => void; onBack?: () => void;
  primary?: { label: ReactNode; onClick: () => void; disabled?: boolean };
  banner?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7">
        <IconButton label="Abbrechen" onClick={onClose}><X className="h-5 w-5" /></IconButton>
        {total > 0 && (
          <div className="flex w-32 gap-1.5 sm:w-48" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={`Schritt ${step + 1} von ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={cn("h-[5px] flex-1 rounded-full transition-colors duration-300", i <= step ? "bg-navy" : "bg-ink/[.12]")} />
            ))}
          </div>
        )}
      </div>
      <h1 className="px-5 pt-4 text-[32px] sm:px-8 sm:pt-6 sm:text-[40px] font-extrabold leading-tight tracking-[-0.035em] [text-wrap:balance]">{title}</h1>
      {sub && <p className="px-5 pb-4 text-[16px] text-ink-2 sm:px-8 sm:pb-6 sm:text-[18px]">{sub}</p>}
      {banner && <div className="px-5 pb-3 sm:px-8 sm:pb-4">{banner}</div>}
      <div key={step} className="step-enter flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4 sm:gap-5 sm:px-8 sm:pb-5 [&>*]:shrink-0">{children}</div>
      {primary && (
        <div className="flex gap-3 px-5 pb-5 pt-1 sm:px-8 sm:pb-8">
          {onBack && <IconButton label="Zurück" onClick={onBack} className="h-16 w-16 rounded-[20px] text-ink"><ArrowLeft className="h-6 w-6" /></IconButton>}
          <Button size="lg" className="flex-1" onClick={primary.onClick} disabled={primary.disabled}>{primary.label}</Button>
        </div>
      )}
    </div>
  );
}
