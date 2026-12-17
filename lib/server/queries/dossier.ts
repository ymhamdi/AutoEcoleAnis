import "server-only";
import { isExamKind, phaseOf, PHASES, type Phase } from "@/lib/appointments";
import type { LicenseCategory } from "@/lib/categories";
import { minutesBetween } from "@/lib/dates";
import { examProgress, type ExamProgress } from "@/lib/exams";
import { codeProgress, type CodeTestDTO, type ReceivedDocuments } from "@/lib/progress";
import type { AppointmentDTO, PaymentDTO, Transaction } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db } from "../db";
import { loginEmail } from "../password";
import { listAppointments, listExamAttempts } from "./appointments";
import { listPayments } from "./payments";
import { averageScore, getReceivedDocuments, latestScores, listCodeTests } from "./progress";
import { getStudentProfile } from "./student";

export type StudentIdentity = {
  id: number;
  firstName: string;
  lastName: string;
  name: string;
  /** Null without a login. */
  email: string | null;
  phone: string | null;
  cin: string | null;
  category: LicenseCategory;
  hoursRequired: number;
  registeredAt: string | null;
};

export type StudentFinances = {
  /** Total of charges (forfait, extras), as a positive amount in DT. */
  charged: number;
  /** Total received, in DT. */
  paid: number;
  /** What is still owed (never negative). */
  remaining: number;
  /** Paid beyond what was charged. */
  credit: number;
  /** Charges and payments, cancelled ones included; `payment` is set on payments. */
  transactions: (Transaction & { payment: PaymentDTO | null; cancelled: { reason: string } | null })[];
};

export type StudentDossier = {
  student: StudentIdentity;
  exams: ExamProgress;
  /** Completed training minutes per phase (sessions only, not exams). */
  minutesByPhase: Record<Phase, number>;
  /** In %. */
  codeProgress: number;
  codeTests: CodeTestDTO[];
  /** Null for viewers who may not see the paperwork. `counted`: what the student sees, kept from before the list existed. */
  documents: { received: ReceivedDocuments; counted: number } | null;
  /** Every appointment, most recent first. */
  appointments: AppointmentDTO[];
  finances: StudentFinances | null;
};

type IdentityRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  cin: string | null;
  license: LicenseCategory | null;
  hours_required: number | null;
  registered_at: string | null;
};

export function getStudentIdentity(studentId: number): StudentIdentity | null {
  const row = db()
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.phone,
              p.cin, p.license, p.hours_required, p.registered_at
         FROM users u LEFT JOIN student_profiles p ON p.user_id = u.id
        WHERE u.id = ? AND u.role = 'eleve' AND u.active = 1`,
    )
    .get(studentId) as IdentityRow | undefined;
  if (!row) return null;
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    name: fullName(row.first_name, row.last_name),
    email: loginEmail(row.email),
    phone: row.phone,
    cin: row.cin,
    category: row.license ?? "B",
    hoursRequired: row.hours_required ?? 20,
    registeredAt: row.registered_at,
  };
}

export function getStudentFinances(studentId: number): StudentFinances {
  const rows = db()
    .prepare("SELECT id, label, amount_millimes, paid_at, cancelled_at, cancel_reason FROM payments WHERE student_id = ? ORDER BY paid_at DESC, id DESC")
    .all(studentId) as {
    id: number;
    label: string;
    amount_millimes: number;
    paid_at: string;
    cancelled_at: string | null;
    cancel_reason: string | null;
  }[];
  const payments = new Map(listPayments({ studentId }).map((p) => [p.id, p]));

  let chargedMillimes = 0;
  let paidMillimes = 0;
  for (const r of rows) {
    if (r.cancelled_at) continue;
    if (r.amount_millimes < 0) chargedMillimes -= r.amount_millimes;
    else paidMillimes += r.amount_millimes;
  }
  return {
    charged: chargedMillimes / 1000,
    paid: paidMillimes / 1000,
    remaining: Math.max(0, chargedMillimes - paidMillimes) / 1000,
    credit: Math.max(0, paidMillimes - chargedMillimes) / 1000,
    transactions: rows.map((r) => ({
      id: String(r.id),
      label: r.label,
      date: r.paid_at,
      amount: r.amount_millimes / 1000,
      payment: payments.get(r.id) ?? null,
      cancelled: r.cancelled_at ? { reason: r.cancel_reason ?? "" } : null,
    })),
  };
}

export function getStudentDossier(
  studentId: number,
  options: { includeFinance: boolean; includeDocuments: boolean; now?: Date },
): StudentDossier | null {
  const student = getStudentIdentity(studentId);
  if (!student) return null;

  const appointments = listAppointments({ studentId, order: "desc" });
  const minutesByPhase = Object.fromEntries(PHASES.map((p) => [p, 0])) as Record<Phase, number>;
  for (const a of appointments) {
    if (a.status === "effectue" && !isExamKind(a.kind)) {
      minutesByPhase[phaseOf(a.kind)] += minutesBetween(a.startsAt, a.endsAt);
    }
  }

  const exams = examProgress(listExamAttempts({ studentId }), options.now);
  return {
    student,
    exams,
    minutesByPhase,
    codeProgress: codeProgress(averageScore(latestScores(studentId)), exams),
    codeTests: listCodeTests(studentId),
    documents: options.includeDocuments
      ? { received: getReceivedDocuments(studentId), counted: getStudentProfile(studentId).documents_validated }
      : null,
    appointments,
    finances: options.includeFinance ? getStudentFinances(studentId) : null,
  };
}
