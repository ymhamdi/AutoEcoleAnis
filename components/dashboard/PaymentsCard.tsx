import { ArrowLeftRight, CircleDollarSign, CreditCard } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { CardLink } from "@/components/ui/CardLink";
import { formatShortDate } from "@/lib/dates";
import type { Transaction } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";

type PaymentsCardProps = {
  transactions: Transaction[];
  balance: number;
  currency: string;
  index?: number;
};

export function PaymentsCard({ transactions, balance, currency, index }: PaymentsCardProps) {
  return (
    <Card
      title="Paiements & Factures"
      index={index}
      watermark={<CreditCard strokeWidth={1.5} />}
      action={<CardLink href="#factures" label="Voir toutes les factures" />}
    >
      {transactions.length > 0 ? (
        <ul className="mb-4 divide-y divide-white/[0.06]">
          {transactions.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} currency={currency} />
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-zinc-400">Aucune transaction récente.</p>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.035] px-4 py-3">
        <span className="text-sm font-medium text-zinc-400">Solde</span>
        <span
          className={cn(
            "text-lg font-extrabold tabular-nums sm:text-xl",
            balance < 0 ? "text-brand" : "text-white",
          )}
        >
          {formatMoney(balance, currency)}
        </span>
      </div>
    </Card>
  );
}

function TransactionRow({ tx, currency }: { tx: Transaction; currency: string }) {
  const isCharge = tx.amount < 0;
  const Icon = isCharge ? ArrowLeftRight : CircleDollarSign;

  return (
    <li className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-white/[0.03]">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/10 text-brand ring-1 ring-brand/20">
        <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug text-white">{tx.label}</p>
        <p className="text-xs text-zinc-400 tabular-nums">
          <time dateTime={tx.date}>{formatShortDate(tx.date)}</time>
        </p>
      </div>
      <p
        className={cn(
          "shrink-0 text-sm font-bold tabular-nums sm:text-[15px]",
          isCharge ? "text-brand" : "text-zinc-200",
        )}
      >
        <span className="sr-only">{isCharge ? "Débit" : "Crédit"} : </span>
        {formatMoney(tx.amount, currency, { signed: true })}
      </p>
    </li>
  );
}
