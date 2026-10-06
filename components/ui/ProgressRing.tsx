import type { CSSProperties, ReactNode } from "react";
import { clampPercent, cn } from "@/lib/utils";

type ProgressRingProps = {
  /** Progress value, 0–100. Values outside the range are clamped. */
  value: number;
  /** Accessible name announced by screen readers. */
  label: string;
  /** Stroke thickness in viewBox units (the ring is drawn on a 100×100 grid). */
  strokeWidth?: number;
  /** Size the ring with Tailwind classes, e.g. `size-28 md:size-36`. */
  className?: string;
  /** Centered content — usually the formatted value. */
  children?: ReactNode;
};

const VIEWBOX = 100;

export function ProgressRing({
  value,
  label,
  strokeWidth = 10,
  className,
  children,
}: ProgressRingProps) {
  const percent = clampPercent(value);
  const radius = (VIEWBOX - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("relative grid shrink-0 place-items-center", className ?? "size-32")}
    >
      <svg
        viewBox={`0 0 ${VIEWBOX} ${VIEWBOX}`}
        className="absolute inset-0 size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={VIEWBOX / 2}
          cy={VIEWBOX / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-white/[0.07]"
        />
        {percent > 0 && (
          <circle
            cx={VIEWBOX / 2}
            cy={VIEWBOX / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ "--ring-circumference": circumference } as CSSProperties}
            className="stroke-brand drop-shadow-[0_0_6px_rgb(255_91_0/0.45)] animate-ring-fill motion-reduce:animate-none"
          />
        )}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
