"use client";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** iOS-style inset grouped list on glass. */
export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("glass divide-y divide-ink/[.07] overflow-hidden", className)}>{children}</div>;
}

export function Row({ label, children, className, onClick, htmlFor }: {
  label?: string; children?: ReactNode; className?: string; onClick?: () => void; htmlFor?: string;
}) {
  const content = (
    <>
      {label && <label htmlFor={htmlFor} className="w-24 shrink-0 text-[16px] text-ink-2 sm:w-36 sm:text-[17px]">{label}</label>}
      {children}
    </>
  );
  const cls = cn("flex min-h-[56px] w-full items-center gap-3 px-4 text-left text-[17px] sm:min-h-[64px] sm:gap-4 sm:px-5 sm:text-[18px] short:min-h-[50px] short:sm:min-h-[54px]", className);
  return onClick
    ? <button type="button" onClick={onClick} className={cn(cls, "transition hover:bg-white/40")}>{content}</button>
    : <div className={cls}>{content}</div>;
}
