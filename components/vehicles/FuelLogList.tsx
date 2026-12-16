import { Fuel } from "lucide-react";
import { CancelledBadge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatShortDate } from "@/lib/dates";
import { formatConso, formatKm, formatLitres, type FuelLogDTO } from "@/lib/fuel";
import { cn, formatMoney } from "@/lib/utils";
import { CancelFuelButton } from "./FuelModals";

const LIMIT = 50;

/** Fill-ups, most recent first. `manage`: office view, with who recorded each one and its cancel button. */
export function FuelLogList({ logs, manage }: { logs: FuelLogDTO[]; manage?: boolean }) {
  if (logs.length === 0) return <EmptyState icon={Fuel} title="Aucun plein enregistré" />;
  return (
    <>
      <ul className="divide-y divide-white/[0.06]">
        {logs.slice(0, LIMIT).map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-semibold text-white">{f.vehicle.name}</span>
                {f.cancelled ? (
                  <CancelledBadge />
                ) : (
                  f.conso !== null && <span className="font-semibold text-zinc-200 tabular-nums">{formatConso(f.conso)}</span>
                )}
              </p>
              <p className="text-xs text-zinc-400 tabular-nums">
                {[formatShortDate(f.date), formatLitres(f.litres), formatKm(f.km), manage && f.recordedBy].filter(Boolean).join(" · ")}
              </p>
              {f.cancelled && (
                <p className="text-xs text-zinc-400">
                  Motif : {f.cancelled.reason}
                  {f.cancelled.by && ` (${f.cancelled.by}, ${formatShortDate(f.cancelled.at)})`}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className={cn("text-sm font-bold tabular-nums", f.cancelled ? "text-zinc-500 line-through" : "text-white")}>
                {formatMoney(f.montant)}
              </span>
              {manage && !f.cancelled && <CancelFuelButton log={f} />}
            </div>
          </li>
        ))}
      </ul>
      {logs.length > LIMIT && (
        <p className="mt-4 text-xs text-zinc-400">
          Les {LIMIT} plus récents sur {logs.length}.
        </p>
      )}
    </>
  );
}
