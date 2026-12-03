"use client";
import { addDays, cn } from "@/lib/utils";

/** Two weeks as a 7-column grid: every day visible at once, nothing to swipe or cut off. */
export default function DayStrip({ value, onChange, from, count = 14, label }: {
  value: string; onChange: (day: string) => void; from: string; count?: number; label: string;
}) {
  const days = Array.from({ length: count }, (_, i) => addDays(from, i));

  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-7 gap-1.5 sm:gap-2">
      {days.map(day => {
        const d = new Date(`${day}T12:00`);
        const on = day === value;
        return (
          <button
            key={day}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}
            onClick={() => onChange(day)}
            className={cn(
              "flex h-14 min-w-0 flex-col items-center justify-center rounded-xl transition active:scale-95 sm:h-[60px] sm:rounded-2xl",
              on ? "bg-navy text-white shadow-lift" : "bg-ink/[.06] text-ink hover:bg-ink/10"
            )}
          >
            <span className={cn("text-[11px] font-semibold sm:text-[12px]", on ? "text-white/75" : "text-ink-2")}>
              {d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "")}
            </span>
            <span className="text-[17px] font-bold leading-tight sm:text-[19px]">{d.getDate()}</span>
          </button>
        );
      })}
    </div>
  );
}
