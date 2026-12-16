import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, formatMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Previous / next month links (`?mois=2026-11`), up to the current month. */
export function MonthNav({ basePath, month, currentMonth }: { basePath: string; month: string; currentMonth: string }) {
  const href = (m: string) => (m === currentMonth ? basePath : `${basePath}?mois=${m}`);
  return (
    <div className="flex items-center gap-1">
      {month !== currentMonth && (
        <Link href={basePath} className="mr-2 text-sm font-semibold text-brand hover:text-brand-hover">
          Ce mois-ci
        </Link>
      )}
      <MonthLink href={href(addMonths(month, -1))} label="Mois précédent" icon={ChevronLeft} />
      <h2 className="min-w-36 text-center text-sm font-bold text-white first-letter:uppercase">{formatMonth(month)}</h2>
      <MonthLink href={month < currentMonth ? href(addMonths(month, 1)) : undefined} label="Mois suivant" icon={ChevronRight} />
    </div>
  );
}

function MonthLink({ href, label, icon: Icon }: { href?: string; label: string; icon: typeof ChevronLeft }) {
  const classes = "grid size-9 place-items-center rounded-xl border border-white/10 text-zinc-300";
  if (!href) {
    return (
      <span aria-hidden="true" className={cn(classes, "opacity-35")}>
        <Icon className="size-4" />
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={cn(
        classes,
        "transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
    </Link>
  );
}
