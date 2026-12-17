// Student progress: Code practice tests, and the documents of the student's file.
import type { ExamProgress } from "./exams";

/** Questions in a Code practice test: staff type the correct answers, the score in % is worked out. */
export const CODE_TEST_QUESTIONS = 30;
/** Latest tests averaged into the Code progress. */
export const RECENT_TESTS = 4;

export const codeScore = (correctAnswers: number) => Math.round((correctAnswers / CODE_TEST_QUESTIONS) * 100);

/** Code progress in %: average of the latest tests, 100 once the official exam is passed. */
export const codeProgress = (averageScore: number | null, exams: ExamProgress) =>
  exams.code.status === "reussi" ? 100 : Math.round(averageScore ?? 0);

export type CodeTestDTO = {
  id: number;
  /** In %. */
  score: number;
  /** Null for tests entered as a percentage, before the app asked for correct answers. */
  correctAnswers: number | null;
  date: string; // UTC ISO
  recordedBy: string | null;
  cancelled: { at: string; by: string | null; reason: string } | null;
};

/** "24/30 · 80 %" */
export const formatCodeTest = ({ score, correctAnswers }: Pick<CodeTestDTO, "score" | "correctAnswers">) =>
  correctAnswers === null ? `${score} %` : `${correctAnswers}/${CODE_TEST_QUESTIONS} · ${score} %`;

export const STUDENT_DOCUMENTS = ["cin", "photos", "certificat_medical", "demande"] as const;
export type StudentDocument = (typeof STUDENT_DOCUMENTS)[number];

export const STUDENT_DOCUMENT_LABELS: Record<StudentDocument, string> = {
  cin: "Copie de la CIN",
  photos: "Photos d'identité",
  certificat_medical: "Certificat médical",
  demande: "Demande de permis signée",
};

/** Date key each document was received on; a missing document has no entry. */
export type ReceivedDocuments = Partial<Record<StudentDocument, string>>;
