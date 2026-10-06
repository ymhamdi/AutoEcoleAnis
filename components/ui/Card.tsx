import type { CSSProperties, ReactNode } from "react";
import { cn, slugify } from "@/lib/utils";

type CardProps = {
  title: string;
  /** Optional element rendered at the right of the header (link, menu…). */
  action?: ReactNode;
  /** Large decorative icon faded into the top-right corner. */
  watermark?: ReactNode;
  className?: string;
  /** Stagger index for the entrance animation. */
  index?: number;
  children: ReactNode;
};

export function Card({ title, action, watermark, className, index = 0, children }: CardProps) {
  const headingId = `card-${slugify(title)}`;

  return (
    <section
      aria-labelledby={headingId}
      style={{ animationDelay: `${120 + index * 80}ms` } as CSSProperties}
      className={cn(
        "group/card relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-surface/80 p-5 sm:p-6",
        "shadow-[inset_0_1px_0_0_rgb(255_255_255/0.04),0_24px_48px_-24px_rgb(0_0_0/0.7)] backdrop-blur-sm",
        "transition-[border-color,box-shadow] duration-300 hover:border-white/[0.1]",
        "animate-fade-up motion-reduce:animate-none",
        className,
      )}
    >
      {watermark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-5 -top-5 text-white/[0.045] transition-transform duration-700 ease-out group-hover/card:-rotate-6 group-hover/card:scale-105 [&>svg]:size-28 sm:[&>svg]:size-32"
        >
          {watermark}
        </div>
      )}

      <header className="relative mb-4 flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className="text-[15px] font-extrabold uppercase tracking-wide text-white sm:text-base"
        >
          {title}
        </h2>
        {action}
      </header>

      <div className="relative flex flex-1 flex-col">{children}</div>
    </section>
  );
}
