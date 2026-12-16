"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Ban, CircleCheck, HandCoins, LoaderCircle, TriangleAlert, Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { controlClasses, Field, fieldAria } from "@/components/ui/form";
import { Modal } from "@/components/ui/Modal";
import { FormError, iconButton, primaryButton, ReasonForm, rowButton, secondaryButton } from "@/components/ui/modal-form";
import { formatMonth, formatOfMonth, formatShortDate } from "@/lib/dates";
import type { AdvanceDTO, SettlementDTO } from "@/lib/payroll";
import {
  cancelAdvance,
  cancelSettlement,
  reglerPaie,
  saveAdvance,
  type AdvanceFormState,
  type SettleFormState,
} from "@/lib/server/actions/payroll";
import type { Ref } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";
import { cn, formatMoney } from "@/lib/utils";

/** What "Régler la paie" is about to record. */
export type SettlePreview = {
  instructor: Ref;
  month: string;
  gross: number;
  deductions: number;
  net: number;
  carriedOut: number;
  toValidate: number;
  /** settlementKey() of the figures above, checked again by the server. */
  expected: string;
};

type OpenModal =
  | { type: "advance"; instructor: Ref }
  | { type: "settle"; preview: SettlePreview }
  | { type: "cancelAdvance"; instructor: Ref; advance: AdvanceDTO }
  | { type: "cancelSettlement"; settlement: SettlementDTO };

const PayrollModalsContext = createContext<((modal: OpenModal) => void) | null>(null);

function useOpenModal() {
  const open = useContext(PayrollModalsContext);
  if (!open) throw new Error("Payroll buttons must be rendered inside <PayrollModals>.");
  return open;
}

