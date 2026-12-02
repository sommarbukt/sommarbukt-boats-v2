"use client";
import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, forwardRef } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "fjord" | "glass" | "danger";
  size?: "sm" | "md" | "lg";
}

const Button = forwardRef<HTMLButtonElement, Props>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const base = "inline-flex items-center justify-center gap-2 font-semibold transition active:scale-[0.98] disabled:opacity-35 disabled:pointer-events-none";
    const variants = {
      primary: "bg-navy text-white shadow-lift hover:bg-navy-dark",
      fjord: "bg-fjord text-white shadow-lift hover:brightness-95",
      glass: "bg-white/60 border border-white/80 text-ink hover:bg-white/80",
      danger: "bg-danger-soft text-danger hover:bg-danger/15",
    };
    const sizes = {
      sm: "h-11 px-4 rounded-2xl text-[16px]",
      md: "h-14 px-5 rounded-[18px] text-[18px]",
      lg: "h-16 px-6 rounded-[20px] text-[19px]",
    };
    return <button ref={ref} type={type} className={cn(base, variants[variant], sizes[size], className)} {...props} />;
  }
);
Button.displayName = "Button";
export default Button;

export function IconButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/80 bg-white/60 text-ink-2 transition hover:bg-white/80 active:scale-95", className)}
      {...props}
    >
      {children}
    </button>
  );
}
