"use client";
import { cn } from "@/lib/utils";

/** A switch for a whole list row: the label is part of the tap target. */
export default function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left text-[17px] font-medium sm:min-h-[64px] sm:gap-4 sm:px-5 sm:text-[18px] short:min-h-[50px] short:sm:min-h-[54px]"
    >
      <span className="flex-1">{label}</span>
      <span className={cn("relative h-[34px] w-14 shrink-0 rounded-full transition-colors", checked ? "bg-ok" : "bg-ink/15")}>
        <span className={cn("absolute top-[3px] h-7 w-7 rounded-full bg-white shadow-md transition-all duration-200", checked ? "left-[25px]" : "left-[3px]")} />
      </span>
    </button>
  );
}
