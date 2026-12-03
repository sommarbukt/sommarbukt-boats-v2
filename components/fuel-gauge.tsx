"use client";
import { useRef } from "react";
import { FUEL_LEVELS } from "@/lib/types";
import { cn } from "@/lib/utils";

// Dial geometry (viewBox 240×140): half circle around (CX, CY), Leer on the left, Voll on the right.
const CX = 120, CY = 124, R = 100, ARC = Math.PI * R;
const LABELS: Record<string, string> = { Leer: "Leer", "1/4": "¼", Halb: "½", "3/4": "¾", Voll: "Voll" };
const point = (idx: number, r: number) => {
  const a = Math.PI - (idx / 4) * Math.PI;
  return { x: CX + r * Math.cos(a), y: CY - r * Math.sin(a) };
};

/** A car-style fuel dial: drag or tap the arc, it snaps to quarters (0, 25, 50, 75, 100 %). */
/** `bare`: no card and no "Tank" label, for use inside a card that already asks about the tank. */
export default function FuelGauge({ value, onChange, bare }: { value: string; onChange: (v: string) => void; bare?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const idx = FUEL_LEVELS.indexOf(value);

  const pick = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 240 - CX;
    const y = CY - ((e.clientY - box.top) / box.height) * 140;
    const deg = Math.max(0, Math.min(180, (Math.atan2(Math.max(y, 0), x) * 180) / Math.PI));
    const next = FUEL_LEVELS[Math.round((180 - deg) / 45)];
    if (next !== value) onChange(next);
  };

  const key = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    onChange(FUEL_LEVELS[Math.max(0, Math.min(4, (idx < 0 ? 2 : idx) + step))]);
  };

  const tip = point(Math.max(idx, 0), R - 24);

  return (
    <div className={cn("flex flex-col items-center justify-center gap-1", bare ? "py-4" : "glass px-5 py-4")}>
      {!bare && <span className="self-start text-[13px] font-semibold tracking-wide text-ink-2">TANK</span>}
      <svg
        ref={ref}
        viewBox="0 0 240 140"
        className="w-full max-w-[260px] cursor-pointer touch-none select-none outline-none"
        role="slider"
        tabIndex={0}
        aria-label="Tankstand"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={Math.max(idx, 0)}
        aria-valuetext={idx < 0 ? "nicht gewählt" : value}
        onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={e => dragging.current && pick(e)}
        onPointerUp={() => { dragging.current = false; }}
        onKeyDown={key}
      >
        <defs>
          <linearGradient id="fuel-arc" x1="0" x2="1">
            <stop offset="0" stopColor="#C2570A" />
            <stop offset="0.35" stopColor="#5B93CC" />
            <stop offset="1" stopColor="#1B2A4A" />
          </linearGradient>
        </defs>
        {/* Track, then the coloured part up to the chosen quarter. */}
        <path d={`M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`} fill="none" stroke="rgba(11,20,38,.08)" strokeWidth="22" strokeLinecap="round" />
        {idx >= 0 && (
          <path d={`M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`} fill="none" stroke="url(#fuel-arc)" strokeWidth="22" strokeLinecap="round"
            strokeDasharray={`${(ARC * idx) / 4} ${ARC + 40}`} className="transition-[stroke-dasharray] duration-300" />
        )}
        {[1, 2, 3].map(i => {
          const a = point(i, R - 11), b = point(i, R + 11);
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeWidth="3" />;
        })}
        {idx >= 0 && (
          <g className="transition-transform duration-300">
            <line x1={CX} y1={CY} x2={tip.x} y2={tip.y} stroke="#0B1426" strokeWidth="6" strokeLinecap="round" />
            <circle cx={CX} cy={CY} r="11" fill="#0B1426" />
          </g>
        )}
      </svg>
      <div className="flex w-full max-w-[260px] justify-between px-1 text-[13px] font-bold text-ink-3">
        <span>Leer</span><span>½</span><span>Voll</span>
      </div>
      <span className="text-[26px] font-extrabold tracking-[-0.03em]">{idx < 0 ? <span className="text-[18px] font-semibold text-ink-3">Zum Einstellen ziehen</span> : LABELS[value]}</span>
    </div>
  );
}
