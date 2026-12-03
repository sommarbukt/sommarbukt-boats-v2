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
      {/* Wide screens: close · title · subtitle · progress in one row, to leave the height to the content. */}
      <header className="lg:flex lg:items-center lg:gap-4 lg:px-8 lg:pb-5 lg:pt-6">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7 short:pt-4 lg:contents">
          <IconButton label="Abbrechen" onClick={onClose}><X className="h-5 w-5" /></IconButton>
          {banner && <div className="mx-3 min-w-0 flex-1 text-center lg:order-2 lg:mx-0 lg:flex-none">{banner}</div>}
          {total > 0 && (
            <div className="flex w-24 shrink-0 gap-1.5 sm:w-48 lg:order-2" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={`Schritt ${step + 1} von ${total}`}>
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={cn("h-[5px] flex-1 rounded-full transition-colors duration-300", i <= step ? "bg-navy" : "bg-ink/[.12]")} />
              ))}
            </div>
          )}
        </div>
        <div className="lg:flex lg:min-w-0 lg:flex-1 lg:items-baseline lg:gap-3">
          <h1 className="px-5 pt-4 text-[32px] sm:px-8 sm:pt-6 sm:text-[40px] short:pt-2 short:text-[28px] short:sm:text-[32px] font-extrabold leading-tight tracking-[-0.035em] [text-wrap:balance] lg:shrink-0 lg:p-0 lg:text-[32px]">{title}</h1>
          {sub && <p className="px-5 pb-4 text-[16px] text-ink-2 sm:px-8 sm:pb-6 sm:text-[18px] short:pb-3 short:sm:text-[16px] lg:truncate lg:p-0 lg:text-[17px]">{sub}</p>}
        </div>
      </header>
      <div key={step} className="step-enter flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4 sm:gap-5 sm:px-8 sm:pb-5 short:gap-3 short:pb-3 [&>*]:shrink-0">{children}</div>
      {primary && (
        <div className="flex gap-3 px-5 pb-5 pt-1 sm:px-8 sm:pb-8 short:pb-4">
          {onBack && <Button size="lg" variant="glass" aria-label="Zurück" title="Zurück" onClick={onBack} className="w-16 shrink-0 px-0"><ArrowLeft className="h-6 w-6" strokeWidth={2.4} /></Button>}
          <Button size="lg" className="flex-1" onClick={primary.onClick} disabled={primary.disabled}>{primary.label}</Button>
        </div>
      )}
    </div>
  );
}
