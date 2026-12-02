"use client";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegOption { value: string; label: ReactNode; sub?: string; disabled?: boolean }

export default function Segmented({ options, value, onChange, label, className, compact }: {
  options: SegOption[]; value: string; onChange: (v: string) => void; label: string; className?: string; compact?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex gap-1 rounded-2xl bg-ink/[.06] p-1", className)}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-w-0 flex-1 rounded-xl px-1 text-center font-semibold sm:px-2 transition disabled:opacity-35",
              compact ? "py-2.5 text-[14px] leading-tight [hyphens:auto] sm:text-[16px]" : "py-3 text-[16px] sm:py-3.5 sm:text-[17px]",
              on ? "bg-white text-ink shadow-[0_2px_8px_rgba(27,42,74,.12)]" : "text-ink-2 hover:text-ink"
            )}
          >
            {o.label}
            {o.sub && <span className="mt-0.5 block text-[14px] font-medium text-ink-3">{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}
