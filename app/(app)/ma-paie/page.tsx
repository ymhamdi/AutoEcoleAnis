import type { Metadata } from "next";
import { MonthNav } from "@/components/payroll/MonthNav";
import { PayrollCard } from "@/components/payroll/PayrollCard";
import { SettlementHistory } from "@/components/payroll/SettlementHistory";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatMonth, isMonthKey, toDateKey } from "@/lib/dates";
import { TAUX_HORAIRE } from "@/lib/payroll";
import { getPayrollMonth, listSettlements } from "@/lib/server/queries/payroll";
import { requireRole } from "@/lib/server/session";
import { fullName } from "@/lib/utils";

export const metadata: Metadata = { title: "Ma paie — Auto École Anis" };

type MyPayPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Read-only, and always the signed-in instructor's own pay. */
export default async function MyPayPage({ searchParams }: MyPayPageProps) {
  const user = await requireRole("instructeur");
  const { mois } = await searchParams;

  const currentMonth = toDateKey().slice(0, 7);
  const month = isMonthKey(mois) && mois <= currentMonth ? mois : currentMonth;
  const payroll = getPayrollMonth({ id: user.id, name: fullName(user.firstName, user.lastName) }, month);

  return (
    <>
      <PageHeader
        eyebrow="Espace moniteur"
        title="Ma paie"
        description={`${TAUX_HORAIRE.standard} DT/h, ${TAUX_HORAIRE.lourd} DT/h pour les séances C, CE et D. Les examens ne sont pas payés.`}
        actions={<MonthNav basePath="/ma-paie" month={month} currentMonth={currentMonth} />}
      />

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
        <PayrollCard payroll={payroll} title={`Paie · ${formatMonth(month)}`} index={0} />
        <SettlementHistory settlements={listSettlements(user.id)} basePath="/ma-paie" index={1} />
      </div>
    </>
  );
}
