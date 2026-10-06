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
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

const baseClasses = cn(
  "group/btn inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-[15px] font-bold text-white",
  "shadow-[0_10px_24px_-10px_rgb(255_91_0/0.7)] transition-all duration-200",
  "hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[0_14px_30px_-10px_rgb(255_91_0/0.85)]",
  "active:translate-y-0 active:scale-[0.98] active:bg-brand-press active:shadow-none",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
  "disabled:pointer-events-none disabled:opacity-50",
);

export function Button({
  children,
  icon: Icon,
  href,
  fullWidth,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = cn(baseClasses, fullWidth && "w-full", className);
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
