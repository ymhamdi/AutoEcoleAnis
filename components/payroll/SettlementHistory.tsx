import Link from "next/link";
import { History } from "lucide-react";
import { CancelledBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDuration, formatMonth, formatShortDate } from "@/lib/dates";
import type { SettlementDTO } from "@/lib/payroll";
import { cn, formatMoney } from "@/lib/utils";

const LIMIT = 50;

type SettlementHistoryProps = {
  settlements: SettlementDTO[];
  /** Page showing a month in detail. */
  basePath: string;
  showInstructor?: boolean;
  index?: number;
};

export function SettlementHistory({ settlements, basePath, showInstructor, index }: SettlementHistoryProps) {
  const shown = settlements.slice(0, LIMIT);
  return (
    <Card title="Paies réglées" index={index}>
      {shown.length > 0 ? (
        <>
          <ul className="divide-y divide-white/[0.06]">
            {shown.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <Link
                      href={`${basePath}?mois=${s.month}`}
                      className="font-semibold text-white transition-colors first-letter:uppercase hover:text-brand"
                    >
                      {showInstructor ? `${s.instructor.name} · ${formatMonth(s.month)}` : formatMonth(s.month)}
                    </Link>
                    {s.cancelled && <CancelledBadge label="Annulée" />}
                  </p>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {s.minutes > 0 ? formatDuration(s.minutes) : "0 h"} · brut {formatMoney(s.gross)} · réglée le{" "}
                    {formatShortDate(s.settledAt)}
                    {s.settledBy && ` par ${s.settledBy}`}
                  </p>
                  {s.cancelled && (
                    <p className="text-xs text-zinc-400">
                      Motif : {s.cancelled.reason}
                      {s.cancelled.by && ` (${s.cancelled.by}, ${formatShortDate(s.cancelled.at)})`}
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    "shrink-0 text-sm font-bold tabular-nums",
                    s.cancelled ? "text-zinc-500 line-through" : "text-emerald-300",
                  )}
                >
                  {formatMoney(s.net)}
                </span>
              </li>
            ))}
          </ul>
          {settlements.length > LIMIT && (
            <p className="mt-4 text-xs text-zinc-400">
              Les {LIMIT} plus récentes sur {settlements.length}. Changez de mois pour voir les autres.
            </p>
          )}
        </>
      ) : (
        <EmptyState icon={History} title="Aucune paie réglée pour l'instant" />
      )}
    </Card>
  );
}
