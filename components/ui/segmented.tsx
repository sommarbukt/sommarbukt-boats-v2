"use client";
import { ReactNode, useState } from "react";
import { cn } from "@/lib/utils";

export interface SegOption { value: string; label: ReactNode; sub?: string; disabled?: boolean }

/**
 * iOS-style segmented control: one white thumb glides to the chosen option.
 * `slide`: drag a finger across and the thumb snaps from option to option.
 */
export default function Segmented({ options, value, onChange, label, className, compact, slide }: {
  options: SegOption[]; value: string; onChange: (v: string) => void; label: string; className?: string; compact?: boolean; slide?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  const n = options.length;
  const idx = options.findIndex(o => o.value === value);

  // Options are equal width: p-1 (4px) padding, gap-1 (4px) between them.
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - r.left - 4) / (r.width - 4)) * n);
    const o = options[Math.max(0, Math.min(n - 1, i))];
    if (o && !o.disabled && o.value !== value) onChange(o.value);
  };
  const release = () => setPressed(false);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("relative flex gap-1 rounded-2xl bg-ink/[.06] p-1", slide && "cursor-pointer touch-pan-y select-none", className)}
      {...(slide && {
        onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); setPressed(true); pick(e); },
        onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => pressed && pick(e),
        onPointerUp: release, onPointerCancel: release,
      })}
    >
      {idx >= 0 && (
        <span
          aria-hidden
          className={cn(
            "absolute bottom-1 left-1 top-1 rounded-xl bg-white shadow-[0_3px_10px_rgba(27,42,74,.14),0_1px_2px_rgba(27,42,74,.08)]",
            "transition-[transform,scale] duration-300 ease-[cubic-bezier(.3,1.35,.5,1)] motion-reduce:transition-none"
          )}
          style={{ width: `calc((100% - ${8 + 4 * (n - 1)}px) / ${n})`, transform: `translateX(calc(${idx} * (100% + 4px)))`, scale: pressed ? "0.95" : "1" }}
        />
      )}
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
              "relative min-w-0 flex-1 rounded-xl px-1 text-center font-semibold transition-colors sm:px-2 disabled:opacity-35",
              compact ? "py-2.5 text-[14px] leading-tight [hyphens:auto] sm:text-[16px]" : "py-3 text-[16px] sm:py-3.5 sm:text-[17px]",
              on ? "text-ink" : "text-ink-2 hover:text-ink"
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
