"use client";
import { FUEL_LEVELS } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Reads like a fuel gauge: empty left, full right, filled up to the chosen level. */
export default function FuelGauge({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const idx = FUEL_LEVELS.indexOf(value);
  return (
    <div className="glass flex items-center gap-3 px-4 py-4 sm:gap-5 sm:px-5 short:py-3">
      <span className="w-11 shrink-0 text-[16px] font-semibold sm:w-14 sm:text-[18px]">Tank</span>
      <div role="radiogroup" aria-label="Tankstand" className="grid flex-1 grid-cols-5 gap-1.5">
        {FUEL_LEVELS.map((l, i) => (
          <button key={l} type="button" role="radio" aria-checked={i === idx} onClick={() => onChange(l)} className="group flex flex-col items-stretch gap-2">
            <span className={cn(
              "h-10 transition-colors sm:h-11",
              i === 0 ? "rounded-l-xl rounded-r-[5px]" : i === FUEL_LEVELS.length - 1 ? "rounded-l-[5px] rounded-r-xl" : "rounded-[5px]",
              i <= idx ? "bg-navy" : "bg-ink/10 group-hover:bg-ink/15"
            )} />
            <span className={cn("text-center text-[13px] sm:text-[15px]", i === idx ? "font-bold text-ink" : "text-ink-2")}>{l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
