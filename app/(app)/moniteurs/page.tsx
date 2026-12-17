import type { Metadata } from "next";
import { Clock, HandCoins, Users, Wallet, WalletMinimal } from "lucide-react";
import { MonthNav } from "@/components/payroll/MonthNav";
import { PayrollCard } from "@/components/payroll/PayrollCard";
import { PayrollModals } from "@/components/payroll/PayrollModals";
import { SettlementHistory } from "@/components/payroll/SettlementHistory";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatTile } from "@/components/ui/StatTile";
import { formatHours, isMonthKey, toDateKey } from "@/lib/dates";
import { TAUX_HORAIRE, type PayrollMonth } from "@/lib/payroll";
import { listPayrollMonths, listSettlements } from "@/lib/server/queries/payroll";
import { requireRole } from "@/lib/server/session";

export const metadata: Metadata = { title: "Moniteurs — Auto École Anis" };

const wholeDinars = (amount: number) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount).replace(/\s/g, "\u00a0")}\u00a0DT`;

type InstructorsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function InstructorsPage({ searchParams }: InstructorsPageProps) {
  await requireRole("secretariat", "direction");
  const { mois } = await searchParams;

  const today = toDateKey();
  const currentMonth = today.slice(0, 7);
  const month = isMonthKey(mois) && mois <= currentMonth ? mois : currentMonth;
  const payrolls = listPayrollMonths(month);

  const total = (value: (p: PayrollMonth) => number) => payrolls.reduce((sum, p) => sum + Math.round(value(p) * 1000), 0) / 1000;
  const minutes = total((p) => p.lines.reduce((sum, l) => sum + l.minutes, 0));
  const toPay = total((p) => (p.settlement ? 0 : p.net));

  return (
    <PayrollModals today={today}>
      <PageHeader
        eyebrow="Équipe"
        title="Moniteurs"
        description={`Heures effectuées, avances et paie du mois. ${TAUX_HORAIRE.standard} DT/h, ${TAUX_HORAIRE.lourd} DT/h pour les séances C, CE et D. Les examens ne sont pas payés.`}
        actions={
          <>
            <Button href="/moniteurs/equipe" variant="secondary">
              <Users aria-hidden="true" className="size-4" />
              Gérer l&apos;équipe
            </Button>
            <MonthNav basePath="/moniteurs" month={month} currentMonth={currentMonth} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatTile label="Heures du mois" value={`${formatHours(minutes)} h`} hint="Code, parc et conduite" icon={Clock} index={0} />
        <StatTile label="Salaires bruts" value={wholeDinars(total((p) => p.gross))} icon={Wallet} index={1} />
        <StatTile label="Avances" value={wholeDinars(total((p) => p.advancesTotal))} icon={HandCoins} index={2} />
        <StatTile label="Reste à régler" value={wholeDinars(toPay)} icon={WalletMinimal} highlight={toPay > 0} index={3} />
      </div>

      {payrolls.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
          {payrolls.map((p, i) => (
            <PayrollCard key={p.instructor.id} payroll={p} title={p.removed ? `${p.instructor.name} (retiré)` : p.instructor.name} manage index={i} />
          ))}
        </div>
      ) : (
        <EmptyState icon={Users} title="Aucun moniteur actif" />
      )}

      <SettlementHistory settlements={listSettlements()} basePath="/moniteurs" showInstructor index={payrolls.length} />
    </PayrollModals>
  );
}
