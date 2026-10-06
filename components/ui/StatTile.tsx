import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StatTileProps = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  /** Emphasise with the brand colour (e.g. something needing attention). */
  highlight?: boolean;
  index?: number;
};

export function StatTile({ label, value, hint, icon: Icon, highlight, index = 0 }: StatTileProps) {
  return (
    <div
      style={{ animationDelay: `${80 + index * 60}ms` }}
      className={cn(
        "relative flex animate-fade-up flex-col gap-3 overflow-hidden rounded-2xl border bg-surface/80 p-5 motion-reduce:animate-none",
        highlight ? "border-brand/30" : "border-white/[0.06]",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-zinc-400">{label}</p>
        <span className={cn("grid size-9 place-items-center rounded-lg", highlight ? "bg-brand text-white" : "bg-brand/10 text-brand")}>
          <Icon aria-hidden="true" className="size-[18px]" strokeWidth={2} />
        </span>
      </div>
      <p className="text-3xl font-extrabold tracking-tight text-white tabular-nums">{value}</p>
      {hint && <p className="text-xs text-zinc-400">{hint}</p>}
    </div>
  );
}
