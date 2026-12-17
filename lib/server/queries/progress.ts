import "server-only";
import { RECENT_TESTS, type CodeTestDTO, type ReceivedDocuments, type StudentDocument } from "@/lib/progress";
import { fullName } from "@/lib/utils";
import { db } from "../db";

/** A student's latest valid scores in %, oldest first. */
export function latestScores(studentId: number): number[] {
  const rows = db()
    .prepare("SELECT score FROM code_tests WHERE student_id = ? AND cancelled_at IS NULL ORDER BY taken_at DESC, id DESC LIMIT ?")
    .all(studentId, RECENT_TESTS) as { score: number }[];
  return rows.map((r) => r.score).reverse();
}

export const averageScore = (scores: number[]) =>
  scores.length ? scores.reduce((sum, s) => sum + s, 0) / scores.length : null;

/** Code practice tests (cancelled ones included, flagged), most recent first. */
export function listCodeTests(studentId: number): CodeTestDTO[] {
  const rows = db()
    .prepare(
      `SELECT t.id, t.score, t.correct_answers, t.taken_at, u.first_name AS recorder_first, u.last_name AS recorder_last,
              t.cancelled_at, t.cancel_reason, c.first_name AS canceller_first, c.last_name AS canceller_last
         FROM code_tests t
         LEFT JOIN users u ON u.id = t.recorded_by
         LEFT JOIN users c ON c.id = t.cancelled_by
        WHERE t.student_id = ?
        ORDER BY t.taken_at DESC, t.id DESC`,
    )
    .all(studentId) as {
    id: number;
    score: number;
    correct_answers: number | null;
    taken_at: string;
    recorder_first: string | null;
    recorder_last: string | null;
    cancelled_at: string | null;
    cancel_reason: string | null;
    canceller_first: string | null;
    canceller_last: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    score: r.score,
    correctAnswers: r.correct_answers,
    date: r.taken_at,
    recordedBy: r.recorder_first ? fullName(r.recorder_first, r.recorder_last ?? "") : null,
    cancelled: r.cancelled_at
      ? {
          at: r.cancelled_at,
          by: r.canceller_first ? fullName(r.canceller_first, r.canceller_last ?? "") : null,
          reason: r.cancel_reason ?? "",
        }
      : null,
  }));
}

export function getReceivedDocuments(studentId: number): ReceivedDocuments {
  const rows = db().prepare("SELECT document, received_on FROM student_documents WHERE student_id = ?").all(studentId) as {
    document: StudentDocument;
    received_on: string;
  }[];
  return Object.fromEntries(rows.map((r) => [r.document, r.received_on]));
}
