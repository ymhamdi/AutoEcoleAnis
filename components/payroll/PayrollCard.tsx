import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Info } from "lucide-react";
import { CancelledBadge, CategoryBadge, KindBadge, StatusBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { PHASE_LABELS, PHASES } from "@/lib/appointments";
import { formatDuration, formatOfMonth, formatShortDate, formatTimeRange, toDateKey } from "@/lib/dates";
import { canSettle, settlementKey, type PayLine, type PayrollMonth } from "@/lib/payroll";
import { cn, formatMoney } from "@/lib/utils";
import { AdvanceButton, CancelAdvanceButton, CancelSettlementButton, SettleButton } from "./PayrollModals";

const hours = (minutes: number) => (minutes > 0 ? formatDuration(minutes) : "0 h");

type PayrollCardProps = {
  payroll: PayrollMonth;
  title: string;
  /** Office view: advances, settlement and cancellation. Needs <PayrollModals> around it. */
  manage?: boolean;
  index?: number;
};

/** One instructor's pay for one month: hours per phase, rates, advances and net. */
export function PayrollCard({ payroll: p, title, manage, index }: PayrollCardProps) {
  const settleable = canSettle(p);
  const notes: ReactNode[] = [];
  if (p.toValidate > 0) {
    notes.push(
      `${p.toValidate} séance${p.toValidate > 1 ? "s passées restent" : " passée reste"} à valider : ${p.toValidate > 1 ? "elles ne sont pas comptées" : "elle n'est pas comptée"}.`,
    );
  }
  if (manage && p.blockedBy) {
    notes.push(
      <>
        Réglez d&apos;abord la{" "}
        <Link href={`/moniteurs?mois=${p.blockedBy}`} className="font-semibold text-brand hover:text-brand-hover">
          paie {formatOfMonth(p.blockedBy)}
        </Link>
        .
      </>,
    );
  }

  return (
    <Card
      title={title}
      index={index}
      action={
        p.settlement ? (
          <StatusBadge status="effectue" label="Réglée" />
        ) : settleable || p.blockedBy ? (
          <StatusBadge status="planifie" label="À régler" />
        ) : undefined
      }
    >
      <dl className="grid grid-cols-3 gap-2 text-center sm:gap-3">
        {PHASES.map((phase) => (
          <div key={phase} className="rounded-xl bg-white/[0.04] px-2 py-3">
            <dt className="text-xs text-zinc-400">H. {PHASE_LABELS[phase]}</dt>
            <dd className="mt-0.5 text-lg font-extrabold text-white tabular-nums">{hours(p.minutesByPhase[phase])}</dd>
          </div>
        ))}
      </dl>

      <dl className="mt-5 space-y-2 text-sm text-zinc-300 tabular-nums">
        {p.byRate.map((r) => (
          <Row key={r.rate} label={`${hours(r.minutes)} × ${r.rate} DT`} value={formatMoney(r.amount)} />
        ))}
        {p.late.minutes > 0 && (
          <Row label={`dont séances de mois déjà réglés (${hours(p.late.minutes)})`} value={formatMoney(p.late.amount)} muted />
        )}
        <Row label="Salaire brut" value={formatMoney(p.gross)} strong />
        {p.advancesTotal > 0 && <Row label="Avances" value={formatMoney(-p.advancesTotal)} />}
        {p.carriedIn > 0 && <Row label="Avances reportées de la paie précédente" value={formatMoney(-p.carriedIn)} />}
        <div className="flex items-baseline justify-between gap-3 border-t border-white/[0.06] pt-3 text-white">
          <dt className="font-bold">{p.settlement ? "Net payé" : "Net à payer"}</dt>
          <dd className="text-2xl font-extrabold">{formatMoney(p.net)}</dd>
        </div>
        {p.carriedOut > 0 && <Row label="Avances reportées sur la prochaine paie" value={formatMoney(p.carriedOut)} warning />}
      </dl>

      {notes.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm text-amber-200">
          {notes.map((note, i) => (
            <li key={i} className="flex items-start gap-2">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-300" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      )}

      {p.advances.length > 0 && (
        <Details summary={`Avances (${p.advances.length})`}>
          {p.advances.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0 text-xs text-zinc-400">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className={cn("font-semibold tabular-nums", a.cancelled ? "text-zinc-500 line-through" : "text-white")}>
                    {formatMoney(a.amount)}
                  </span>
                  {a.cancelled && <CancelledBadge label="Annulée" />}
                </p>
                <p className="tabular-nums">
                  {formatShortDate(a.date)}
                  {a.recordedBy && ` · ${a.recordedBy}`}
                </p>
                {a.cancelled && (
                  <p>
                    Motif : {a.cancelled.reason}
                    {a.cancelled.by && ` (${a.cancelled.by}, ${formatShortDate(a.cancelled.at)})`}
                  </p>
                )}
              </div>
              {manage && !a.cancelled && !p.settlement && <CancelAdvanceButton instructor={p.instructor} advance={a} />}
            </li>
          ))}
        </Details>
      )}

      {p.lines.length > 0 && (
        <Details summary={`Séances ${p.settlement ? "payées" : "à payer"} (${p.lines.length})`}>
          {p.lines.map((l) => (
            <LineRow key={`${l.kind} ${l.startsAt}`} line={l} />
          ))}
        </Details>
      )}

      {p.settlement && (
        <p className="mt-4 text-xs text-zinc-400">
          Réglée le {formatShortDate(p.settlement.settledAt)}
          {p.settlement.settledBy && ` par ${p.settlement.settledBy}`}
        </p>
      )}

      {manage && (
        <div className="mt-auto flex flex-wrap justify-end gap-2 pt-5">
          <AdvanceButton instructor={p.instructor} />
          {p.settlement?.isLast && <CancelSettlementButton settlement={p.settlement} />}
          {settleable && (
            <SettleButton
              preview={{
                instructor: p.instructor,
                month: p.month,
                gross: p.gross,
                deductions: p.advancesTotal + p.carriedIn,
                net: p.net,
                carriedOut: p.carriedOut,
                toValidate: p.toValidate,
                expected: settlementKey(p),
              }}
            />
          )}
        </div>
      )}
    </Card>
  );
}

type RowProps = { label: string; value: string; strong?: boolean; muted?: boolean; warning?: boolean };

function Row({ label, value, strong, muted, warning }: RowProps) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3",
        strong && "font-semibold text-white",
        muted && "text-xs text-zinc-400",
        warning && "text-amber-200",
      )}
    >
      <dt>{label}</dt>
      <dd className="shrink-0">{value}</dd>
    </div>
  );
}

function LineRow({ line: l }: { line: PayLine }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5">
          <KindBadge kind={l.kind} short />
          {l.kind !== "code" && <CategoryBadge category={l.category} short />}
        </p>
        <p className="mt-1 text-xs text-zinc-400 tabular-nums">
          {formatShortDate(l.startsAt)} · {formatTimeRange(l.startsAt, l.endsAt)}
          {l.late && <span className="text-amber-200"> · validée après la paie {formatOfMonth(toDateKey(new Date(l.startsAt)).slice(0, 7))}</span>}
        </p>
      </div>
      <div className="shrink-0 text-right text-sm tabular-nums">
        <p className="font-semibold text-white">{formatMoney(l.amount)}</p>
        <p className="text-xs text-zinc-400">
          {hours(l.minutes)} × {l.rate} DT
        </p>
      </div>
    </li>
  );
}

function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group mt-4 border-t border-white/[0.06] pt-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-zinc-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown aria-hidden="true" className="size-4 text-zinc-400 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="mt-1 divide-y divide-white/[0.06]">{children}</ul>
    </details>
  );
}