/** Holds the payroll modals for the buttons rendered inside it. `today`: date key. */
export function PayrollModals({ today, children }: { today: string; children: ReactNode }) {
  const [modal, setModal] = useState<OpenModal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const close = () => setModal(null);

  return (
    <PayrollModalsContext value={setModal}>
      <p role="status" className={cn("flex items-center gap-2 text-sm text-emerald-300", !notice && "sr-only")}>
        {notice && (
          <>
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            {notice}
          </>
        )}
      </p>

      {children}

      {modal?.type === "advance" && (
        <Modal id="advanceModal" title="Enregistrer une avance" subtitle={modal.instructor.name} onClose={close}>
          {(closeModal) => (
            <AdvanceForm
              instructor={modal.instructor}
              today={today}
              onCancel={closeModal}
              onSaved={() => {
                setNotice(`Avance enregistrée : ${modal.instructor.name}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "settle" && (
        <Modal
          id="settleModal"
          title="Régler la paie"
          subtitle={`${modal.preview.instructor.name} · ${formatMonth(modal.preview.month)}`}
          onClose={close}
        >
          {(closeModal) => (
            <SettleForm
              preview={modal.preview}
              monthInProgress={modal.preview.month === today.slice(0, 7)}
              onCancel={closeModal}
              onSaved={() => {
                const { instructor, month, net } = modal.preview;
                setNotice(`Paie ${formatOfMonth(month)} réglée : ${instructor.name}, ${formatMoney(net)}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "cancelAdvance" && (
        <Modal
          id="cancelAdvanceModal"
          title="Annuler cette avance ?"
          subtitle={`${modal.instructor.name} · ${formatMoney(modal.advance.amount)} · ${formatShortDate(modal.advance.date)}`}
          onClose={close}
        >
          {(closeModal) => (
            <ReasonForm
              action={cancelAdvance}
              id={modal.advance.id}
              hint="L'avance reste visible avec ce motif, mais n'est plus déduite de la paie."
              placeholder="Erreur de montant, mauvais moniteur…"
              keepLabel="Garder l'avance"
              submitLabel="Annuler l'avance"
              onCancel={closeModal}
              onSaved={() => {
                setNotice(`Avance annulée : ${modal.instructor.name}, ${formatMoney(modal.advance.amount)}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}

      {modal?.type === "cancelSettlement" && (
        <Modal
          id="cancelSettlementModal"
          title="Annuler ce règlement ?"
          subtitle={`${modal.settlement.instructor.name} · ${formatMonth(modal.settlement.month)} · ${formatMoney(modal.settlement.net)}`}
          onClose={close}
        >
          {(closeModal) => (
            <ReasonForm
              action={cancelSettlement}
              id={modal.settlement.id}
              hint="Les séances et les avances de cette paie redeviennent à régler. Le règlement annulé reste dans l'historique."
              placeholder="Réglée trop tôt, erreur de montant…"
              keepLabel="Garder le règlement"
              submitLabel="Annuler le règlement"
              onCancel={closeModal}
              onSaved={() => {
                setNotice(`Règlement annulé : ${modal.settlement.instructor.name}, ${formatMonth(modal.settlement.month)}.`);
                closeModal();
              }}
            />
          )}
        </Modal>
      )}
    </PayrollModalsContext>
  );
}

type AdvanceFormProps = { instructor: Ref; today: string; onSaved: () => void; onCancel: () => void };

function AdvanceForm({ instructor, today, onSaved, onCancel }: AdvanceFormProps) {
  const [state, onSubmit, pending] = useFormAction<AdvanceFormState>(saveAdvance, undefined);
  const errors = state?.fieldErrors ?? {};

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <input type="hidden" name="instructorId" value={instructor.id} />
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
      <p className="text-xs text-zinc-400">Déduite de la paie de ce mois-là, ou de la suivante s&apos;il est déjà réglé.</p>
      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Annuler
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Enregistrer
        </button>
      </div>
    </form>
  );
}

type SettleFormProps = { preview: SettlePreview; monthInProgress: boolean; onSaved: () => void; onCancel: () => void };

function SettleForm({ preview: p, monthInProgress, onSaved, onCancel }: SettleFormProps) {
  const [state, onSubmit, pending] = useFormAction<SettleFormState>(reglerPaie, undefined);
  const warnings = [
    monthInProgress && "Le mois n'est pas terminé : les séances et avances suivantes iront dans la prochaine paie.",
    p.toValidate > 0 &&
      `${p.toValidate} séance${p.toValidate > 1 ? "s" : ""} à valider, non comptée${p.toValidate > 1 ? "s" : ""} : une fois effectuée${p.toValidate > 1 ? "s" : ""}, ${p.toValidate > 1 ? "elles iront" : "elle ira"} dans la prochaine paie.`,
  ].filter((w): w is string => Boolean(w));

  useEffect(() => {
    if (state?.ok) onSaved();
    // Only a new action result may close the modal.
  }, [state]);

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={state?.error} />
      <input type="hidden" name="instructorId" value={p.instructor.id} />
      <input type="hidden" name="month" value={p.month} />
      <input type="hidden" name="expected" value={p.expected} />
      <dl className="space-y-2 text-sm tabular-nums">
        <div className="flex justify-between gap-3 text-zinc-300">
          <dt>Salaire brut</dt>
          <dd>{formatMoney(p.gross)}</dd>
        </div>
        {p.deductions > 0 && (
          <div className="flex justify-between gap-3 text-zinc-300">
            <dt>Avances à déduire</dt>
            <dd>{formatMoney(-p.deductions)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-3 border-t border-white/[0.06] pt-3 text-white">
          <dt className="font-bold">Net à payer</dt>
          <dd className="text-2xl font-extrabold">{formatMoney(p.net)}</dd>
        </div>
        {p.carriedOut > 0 && (
          <div className="flex justify-between gap-3 text-amber-200">
            <dt>Avances reportées sur la prochaine paie</dt>
            <dd>{formatMoney(p.carriedOut)}</dd>
          </div>
        )}
      </dl>
      {warnings.length > 0 && (
        <ul className="space-y-2 text-sm text-amber-200">
          {warnings.map((w) => (
            <li key={w} className="flex items-start gap-2">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-300" />
              {w}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Annuler
        </button>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          Régler la paie
        </button>
      </div>
    </form>
  );
}

// --- Buttons for the server-rendered cards -------------------------------------

export function AdvanceButton({ instructor }: { instructor: Ref }) {
  const open = useOpenModal();
  return (
    <button type="button" onClick={() => open({ type: "advance", instructor })} className={rowButton}>
      <HandCoins aria-hidden="true" className="size-4" />
      Avance
      <span className="sr-only"> pour {instructor.name}</span>
    </button>
  );
}

export function SettleButton({ preview }: { preview: SettlePreview }) {
  const open = useOpenModal();
  return (
    <Button size="sm" onClick={() => open({ type: "settle", preview })}>
      <Wallet aria-hidden="true" className="size-4" />
      Régler la paie
      <span className="sr-only"> de {preview.instructor.name}</span>
    </Button>
  );
}

const cancelButton = cn(iconButton, "hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-300");

export function CancelAdvanceButton({ instructor, advance }: { instructor: Ref; advance: AdvanceDTO }) {
  const open = useOpenModal();
  return (
    <button
      type="button"
      onClick={() => open({ type: "cancelAdvance", instructor, advance })}
      aria-label={`Annuler l'avance : ${formatMoney(advance.amount)}, ${instructor.name}`}
      title="Annuler l'avance"
      className={cancelButton}
    >
      <Ban aria-hidden="true" className="size-4" />
    </button>
  );
}

export function CancelSettlementButton({ settlement }: { settlement: SettlementDTO }) {
  const open = useOpenModal();
  return (
    <button type="button" onClick={() => open({ type: "cancelSettlement", settlement })} className={rowButton}>
      <Ban aria-hidden="true" className="size-4" />
      Annuler le règlement
      <span className="sr-only"> de {settlement.instructor.name}</span>
    </button>
  );
}
