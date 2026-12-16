"use server";

import { revalidatePath } from "next/cache";
import { isDateKey, toDateKey, zonedTimeToUtc } from "@/lib/dates";
import { isPaymentMode, PAYMENT_LEDGER_LABELS } from "@/lib/payments";
import type { PaymentDTO } from "@/lib/types";
import { formatMoney, parseDinars } from "@/lib/utils";
import { db, nowIso, transaction } from "../db";
import { listPayments, nextReceiptNumber, remainingMillimes } from "../queries/payments";
import { getStudentIdentity } from "../queries/dossier";
import { requireRole } from "../session";

export type PaymentField = "studentId" | "montant" | "mode" | "date";

export type PaymentFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<PaymentField, string>>;
      /** Nothing was saved: more than the student owes. Resubmit with confirmOverpaid = key to go ahead. */
      warning?: { key: string; title: string; details: string[] };
      /** The payment just recorded, ready for its receipt. */
      payment?: PaymentDTO;
    }
  | undefined;

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

/** Records a payment (avance) and gives it the next receipt number. */
export async function savePayment(_prev: PaymentFormState, formData: FormData): Promise<PaymentFormState> {
  const user = await requireRole("secretariat", "direction");

  const studentId = Number(formData.get("studentId"));
  const student = Number.isInteger(studentId) && studentId > 0 ? getStudentIdentity(studentId) : null;
  const amount = parseDinars(text(formData.get("montant")));
  const mode = formData.get("mode");
  const date = text(formData.get("date"));
  const today = toDateKey();

  const fieldErrors: Partial<Record<PaymentField, string>> = {};
  if (!student) fieldErrors.studentId = "Choisissez un étudiant.";
  if (amount === null) fieldErrors.montant = "Montant en DT, par exemple 300 ou 300,500.";
  else if (amount === 0) fieldErrors.montant = "Le montant doit être supérieur à 0.";
  if (!isPaymentMode(mode)) fieldErrors.mode = "Choisissez un mode de paiement.";
  if (!isDateKey(date)) fieldErrors.date = "Date invalide.";
  else if (date > today) fieldErrors.date = "Cette date est dans le futur.";
  else if (date < "2000-01-01") fieldErrors.date = "Vérifiez l'année.";
  if (!student || !amount || !isPaymentMode(mode) || Object.keys(fieldErrors).length > 0) {
    return { error: "Vérifiez les champs indiqués.", fieldErrors };
  }

  // One immediate transaction: the remaining amount and the receipt number can't change under us.
  const conn = db();
  const outcome = transaction(conn, () => {
    const remaining = remainingMillimes(student.id);
    if (amount > remaining) {
      const key = [student.id, amount, remaining].join("|");
      if (formData.get("confirmOverpaid") !== key) {
        return {
          warning: {
            key,
            title: `Ce montant dépasse ce que ${student.name} doit encore.`,
            details: [
              `Montant saisi : ${formatMoney(amount / 1000)}`,
              `Reste à payer : ${formatMoney(remaining / 1000)}`,
              `Avoir après ce paiement : ${formatMoney((amount - remaining) / 1000)}`,
            ],
          },
        };
      }
    }

    const now = nowIso();
    const { lastInsertRowid } = conn
      .prepare(
        `INSERT INTO payments (student_id, label, amount_millimes, paid_at, recorded_by, mode, receipt_number)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        student.id,
        PAYMENT_LEDGER_LABELS[mode],
        amount,
        date === today ? now : zonedTimeToUtc(date, "12:00").toISOString(),
        user.id,
        mode,
        nextReceiptNumber(today.slice(0, 4)),
      );
    return { id: Number(lastInsertRowid) };
  });

  if ("warning" in outcome) return { warning: outcome.warning };
  revalidatePath("/", "layout");
  return { payment: listPayments({ id: outcome.id })[0] };
}

export type CancelPaymentState = { ok?: boolean; error?: string } | undefined;

/** Cancels a payment recorded by mistake: it stays on record with its reason, but no longer counts. */
export async function cancelPayment(_prev: CancelPaymentState, formData: FormData): Promise<CancelPaymentState> {
  const user = await requireRole("secretariat", "direction");
  const id = Number(formData.get("id"));
  const reason = text(formData.get("reason"));
  if (!Number.isInteger(id) || id <= 0) return { error: "Paiement introuvable." };
  if (!reason) return { error: "Indiquez le motif de l'annulation." };
  if (reason.length > 200) return { error: "Le motif est limité à 200 caractères." };

  const { changes } = db()
    .prepare(
      `UPDATE payments SET cancelled_at = ?, cancelled_by = ?, cancel_reason = ?
        WHERE id = ? AND amount_millimes > 0 AND cancelled_at IS NULL`,
    )
    .run(nowIso(), user.id, reason, id);
  if (changes === 0) return { error: "Ce paiement est introuvable ou déjà annulé." };

  revalidatePath("/", "layout");
  return { ok: true };
}

export type ForfaitFormState =
  | {
      ok?: boolean;
      error?: string;
      fieldErrors?: Partial<Record<"forfait" | "reason", string>>;
      /** Nothing was saved: the student has paid more than the new forfait. Resubmit with confirmCredit = key. */
      warning?: { key: string; title: string; details: string[] };
    }
  | undefined;

/** Replaces a forfait: the old one is cancelled with the reason and stays on record. */
export async function updateForfait(_prev: ForfaitFormState, formData: FormData): Promise<ForfaitFormState> {
  const user = await requireRole("secretariat", "direction");
  const id = Number(formData.get("id"));
  const amount = parseDinars(text(formData.get("forfait")));
  const reason = text(formData.get("reason"));

  const fieldErrors: Partial<Record<"forfait" | "reason", string>> = {};
  if (amount === null) fieldErrors.forfait = "Montant en DT, par exemple 850 ou 850,500.";
  else if (amount === 0) fieldErrors.forfait = "Le forfait doit être supérieur à 0.";
  if (!reason) fieldErrors.reason = "Indiquez le motif du changement.";
  else if (reason.length > 200) fieldErrors.reason = "Le motif est limité à 200 caractères.";
  if (!amount || Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  const conn = db();
  const outcome = transaction(conn, (): ForfaitFormState => {
    const old = conn
      .prepare("SELECT student_id, label, amount_millimes, paid_at FROM payments WHERE id = ? AND amount_millimes < 0 AND cancelled_at IS NULL")
      .get(id) as { student_id: number; label: string; amount_millimes: number; paid_at: string } | undefined;
    if (!old) return { error: "Ce forfait a été modifié entre-temps. Fermez cette fenêtre et vérifiez-le." };
    if (amount === -old.amount_millimes) return { error: "Vérifiez les champs indiqués.", fieldErrors: { forfait: "C'est déjà le montant du forfait." } };

    const { balance } = conn
      .prepare("SELECT COALESCE(SUM(amount_millimes), 0) AS balance FROM payments WHERE student_id = ? AND cancelled_at IS NULL")
      .get(old.student_id) as { balance: number };
    const credit = balance - old.amount_millimes - amount;
    const key = [id, amount, credit].join("|");
    if (credit > 0 && formData.get("confirmCredit") !== key) {
      return {
        warning: {
          key,
          title: "L'étudiant a déjà payé plus que ce nouveau forfait.",
          details: [`Nouveau forfait : ${formatMoney(amount / 1000)}`, `Avoir après ce changement : ${formatMoney(credit / 1000)}`],
        },
      };
    }

    conn
      .prepare("UPDATE payments SET cancelled_at = ?, cancelled_by = ?, cancel_reason = ? WHERE id = ?")
      .run(nowIso(), user.id, reason, id);
    conn
      .prepare("INSERT INTO payments (student_id, label, amount_millimes, paid_at, recorded_by) VALUES (?, ?, ?, ?, ?)")
      .run(old.student_id, old.label, -amount, old.paid_at, user.id);
    return { ok: true };
  });

  if (outcome?.ok) revalidatePath("/", "layout");
  return outcome;
}
