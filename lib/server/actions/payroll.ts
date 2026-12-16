"use server";

import { revalidatePath } from "next/cache";
import { formatOfMonth, isDateKey, isMonthKey, toDateKey } from "@/lib/dates";
import { canSettle, settlementKey } from "@/lib/payroll";
import { parseDinars } from "@/lib/utils";
import { db, nowIso, transaction } from "../db";
import { listInstructorOptions } from "../queries/appointments";
import { getPayrollMonth, lastSettledMonth } from "../queries/payroll";
import { requireRole } from "../session";

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();
const millimes = (dinars: number) => Math.round(dinars * 1000);

function instructorFrom(formData: FormData) {
  const id = Number(formData.get("instructorId"));
  return listInstructorOptions().find((i) => i.id === id) ?? null;
}

export type AdvanceField = "montant" | "date";
export type AdvanceFormState =
  | { ok?: boolean; error?: string; fieldErrors?: Partial<Record<AdvanceField, string>> }
  | undefined;

/** Records an advance on an instructor's pay, deducted by the settlement of its month (the next one if already settled). */
export async function saveAdvance(_prev: AdvanceFormState, formData: FormData): Promise<AdvanceFormState> {
  const user = await requireRole("secretariat", "direction");
  const instructor = instructorFrom(formData);
  if (!instructor) return { error: "Moniteur introuvable." };

  const amount = parseDinars(text(formData.get("montant")));
  const date = text(formData.get("date"));

  const fieldErrors: Partial<Record<AdvanceField, string>> = {};
  if (amount === null) fieldErrors.montant = "Montant en DT, par exemple 100 ou 100,500.";
  else if (amount === 0) fieldErrors.montant = "Le montant doit être supérieur à 0.";
  if (!isDateKey(date)) fieldErrors.date = "Date invalide.";
  else if (date > toDateKey()) fieldErrors.date = "Cette date est dans le futur.";
  else if (date < "2000-01-01") fieldErrors.date = "Vérifiez l'année.";

  if (!amount || Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  db()
    .prepare("INSERT INTO instructor_advances (instructor_id, amount_millimes, paid_on, recorded_by, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(instructor.id, amount, date, user.id, nowIso());
  revalidatePath("/", "layout");
  return { ok: true };
}

export type ReasonFormState = { ok?: boolean; error?: string } | undefined;

function reasonFrom(formData: FormData): { id: number; reason: string } | { error: string } {
  const id = Number(formData.get("id"));
  const reason = text(formData.get("reason"));
  if (!reason) return { error: "Indiquez le motif de l'annulation." };
  if (reason.length > 200) return { error: "Le motif est limité à 200 caractères." };
  return { id: Number.isInteger(id) ? id : 0, reason };
}

/** Cancels an advance recorded by mistake, as long as no settlement deducted it. */
export async function cancelAdvance(_prev: ReasonFormState, formData: FormData): Promise<ReasonFormState> {
  const user = await requireRole("secretariat", "direction");
  const input = reasonFrom(formData);
  if ("error" in input) return input;

  const conn = db();
  return transaction(conn, () => {
    const advance = conn
      .prepare(
        `SELECT s.month AS settled_month
           FROM instructor_advances a
           LEFT JOIN payroll_settlements s ON s.id = a.settlement_id AND s.cancelled_at IS NULL
          WHERE a.id = ? AND a.cancelled_at IS NULL`,
      )
      .get(input.id) as { settled_month: string | null } | undefined;
    if (!advance) return { error: "Cette avance est introuvable ou déjà annulée." };
    if (advance.settled_month) {
      return { error: `Avance déjà déduite de la paie ${formatOfMonth(advance.settled_month)}. Annulez d'abord ce règlement.` };
    }
    conn
      .prepare("UPDATE instructor_advances SET cancelled_at = ?, cancelled_by = ?, cancel_reason = ? WHERE id = ?")
      .run(nowIso(), user.id, input.reason, input.id);
    revalidatePath("/", "layout");
    return { ok: true };
  });
}

export type SettleFormState = { ok?: boolean; error?: string } | undefined;

/** "Régler la paie": records the month's pay with its sessions, rates, advances and net amount. */
export async function reglerPaie(_prev: SettleFormState, formData: FormData): Promise<SettleFormState> {
  const user = await requireRole("secretariat", "direction");
  const instructor = instructorFrom(formData);
  const month = text(formData.get("month"));
  if (!instructor) return { error: "Moniteur introuvable." };
  if (!isMonthKey(month) || month > toDateKey().slice(0, 7)) return { error: "Mois invalide." };

  const conn = db();
  return transaction(conn, () => {
    const p = getPayrollMonth(instructor, month);
    if (p.settlement) return { error: `La paie ${formatOfMonth(month)} est déjà réglée.` };
    if (p.blockedBy) return { error: `Réglez d'abord la paie ${formatOfMonth(p.blockedBy)}.` };
    if (!canSettle(p)) return { error: "Il n'y a rien à régler pour ce mois." };
    // Settle exactly what was on screen: a session or an advance may have been added since.
    if (text(formData.get("expected")) !== settlementKey(p)) {
      return { error: "Les montants ont changé entre-temps. Fermez cette fenêtre et vérifiez-les." };
    }

    const { lastInsertRowid } = conn
      .prepare(
        `INSERT INTO payroll_settlements
           (instructor_id, month, gross_millimes, advances_millimes, carried_in_millimes, net_millimes, carried_out_millimes,
            settled_at, settled_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        instructor.id,
        month,
        millimes(p.gross),
        millimes(p.advancesTotal),
        millimes(p.carriedIn),
        millimes(p.net),
        millimes(p.carriedOut),
        nowIso(),
        user.id,
      );
    const insertLine = conn.prepare(
      `INSERT INTO payroll_lines (settlement_id, kind, starts_at, ends_at, category, minutes, rate_millimes, amount_millimes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const l of p.lines) {
      insertLine.run(lastInsertRowid, l.kind, l.startsAt, l.endsAt, l.category, l.minutes, millimes(l.rate), millimes(l.amount));
    }
    const linkAdvance = conn.prepare("UPDATE instructor_advances SET settlement_id = ? WHERE id = ?");
    for (const a of p.advances) {
      if (!a.cancelled) linkAdvance.run(lastInsertRowid, a.id);
    }
    revalidatePath("/", "layout");
    return { ok: true };
  });
}

/** Cancels an instructor's latest settlement: its sessions and advances become payable again. */
export async function cancelSettlement(_prev: ReasonFormState, formData: FormData): Promise<ReasonFormState> {
  const user = await requireRole("secretariat", "direction");
  const input = reasonFrom(formData);
  if ("error" in input) return input;

  const conn = db();
  return transaction(conn, () => {
    const settlement = conn
      .prepare("SELECT instructor_id, month FROM payroll_settlements WHERE id = ? AND cancelled_at IS NULL")
      .get(input.id) as { instructor_id: number; month: string } | undefined;
    if (!settlement) return { error: "Ce règlement est introuvable ou déjà annulé." };
    const lastSettled = lastSettledMonth(settlement.instructor_id);
    if (lastSettled !== settlement.month) {
      return { error: `Annulez d'abord le règlement ${formatOfMonth(lastSettled!)}, qui est plus récent.` };
    }
    conn
      .prepare("UPDATE payroll_settlements SET cancelled_at = ?, cancelled_by = ?, cancel_reason = ? WHERE id = ?")
      .run(nowIso(), user.id, input.reason, input.id);
    revalidatePath("/", "layout");
    return { ok: true };
  });
}
