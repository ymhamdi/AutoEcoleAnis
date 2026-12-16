"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Ban, CircleCheck, HandCoins, LoaderCircle, Pencil, Printer, ReceiptText } from "lucide-react";
import { controlClasses, Field, fieldAria, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { FormError, iconButton, primaryButton, ReasonForm, rowButton, secondaryButton } from "@/components/ui/modal-form";
import { WarningDialog } from "@/components/ui/WarningDialog";
import { PAYMENT_MODE_LABELS, PAYMENT_MODES } from "@/lib/payments";
import { cancelPayment, savePayment, updateForfait, type ForfaitFormState, type PaymentFormState } from "@/lib/server/actions/payments";
import type { PaymentDTO, StudentBalance } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";
import { cn, formatMoney } from "@/lib/utils";
import { Receipt } from "./Receipt";

/** A forfait on a student's account, as a positive amount in DT. */
type Charge = { id: number; label: string; amount: number };

type OpenModal =
  | { type: "payment"; studentId: number | null }
  | { type: "receipt"; payment: PaymentDTO; justSaved: boolean }
  | { type: "cancel"; payment: PaymentDTO }
  | { type: "forfait"; charge: Charge };

type PaymentModalsApi = {
  openQuickPaymentModal: (studentId?: number) => void;
  openReceiptModal: (payment: PaymentDTO) => void;
  openCancelPaymentModal: (payment: PaymentDTO) => void;
  openForfaitModal: (charge: Charge) => void;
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
    openForfaitModal: (charge) => setModal({ type: "forfait", charge }),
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
            <ReasonForm
              action={cancelPayment}
              id={modal.payment.id}
              hint="Le paiement reste visible avec ce motif, mais ne compte plus dans le solde."
              placeholder="Erreur de montant, mauvais étudiant…"
              keepLabel="Garder le paiement"
              submitLabel="Annuler le paiement"
              onCancel={closeModal}
              onSaved={() => {
                setNotice(`Paiement annulé : ${modal.payment.student.name}, ${formatMoney(modal.payment.amount)}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "forfait" && (
        <Modal
          id="forfaitModal"
          title="Modifier le forfait"
          subtitle={`${modal.charge.label} · ${formatMoney(modal.charge.amount)}`}
          onClose={close}
        >
          {(closeModal) => (
            <ForfaitForm
              charge={modal.charge}
              onCancel={closeModal}
              onSaved={() => {
                setNotice("Forfait modifié.");
                closeModal();
              }}
            />
          )}
        </Modal>
      )}
    </PaymentModalsContext>
  );
}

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

type ForfaitFormProps = { charge: Charge; onSaved: () => void; onCancel: () => void };

function ForfaitForm({ charge, onSaved, onCancel }: ForfaitFormProps) {
  const [state, onSubmit, pending] = useFormAction<ForfaitFormState>(updateForfait, undefined);
  const errors = state?.fieldErrors ?? {};
  const hint = "L'ancien forfait reste visible avec ce motif, mais ne compte plus dans le solde.";

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <input type="hidden" name="id" value={charge.id} />
      <Field id="forfait" label="Nouveau forfait (DT)" error={errors.forfait}>
        <input
          type="text"
          inputMode="decimal"
          name="forfait"
          autoComplete="off"
          required
          className={cn(controlClasses, "tabular-nums")}
          {...fieldAria("forfait", errors.forfait)}
        />
      </Field>
      <Field id="reason" label="Motif" error={errors.reason} hint={hint}>
        <input
          type="text"
          name="reason"
          maxLength={200}
          autoComplete="off"
          placeholder="Erreur de saisie, remise accordée…"
          required
          className={controlClasses}
          {...fieldAria("reason", errors.reason, hint)}
        />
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
      <WarningDialog id="forfaitCredit" state={state} confirmName="confirmCredit" pending={pending} />
    </form>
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
      className={primary ? primaryButton : rowButton}
    >
      <HandCoins aria-hidden="true" className="size-4" />
      {primary ? "Enregistrer un paiement" : "Encaisser"}
      {name && <span className="sr-only"> un paiement de {name}</span>}
    </button>
  );
}

/** Changes the price agreed with the student. */
export function ForfaitButton({ charge }: { charge: Charge }) {
  const { openForfaitModal } = usePaymentModals();
  return (
    <button
      type="button"
      onClick={() => openForfaitModal(charge)}
      aria-label={`Modifier le forfait : ${charge.label}, ${formatMoney(charge.amount)}`}
      title="Modifier le forfait"
      className={cn(iconButton, "hover:border-brand/40 hover:bg-brand/10 hover:text-brand")}
    >
      <Pencil aria-hidden="true" className="size-4" />
    </button>
  );
}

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
