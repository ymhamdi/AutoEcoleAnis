import "server-only";
import type { LicenseCategory } from "@/lib/categories";
import type { PaymentMode } from "@/lib/payments";
import type { PaymentDTO, StudentBalance } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db } from "../db";

// The payments table is a ledger: negative = charge (forfait), positive = payment received.
// Cancelled payments stay on record but never count in a total.

type PaymentRow = {
  id: number;
  student_id: number;
  first_name: string;
  last_name: string;
  cin: string | null;
  category: LicenseCategory;
  label: string;
  amount_millimes: number;
  paid_at: string;
  mode: PaymentMode | null;
  receipt_number: string | null;
  recorder_first: string | null;
  recorder_last: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  canceller_first: string | null;
  canceller_last: string | null;
  charged: number;
  paid_to_date: number;
};

/** Payments received (cancelled ones included, flagged), most recent first. */
export function listPayments(filters: { id?: number; studentId?: number } = {}): PaymentDTO[] {
  const rows = db()
    .prepare(
      `SELECT p.id, p.student_id, s.first_name, s.last_name, sp.cin, COALESCE(sp.license, 'B') AS category,
              p.label, p.amount_millimes, p.paid_at, p.mode, p.receipt_number,
              r.first_name AS recorder_first, r.last_name AS recorder_last,
              p.cancelled_at, p.cancel_reason, c.first_name AS canceller_first, c.last_name AS canceller_last,
              (SELECT COALESCE(-SUM(x.amount_millimes), 0) FROM payments x
                WHERE x.student_id = p.student_id AND x.amount_millimes < 0 AND x.cancelled_at IS NULL) AS charged,
              (SELECT COALESCE(SUM(x.amount_millimes), 0) FROM payments x
                WHERE x.student_id = p.student_id AND x.amount_millimes > 0 AND x.cancelled_at IS NULL
                  AND (x.paid_at < p.paid_at OR (x.paid_at = p.paid_at AND x.id <= p.id))) AS paid_to_date
         FROM payments p
         JOIN users s ON s.id = p.student_id
         LEFT JOIN student_profiles sp ON sp.user_id = p.student_id
         LEFT JOIN users r ON r.id = p.recorded_by
         LEFT JOIN users c ON c.id = p.cancelled_by
        WHERE p.amount_millimes > 0
          AND (:id IS NULL OR p.id = :id)
          AND (:studentId IS NULL OR p.student_id = :studentId)
        ORDER BY p.paid_at DESC, p.id DESC`,
    )
    .all({ id: filters.id ?? null, studentId: filters.studentId ?? null }) as PaymentRow[];

  return rows.map((r) => ({
    id: r.id,
    student: { id: r.student_id, name: fullName(r.first_name, r.last_name), cin: r.cin, category: r.category },
    label: r.label,
    amount: r.amount_millimes / 1000,
    paidAt: r.paid_at,
    mode: r.mode,
    receiptNumber: r.receipt_number,
    recordedBy: r.recorder_first ? fullName(r.recorder_first, r.recorder_last ?? "") : null,
    cancelled: r.cancelled_at
      ? { at: r.cancelled_at, reason: r.cancel_reason ?? "", by: r.canceller_first ? fullName(r.canceller_first, r.canceller_last ?? "") : null }
      : null,
    charged: r.charged / 1000,
    paidToDate: r.paid_to_date / 1000,
  }));
}

/** Forfait, paid and remaining per active student, largest debt first. */
export function listStudentBalances(): StudentBalance[] {
  const rows = db()
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, COALESCE(sp.license, 'B') AS category,
              COALESCE(SUM(CASE WHEN p.amount_millimes < 0 THEN -p.amount_millimes END), 0) AS charged,
              COALESCE(SUM(CASE WHEN p.amount_millimes > 0 THEN p.amount_millimes END), 0) AS paid
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN payments p ON p.student_id = u.id AND p.cancelled_at IS NULL
        WHERE u.role = 'eleve' AND u.active = 1
        GROUP BY u.id
        ORDER BY charged - paid DESC, u.first_name, u.last_name`,
    )
    .all() as { id: number; first_name: string; last_name: string; category: LicenseCategory; charged: number; paid: number }[];

  return rows.map((r) => ({
    id: r.id,
    name: fullName(r.first_name, r.last_name),
    category: r.category,
    charged: r.charged / 1000,
    paid: r.paid / 1000,
    remaining: Math.max(0, r.charged - r.paid) / 1000,
    credit: Math.max(0, r.paid - r.charged) / 1000,
  }));
}

/** What a student still owes, in millimes (0 when everything is paid). */
export function remainingMillimes(studentId: number): number {
  const { balance } = db()
    .prepare("SELECT COALESCE(SUM(amount_millimes), 0) AS balance FROM payments WHERE student_id = ? AND cancelled_at IS NULL")
    .get(studentId) as { balance: number };
  return Math.max(0, -balance);
}

/** Next receipt number of the year, "2026-0001". Call it inside the transaction that uses it. */
export function nextReceiptNumber(year: string): string {
  const { last } = db()
    .prepare("SELECT COALESCE(MAX(CAST(substr(receipt_number, 6) AS INTEGER)), 0) AS last FROM payments WHERE substr(receipt_number, 1, 5) = ?")
    .get(`${year}-`) as { last: number };
  return `${year}-${String(last + 1).padStart(4, "0")}`;
}
