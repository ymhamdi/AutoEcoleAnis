"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Ban, CircleAlert, CircleCheck, HandCoins, LoaderCircle, Printer, ReceiptText } from "lucide-react";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { WarningDialog } from "@/components/ui/WarningDialog";
import { PAYMENT_MODE_LABELS, PAYMENT_MODES } from "@/lib/payments";
import { cancelPayment, savePayment, type CancelPaymentState, type PaymentFormState } from "@/lib/server/actions/payments";
import type { PaymentDTO, StudentBalance } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";
import { cn, formatMoney } from "@/lib/utils";
import { Receipt } from "./Receipt";

type OpenModal =
  | { type: "payment"; studentId: number | null }
  | { type: "receipt"; payment: PaymentDTO; justSaved: boolean }
  | { type: "cancel"; payment: PaymentDTO };

type PaymentModalsApi = {
  openQuickPaymentModal: (studentId?: number) => void;
  openReceiptModal: (payment: PaymentDTO) => void;
  openCancelPaymentModal: (payment: PaymentDTO) => void;
};

const PaymentModalsContext = createContext<PaymentModalsApi | null>(null);

function usePaymentModals() {
  const api = useContext(PaymentModalsContext);
  if (!api) throw new Error("Payment buttons must be rendered inside <PaymentModals>.");
  return api;
}

type PaymentModalsProps = {
  /** Students a payment can be recorded for. */
  students: Pick<StudentBalance, "id" | "name" | "remaining">[];
  /** Today's date key: default and latest payment date. */
  today: string;
  children: ReactNode;
};

