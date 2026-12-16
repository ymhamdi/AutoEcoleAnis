import "server-only";
import { examProgress } from "@/lib/exams";
import type { AppointmentDTO, DossierTile, Lesson, Transaction } from "@/lib/types";
import { clampPercent } from "@/lib/utils";
import { db } from "../db";
import { listAppointments, listExamAttempts } from "./appointments";

type ProfileRow = {
  code_progress: number;
  hours_required: number;
  documents_validated: number;
  documents_required: number;
};

const DEFAULT_PROFILE: ProfileRow = { code_progress: 0, hours_required: 20, documents_validated: 0, documents_required: 4 };

export function getStudentProfile(studentId: number): ProfileRow {
  const row = db()
    .prepare(
      "SELECT code_progress, hours_required, documents_validated, documents_required FROM student_profiles WHERE user_id = ?",
    )
    .get(studentId) as ProfileRow | undefined;
  return row ? { ...row } : DEFAULT_PROFILE;
}

/** Minutes of completed practical training (Parc + Conduite sessions). */
export function drivingMinutesDone(studentId: number): number {
  const row = db()
    .prepare(
      `SELECT COALESCE(SUM((julianday(ends_at) - julianday(starts_at)) * 1440), 0) AS minutes
         FROM appointments
        WHERE student_id = ? AND kind IN ('parc', 'conduite') AND status = 'effectue'`,
    )
    .get(studentId) as { minutes: number };
  return Math.round(row.minutes);
}

export function studentBalance(studentId: number): number {
  const row = db()
    .prepare("SELECT COALESCE(SUM(amount_millimes), 0) AS total FROM payments WHERE student_id = ? AND cancelled_at IS NULL")
    .get(studentId) as { total: number };
  return row.total / 1000;
}

export function countUpcoming(studentId: number, withinHours: number, now = new Date()) {
  const row = db()
    .prepare(
      `SELECT COUNT(*) AS n FROM appointments
        WHERE student_id = ? AND status = 'planifie' AND starts_at >= ? AND starts_at < ?`,
    )
    .get(studentId, now.toISOString(), new Date(now.getTime() + withinHours * 3_600_000).toISOString()) as {
    n: number;
  };
  return row.n;
}

export function getStudentDashboard(studentId: number, now = new Date()) {
  const conn = db();
  const profile = getStudentProfile(studentId);
  const minutesDone = drivingMinutesDone(studentId);

  const code = clampPercent(profile.code_progress);
  const conduite = clampPercent((minutesDone / (profile.hours_required * 60)) * 100);

  const [next] = listAppointments({
    studentId,
    from: now.toISOString(),
    statuses: ["planifie"],
    kinds: ["parc", "conduite", "examen_parc", "examen_conduite"],
    limit: 1,
  });
  const nextLesson: Lesson | null = next
    ? {
        start: next.startsAt,
        end: next.endsAt,
        instructor: next.instructor ? { id: next.instructor.id, name: shortInstructorName(next.instructor.name) } : null,
        vehicle: next.vehicle?.name ?? null,
        location: next.location,
      }
    : null;

  const scores = (
    conn.prepare("SELECT score FROM code_tests WHERE student_id = ? ORDER BY taken_at DESC LIMIT 4").all(studentId) as {
      score: number;
    }[]
  )
    .map((r) => r.score)
    .reverse();
  const averageScore = scores.length ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : 0;

  const transactions: Transaction[] = (
    conn
      .prepare("SELECT id, label, amount_millimes, paid_at FROM payments WHERE student_id = ? AND cancelled_at IS NULL ORDER BY paid_at DESC LIMIT 3")
      .all(studentId) as { id: number; label: string; amount_millimes: number; paid_at: string }[]
  ).map((r) => ({ id: String(r.id), label: r.label, date: r.paid_at, amount: r.amount_millimes / 1000 }));

  const { evaluations } = conn
    .prepare(
      "SELECT COUNT(*) AS evaluations FROM appointments WHERE student_id = ? AND instructor_feedback IS NOT NULL",
    )
    .get(studentId) as { evaluations: number };

  const hoursDone = Math.round((minutesDone / 60) * 10) / 10;
  const dossier: DossierTile[] = [
    {
      id: "documents",
      label: "Statut documents",
      detail: `${profile.documents_validated}/${profile.documents_required} validés`,
    },
    {
      id: "heures",
      label: "Heures pratiques",
      detail: `${hoursDone.toLocaleString("fr-FR")} h / ${profile.hours_required} h`,
      href: "/etudiant/rendez-vous",
    },
    {
      id: "evaluations",
      label: "Évaluations",
      detail: `${evaluations} bilan${evaluations > 1 ? "s" : ""}`,
      href: "/etudiant/rendez-vous#historique",
    },
  ];

  return {
    formation: {
      overall: Math.round((code + conduite) / 2),
      breakdown: [
        { label: "Code", value: code, tone: "brand" as const },
        { label: "Pratique", value: conduite, tone: "muted" as const },
      ],
    },
    exams: examProgress(listExamAttempts({ studentId }), now),
    nextLesson,
    codeTraining: { average: averageScore, scoreHistory: scores },
    dossier,
    payments: { transactions, balance: studentBalance(studentId) },
  };
}

export function getStudentAppointments(studentId: number, now = new Date()) {
  const all = listAppointments({ studentId });
  const nowIso = now.toISOString();
  const upcoming: AppointmentDTO[] = [];
  const history: AppointmentDTO[] = [];
  for (const a of all) {
    if (a.status === "planifie" && a.startsAt >= nowIso) upcoming.push(a);
    else history.push(a);
  }
  history.reverse();
  return { upcoming, history };
}

function shortInstructorName(name: string) {
  const [first, ...rest] = name.split(" ");
  const last = rest.join(" ");
  return last ? `${first} ${last.charAt(0)}.` : (first ?? name);
}
