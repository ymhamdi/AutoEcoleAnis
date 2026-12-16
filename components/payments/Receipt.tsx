import { SCHOOL } from "@/lib/appointments";
import { CATEGORY_LABELS } from "@/lib/categories";
import { formatLongDate } from "@/lib/dates";
import { PAYMENT_MODE_LABELS } from "@/lib/payments";
import type { PaymentDTO } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

/** The receipt as printed: black on white, readable on A4 as well as on an 80 mm thermal roll. */
export function Receipt({ payment: p }: { payment: PaymentDTO }) {
  const remaining = Math.max(0, p.charged - p.paidToDate);
  const credit = Math.max(0, p.paidToDate - p.charged);

  return (
    <article className="rounded-xl bg-white p-5 text-sm text-black sm:p-6 print:rounded-none print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b-2 border-black pb-4">
        <div>
          <p className="text-lg font-extrabold leading-tight">{SCHOOL.name}</p>
          <p className="tabular-nums">Tél. {SCHOOL.phone}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-bold">Reçu de paiement</p>
          <p className="tabular-nums">{p.receiptNumber ? `N° ${p.receiptNumber}` : "Sans numéro"}</p>
          <p className="tabular-nums">{formatLongDate(p.paidAt)}</p>
        </div>
      </header>

      <dl className="space-y-1.5 py-4">
        <Line label="Reçu de" value={p.student.name} />
        {p.student.cin && <Line label="CIN" value={p.student.cin} />}
        <Line label="Formation" value={`Permis ${CATEGORY_LABELS[p.student.category]}`} />
        <Line label="Mode de paiement" value={p.mode ? PAYMENT_MODE_LABELS[p.mode] : p.label} />
      </dl>

      <p className="flex items-baseline justify-between gap-4 border-y-2 border-black py-3">
        <span className="font-bold">Montant reçu</span>
        <span className="text-xl font-extrabold tabular-nums">{formatMoney(p.amount)}</span>
      </p>

      <dl className="space-y-1.5 py-4">
        <Line label="Total à payer" value={formatMoney(p.charged)} />
        <Line label="Total versé à ce jour" value={formatMoney(p.paidToDate)} />
        <Line label="Reste à payer" value={formatMoney(remaining)} strong />
        {credit > 0 && <Line label="Avoir" value={formatMoney(credit)} strong />}
      </dl>

      <footer className="flex justify-between gap-6 border-t border-black pb-12 pt-3">
        <p>{p.recordedBy && `Encaissé par ${p.recordedBy}`}</p>
        <p>Signature et cachet</p>
      </footer>
    </article>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "font-bold" : ""}`}>
      <dt className="shrink-0">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </div>
  );
}
