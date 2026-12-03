"use client";
import { useEffect, useRef } from "react";
import { addDays, cn } from "@/lib/utils";

/** A row of day chips to swipe through; one tap picks the day. */
export default function DayStrip({ value, onChange, from, count = 14, label }: {
  value: string; onChange: (day: string) => void; from: string; count?: number; label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const days = Array.from({ length: count }, (_, i) => addDays(from, i));

  // Bring the chosen day into view without scrolling the page itself.
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (el && ref.current) ref.current.scrollLeft = el.offsetLeft - ref.current.clientWidth / 2 + el.clientWidth / 2;
  }, [value]);

  return (
    <div ref={ref} role="radiogroup" aria-label={label} className="flex snap-x gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
              "flex h-16 w-[52px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl transition active:scale-95",
              on ? "bg-navy text-white shadow-lift" : "bg-ink/[.06] text-ink hover:bg-ink/10"
            )}
          >
            <span className={cn("text-[12px] font-semibold", on ? "text-white/75" : "text-ink-2")}>
              {d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "")}
            </span>
            <span className="text-[19px] font-bold leading-tight">{d.getDate()}</span>
          </button>
        );
      })}
    </div>
  );
}
