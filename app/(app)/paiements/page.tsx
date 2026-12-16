import type { Metadata } from "next";
import Link from "next/link";
import { HandCoins, Receipt, Search, UserRoundSearch, Wallet, WalletMinimal } from "lucide-react";
import { PaymentActions, PaymentModals, QuickPaymentButton } from "@/components/payments/PaymentModals";
import { CancelledBadge, CategoryBadge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { controlClasses } from "@/components/ui/form";
import { Meter } from "@/components/ui/Meter";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatTile } from "@/components/ui/StatTile";
import { formatShortDate, toDateKey } from "@/lib/dates";
import { listPayments, listStudentBalances } from "@/lib/server/queries/payments";
import { finTotalCharges } from "@/lib/server/queries/vehicles";
import { requireRole } from "@/lib/server/session";
import type { PaymentDTO, StudentBalance } from "@/lib/types";
import { cn, formatMoney, slugify } from "@/lib/utils";

export const metadata: Metadata = { title: "Paiements — Auto École Anis" };

const RECENT_LIMIT = 50;

const wholeDinars = (amount: number) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount).replace(/\s/g, " ")} DT`;

type PaymentsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  await requireRole("secretariat", "direction");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 80) : "";
  const needle = slugify(query);

  const allBalances = listStudentBalances();
  const balances = allBalances.filter((b) => slugify(b.name).includes(needle));
  const matching = listPayments().filter((p) => slugify(`${p.student.name} ${p.receiptNumber ?? ""}`).includes(needle));
  const payments = matching.slice(0, RECENT_LIMIT);

  const total = (key: "charged" | "paid" | "remaining") => allBalances.reduce((sum, b) => sum + b[key], 0);
  const owing = allBalances.filter((b) => b.remaining > 0).length;

  return (
    <PaymentModals students={allBalances.map(({ id, name, remaining }) => ({ id, name, remaining }))} today={toDateKey()}>
      <PageHeader
        eyebrow="Finances"
        title="Paiements"
        description="Avances des étudiants, reste à payer et reçus."
        actions={<QuickPaymentButton primary />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile
          label="Forfaits engagés"
          value={wholeDinars(total("charged"))}
          hint={`${allBalances.length} étudiant${allBalances.length > 1 ? "s" : ""}`}
          icon={Wallet}
          index={0}
        />
        <StatTile label="Avances encaissées" value={wholeDinars(total("paid"))} hint="Depuis le début" icon={HandCoins} index={1} />
        <StatTile
          label="Reste à encaisser"
          value={wholeDinars(total("remaining"))}
          hint={`${owing} étudiant${owing > 1 ? "s" : ""} concerné${owing > 1 ? "s" : ""}`}
          icon={WalletMinimal}
          highlight={owing > 0}
          index={2}
        />
        <StatTile
          label="Charges"
          value={wholeDinars(finTotalCharges())}
          hint="Assurances de l'année et paie brute depuis janvier · hors carburant"
          icon={Receipt}
          index={3}
        />
      </div>

      <form role="search" method="get" className="relative max-w-md">
        <label htmlFor="q" className="sr-only">
          Rechercher un étudiant ou un reçu
        </label>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-zinc-500" />
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Étudiant ou n° de reçu…"
          className={cn(controlClasses, "pl-10")}
        />
      </form>

      <div className="grid gap-5 lg:gap-6 xl:grid-cols-2 xl:items-start">
        <Card title="Soldes des étudiants" index={0}>
          {balances.length > 0 ? (
            <ul className="divide-y divide-white/[0.06]">
              {balances.map((b) => (
                <BalanceRow key={b.id} balance={b} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={UserRoundSearch} title="Aucun étudiant trouvé" />
          )}
        </Card>

        <Card title="Paiements reçus" index={1}>
          {payments.length > 0 ? (
            <>
              <ul className="divide-y divide-white/[0.06]">
                {payments.map((p) => (
                  <PaymentRow key={p.id} payment={p} />
                ))}
              </ul>
              {matching.length > payments.length && (
                <p className="mt-4 text-xs text-zinc-400">
                  Les {RECENT_LIMIT} plus récents sur {matching.length}. Utilisez la recherche ou le dossier de l&apos;étudiant pour les autres.
                </p>
              )}
            </>
          ) : (
            <EmptyState icon={HandCoins} title="Aucun paiement" />
          )}
        </Card>
      </div>
    </PaymentModals>
  );
}

function BalanceRow({ balance: b }: { balance: StudentBalance }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <Link href={`/etudiants/${b.id}`} className="truncate font-semibold text-white transition-colors hover:text-brand">
            {b.name}
          </Link>
          <CategoryBadge category={b.category} short />
        </div>
        <QuickPaymentButton studentId={b.id} name={b.name} />
      </div>
      <p className="mb-1.5 mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-zinc-400 tabular-nums">
        <span>
          {formatMoney(b.paid)} sur {formatMoney(b.charged)}
        </span>
        {b.credit > 0 ? (
          <span className="font-semibold text-zinc-200">Avoir : {formatMoney(b.credit)}</span>
        ) : (
          <span className={b.remaining > 0 ? "font-semibold text-brand" : "text-zinc-400"}>
            {b.remaining > 0 ? `Reste ${formatMoney(b.remaining)}` : b.charged > 0 ? "Tout est payé" : "Aucun forfait"}
          </span>
        )}
      </p>
      <Meter value={b.charged > 0 ? (b.paid / b.charged) * 100 : 0} label={`Part du forfait payée par ${b.name}`} />
    </li>
  );
}

function PaymentRow({ payment: p }: { payment: PaymentDTO }) {
  return (
    <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold text-white">{p.student.name}</span>
          {p.cancelled && <CancelledBadge />}
        </p>
        <p className="text-xs text-zinc-400 tabular-nums">
          {[formatShortDate(p.paidAt), p.label, p.receiptNumber && `reçu ${p.receiptNumber}`].filter(Boolean).join(" · ")}
        </p>
        {p.cancelled && (
          <p className="text-xs text-zinc-400">
            Motif : {p.cancelled.reason}
            {p.cancelled.by && ` (${p.cancelled.by}, ${formatShortDate(p.cancelled.at)})`}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <span className={cn("text-sm font-bold tabular-nums", p.cancelled ? "text-zinc-500 line-through" : "text-emerald-300")}>
          {formatMoney(p.amount)}
        </span>
        <PaymentActions payment={p} />
      </div>
    </li>
  );
}
