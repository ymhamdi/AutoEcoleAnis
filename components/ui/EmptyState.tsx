import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
      <Icon aria-hidden="true" className="size-7 text-zinc-500" strokeWidth={1.5} />
      <p className="text-sm font-semibold text-zinc-300">{title}</p>
      {children && <div className="text-sm text-zinc-400">{children}</div>}
    </div>
  );
}
