import { PHASES, type AppointmentStatus, type ExamResult, type Phase } from "./appointments";

/** One official exam appointment, as needed to derive a phase's status. */
export type ExamAttempt = {
  id: number;
  studentId: number;
  phase: Phase;
  startsAt: string; // UTC ISO
  status: AppointmentStatus;
  result: ExamResult | null;
};

export const EXAM_PHASE_STATUSES = ["en_attente", "programme", "a_saisir", "reussi", "echoue", "absent"] as const;
export type ExamPhaseStatus = (typeof EXAM_PHASE_STATUSES)[number];

export const EXAM_PHASE_STATUS_LABELS: Record<ExamPhaseStatus, string> = {
  en_attente: "En attente",
  programme: "Programmé",
  a_saisir: "Résultat à saisir",
  reussi: "Réussi",
  echoue: "Échoué",
  absent: "Absent",
};

export type ExamPhaseState = {
  status: ExamPhaseStatus;
  /** Date of the exam the status refers to (passed, planned or last attempt). */
  date: string | null;
  /** Exams actually sat or missed (cancelled ones don't count). */
  attempts: number;
};

/**
 * Status of one phase from its exam history: a pass wins, then a planned
 * exam, otherwise the outcome of the last attempt.
 */
export function examPhaseState(attempts: ExamAttempt[], now = new Date()): ExamPhaseState {
  const nowIso = now.toISOString();
  const live = attempts
    .filter((a) => a.status !== "annule")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const sat = live.filter((a) => a.status === "effectue" || a.status === "absent").length;

  const passed = live.find((a) => a.status === "effectue" && a.result === "reussi");
  if (passed) return { status: "reussi", date: passed.startsAt, attempts: sat };

  const planned = live.find((a) => a.status === "planifie");
  if (planned) {
    return { status: planned.startsAt <= nowIso ? "a_saisir" : "programme", date: planned.startsAt, attempts: sat };
  }

  const last = live.at(-1);
  if (!last) return { status: "en_attente", date: null, attempts: 0 };
  if (last.status === "absent") return { status: "absent", date: last.startsAt, attempts: sat };
  if (last.result === "echoue") return { status: "echoue", date: last.startsAt, attempts: sat };
  // Exam marked done before results were recorded.
  return { status: "a_saisir", date: last.startsAt, attempts: sat };
}

export type ExamProgress = Record<Phase, ExamPhaseState>;

/** Per-phase status for one student's exam attempts. */
export function examProgress(attempts: ExamAttempt[], now = new Date()): ExamProgress {
  return Object.fromEntries(
    PHASES.map((phase) => [phase, examPhaseState(attempts.filter((a) => a.phase === phase), now)]),
  ) as ExamProgress;
}