/** Holds the payment, receipt and cancellation modals for the buttons rendered inside it. */
export function PaymentModals({ students, today, children }: PaymentModalsProps) {
  const [modal, setModal] = useState<OpenModal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const close = () => setModal(null);

  const api: PaymentModalsApi = {
    openQuickPaymentModal: (studentId) => setModal({ type: "payment", studentId: studentId ?? null }),
    openReceiptModal: (payment) => setModal({ type: "receipt", payment, justSaved: false }),
    openCancelPaymentModal: (payment) => setModal({ type: "cancel", payment }),
  };

  return (
    <PaymentModalsContext value={api}>
      <p role="status" className={cn("flex items-center gap-2 text-sm text-emerald-300", !notice && "sr-only")}>
        {notice && (
          <>
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            {notice}
          </>
        )}
      </p>

      {children}

      {modal?.type === "payment" && (
        <Modal id="quickPaymentModal" title="Enregistrer un paiement" onClose={close}>
          {(closeModal) => (
            <QuickPaymentForm
              students={students}
              studentId={modal.studentId}
              today={today}
              onCancel={closeModal}
              onSaved={(payment) => {
                setNotice(`Paiement de ${formatMoney(payment.amount)} enregistré : ${payment.student.name}.`);
                setModal({ type: "receipt", payment, justSaved: true });
              }}
            />
          )}
        </Modal>
      )}

      {/* Directly under <body>, so that printing can hide everything else (see globals.css). */}
      {modal?.type === "receipt" &&
        createPortal(
          <Modal id="receiptModal" title={modal.justSaved ? "Paiement enregistré" : "Reçu de paiement"} onClose={close}>
            {(closeModal) => (
              <>
                <Receipt payment={modal.payment} />
                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end print:hidden">
                  <button type="button" onClick={closeModal} className={secondaryButton}>
                    Fermer
                  </button>
                  <button type="button" onClick={() => window.print()} className={primaryButton}>
                    <Printer aria-hidden="true" className="size-4" />
                    Imprimer
                  </button>
                </div>
              </>
            )}
          </Modal>,
          document.body,
        )}

      {modal?.type === "cancel" && (
        <Modal
          id="cancelPaymentModal"
          title="Annuler ce paiement ?"
          subtitle={[
            modal.payment.student.name,
            formatMoney(modal.payment.amount),
            modal.payment.receiptNumber && `reçu ${modal.payment.receiptNumber}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          onClose={close}
        >
          {(closeModal) => (
            <CancelPaymentForm
              payment={modal.payment}
              onCancel={closeModal}
              onSaved={() => {
                setNotice(`Paiement annulé : ${modal.payment.student.name}, ${formatMoney(modal.payment.amount)}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}
    </PaymentModalsContext>
  );
}

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white transition-all duration-200 hover:bg-brand-hover active:scale-[0.98] active:bg-brand-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-60";
const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

type QuickPaymentFormProps = {
  students: PaymentModalsProps["students"];
  studentId: number | null;
  today: string;
  onSaved: (payment: PaymentDTO) => void;
  onCancel: () => void;
};

function QuickPaymentForm({ students, studentId, today, onSaved, onCancel }: QuickPaymentFormProps) {
  const [state, onSubmit, pending] = useFormAction<PaymentFormState>(savePayment, undefined);
  const [selected, setSelected] = useState(studentId ? String(studentId) : "");
  const errors = state?.fieldErrors ?? {};
  const student = students.find((s) => String(s.id) === selected);
  const hint = student && `Reste à payer : ${formatMoney(student.remaining)}`;

  useEffect(() => {
    if (state?.payment) onSaved(state.payment);
    // Only a new action result may move on to the receipt.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <Field id="studentId" label="Étudiant" error={errors.studentId} hint={hint}>
        <Select
          name="studentId"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          required
          {...fieldAria("studentId", errors.studentId, hint)}
        >
          <option value="" disabled>
            Choisir un étudiant…
          </option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="montant" label="Montant (DT)" error={errors.montant}>
          <input
            type="text"
            inputMode="decimal"
            name="montant"
            autoComplete="off"
            required
            className={cn(controlClasses, "tabular-nums")}
            {...fieldAria("montant", errors.montant)}
          />
        </Field>
        <Field id="date" label="Date" error={errors.date}>
          <input
            type="date"
            name="date"
            max={today}
            defaultValue={today}
            required
            className={controlClasses}
            {...fieldAria("date", errors.date)}
          />
        </Field>
      </div>
      <Field id="mode" label="Mode de paiement" error={errors.mode}>
        <Select name="mode" defaultValue="especes" {...fieldAria("mode", errors.mode)}>
          {PAYMENT_MODES.map((m) => (
            <option key={m} value={m}>
              {PAYMENT_MODE_LABELS[m]}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Annuler
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Enregistrer
        </button>
      </div>
      <WarningDialog id="overpaid" state={state} confirmName="confirmOverpaid" pending={pending} />
    </form>
  );
}

type CancelPaymentFormProps = { payment: PaymentDTO; onSaved: () => void; onCancel: () => void };

function CancelPaymentForm({ payment, onSaved, onCancel }: CancelPaymentFormProps) {
  const [state, onSubmit, pending] = useFormAction<CancelPaymentState>(cancelPayment, undefined);
  const hint = "Le paiement reste visible avec ce motif, mais ne compte plus dans le solde.";

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <input type="hidden" name="id" value={payment.id} />
      <Field id="reason" label="Motif" error={state?.error} hint={hint}>
        <input
          type="text"
          name="reason"
          maxLength={200}
          autoComplete="off"
          placeholder="Erreur de montant, mauvais étudiant…"
          required
          className={controlClasses}
          {...fieldAria("reason", state?.error, hint)}
        />
      </Field>
      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Garder le paiement
        </button>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-5 text-sm font-bold text-red-200 transition-colors hover:border-red-400/50 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:pointer-events-none disabled:opacity-60"
        >
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Annuler le paiement
        </button>
      </div>
    </form>
  );
}

function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">
      <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-red-300" />
      {message}
    </p>
  );
}

// --- Buttons for server-rendered lists ----------------------------------------

/** Opens the payment form, for one student or with the student left to choose. */
export function QuickPaymentButton({ studentId, name, primary }: { studentId?: number; name?: string; primary?: boolean }) {
  const { openQuickPaymentModal } = usePaymentModals();
  return (
    <button
      type="button"
      onClick={() => openQuickPaymentModal(studentId)}
      className={
        primary
          ? primaryButton
          : "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm font-bold text-zinc-100 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.08] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      }
    >
      <HandCoins aria-hidden="true" className="size-4" />
      {primary ? "Enregistrer un paiement" : "Encaisser"}
      {name && <span className="sr-only"> un paiement de {name}</span>}
    </button>
  );
}

const iconButton =
  "inline-grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 text-zinc-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

/** Receipt + cancel buttons of a recorded payment. Nothing for a cancelled one. */
export function PaymentActions({ payment }: { payment: PaymentDTO }) {
  const { openReceiptModal, openCancelPaymentModal } = usePaymentModals();
  if (payment.cancelled) return null;
  const which = `${formatMoney(payment.amount)}, ${payment.student.name}`;
  return (
    <span className="inline-flex gap-1.5">
      <button
        type="button"
        onClick={() => openReceiptModal(payment)}
        aria-label={`Reçu : ${which}`}
        title="Reçu"
        className={cn(iconButton, "hover:border-brand/40 hover:bg-brand/10 hover:text-brand")}
      >
        <ReceiptText aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => openCancelPaymentModal(payment)}
        aria-label={`Annuler le paiement : ${which}`}
        title="Annuler le paiement"
        className={cn(iconButton, "hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-300")}
      >
        <Ban aria-hidden="true" className="size-4" />
      </button>
    </span>
  );
}
