"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type SubmitButtonProps = {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
  /** Ask for confirmation before submitting. */
  confirm?: string;
  name?: string;
  value?: string;
};

const variants = {
  primary:
    "bg-brand text-white shadow-[0_10px_24px_-10px_rgb(255_91_0/0.7)] hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 active:bg-brand-press",
  secondary: "border border-white/10 bg-white/[0.04] text-zinc-100 hover:border-white/20 hover:bg-white/[0.08]",
  danger: "border border-red-400/25 bg-red-500/10 text-red-200 hover:border-red-400/50 hover:bg-red-500/20",
};

export function SubmitButton({ children, pendingLabel, variant = "primary", className, confirm, name, value }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-all duration-200 active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "disabled:pointer-events-none disabled:opacity-60",
        variants[variant],
        className,
      )}
    >
      {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
