import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type ButtonProps = {
  children: ReactNode;
  icon?: LucideIcon;
  /** Renders an anchor instead of a button when provided. */
  href?: string;
  fullWidth?: boolean;
  variant?: "primary" | "secondary";
  size?: "md" | "sm";
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

const baseClasses = cn(
  "group/btn inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-bold transition-all duration-200",
  "active:translate-y-0 active:scale-[0.98]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
  "disabled:pointer-events-none disabled:opacity-50",
);

const variants = {
  primary: cn(
    "bg-brand text-white shadow-[0_10px_24px_-10px_rgb(255_91_0/0.7)]",
    "hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_14px_30px_-10px_rgb(255_91_0/0.85)]",
    "active:bg-brand-press active:shadow-none",
  ),
  secondary: "border border-white/10 bg-white/[0.04] text-zinc-100 hover:border-white/20 hover:bg-white/[0.08] hover:text-white",
};

const sizes = {
  md: "px-5 py-3 text-[15px]",
  sm: "h-9 px-3.5 text-sm",
};

export function Button({
  children,
  icon: Icon,
  href,
  fullWidth,
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = cn(baseClasses, variants[variant], sizes[size], fullWidth && "w-full", className);
  const content = (
    <>
      {children}
      {Icon && (
        <Icon
          aria-hidden="true"
          className="size-4 transition-transform duration-200 group-hover/btn:translate-x-0.5"
          strokeWidth={2.5}
        />
      )}
    </>
  );

  if (href) {
    return href.startsWith("/") ? (
      <Link href={href} className={classes}>
        {content}
      </Link>
    ) : (
      <a href={href} className={classes}>
        {content}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...rest}>
      {content}
    </button>
  );
}
