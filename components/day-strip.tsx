"use client";
import { useEffect, useRef, useState } from "react";
import { addDays, cn } from "@/lib/utils";

const FADE = "40px";

/**
 * Seven days fill the width, more days swipe in from the side.
 * The edge that hides more days fades out, so it reads as scrollable.
 */
export default function DayStrip({ value, onChange, from, count = 14, label }: {
  value: string; onChange: (day: string) => void; from: string; count?: number; label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const days = Array.from({ length: count }, (_, i) => addDays(from, i));

  const measure = () => {
    const el = ref.current;
    if (!el) return;
    setMore({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
  };

  // Bring the chosen day into view without scrolling the page itself.
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (el && ref.current) ref.current.scrollLeft = el.offsetLeft - ref.current.clientWidth / 2 + el.clientWidth / 2;
    measure();
  }, [value, count, from]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const mask = `linear-gradient(to right, ${more.left ? "transparent" : "#000"}, #000 ${FADE}, #000 calc(100% - ${FADE}), ${more.right ? "transparent" : "#000"})`;

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      onScroll={measure}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
      className="flex snap-x gap-1.5 overflow-x-auto [scrollbar-width:none] sm:gap-2 [&::-webkit-scrollbar]:hidden"
    >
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
              // Exactly seven per row: (width − six gaps) / 7.
              "flex h-14 shrink-0 basis-[calc((100%-36px)/7)] snap-start flex-col items-center justify-center rounded-xl transition active:scale-95 sm:h-[60px] sm:basis-[calc((100%-48px)/7)] sm:rounded-2xl",
              on ? "bg-navy text-white" : "bg-ink/[.06] text-ink hover:bg-ink/10"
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
