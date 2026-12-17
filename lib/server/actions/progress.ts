"use server";

import { revalidatePath } from "next/cache";
import { formatShortDate, isDateKey, toDateKey, zonedTimeToUtc } from "@/lib/dates";
import { CODE_TEST_QUESTIONS, codeScore, formatCodeTest, STUDENT_DOCUMENTS, type StudentDocument } from "@/lib/progress";
import { db, nowIso, transaction } from "../db";
import { getStudentIdentity } from "../queries/dossier";
import { instructorTeachesStudent } from "../queries/staff";
import { requireRole } from "../session";

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

function findStudent(value: FormDataEntryValue | null) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? getStudentIdentity(id) : null;
}

function pastDateError(date: string) {
  if (!isDateKey(date)) return "Date invalide.";
  if (date > toDateKey()) return "Cette date est dans le futur.";
  if (date < "2000-01-01") return "Vérifiez l'année.";
  return undefined;
}

export type CodeTestField = "bonnesReponses" | "date";

export type CodeTestFormState =
  | {
      ok?: boolean;
      error?: string;
      fieldErrors?: Partial<Record<CodeTestField, string>>;
      /** Nothing was saved: this test seems to be there already. Resubmit with confirmTest = key to go ahead. */
      warning?: { key: string; title: string; details: string[] };
    }
  | undefined;

/** Records a Code practice test. Instructors can too, for the students they teach. */
export async function saveCodeTest(_prev: CodeTestFormState, formData: FormData): Promise<CodeTestFormState> {
  const user = await requireRole("secretariat", "direction", "instructeur");
  const student = findStudent(formData.get("studentId"));
  if (!student || (user.role === "instructeur" && !instructorTeachesStudent(user.id, student.id))) {
    return { error: "Étudiant introuvable." };
  }

  const typed = text(formData.get("bonnesReponses"));
  const correct = /^\d{1,2}$/.test(typed) && Number(typed) <= CODE_TEST_QUESTIONS ? Number(typed) : null;
  const date = text(formData.get("date"));
  const dateError = pastDateError(date);

  const fieldErrors: Partial<Record<CodeTestField, string>> = {};
  if (correct === null) fieldErrors.bonnesReponses = `Un nombre entre 0 et ${CODE_TEST_QUESTIONS}.`;
  if (dateError) fieldErrors.date = dateError;
  if (correct === null || dateError) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  const conn = db();
  const score = codeScore(correct);
  const takenAt = zonedTimeToUtc(date, "12:00").toISOString();
  const outcome = transaction(conn, (): CodeTestFormState => {
    const twice = conn
      .prepare("SELECT 1 FROM code_tests WHERE student_id = ? AND taken_at = ? AND correct_answers = ? AND cancelled_at IS NULL")
      .get(student.id, takenAt, correct);
    const key = [student.id, date, correct].join("|");
    if (twice && formData.get("confirmTest") !== key) {
      return {
        warning: {
          key,
          title: "Ce test semble déjà enregistré.",
          details: [`${student.name} : ${formatCodeTest({ score, correctAnswers: correct })} le ${formatShortDate(takenAt)}`],
        },
      };
    }
    conn
      .prepare("INSERT INTO code_tests (student_id, score, correct_answers, taken_at, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(student.id, score, correct, takenAt, user.id, nowIso());
    return { ok: true };
  });

  if (outcome?.ok) revalidatePath("/", "layout");
  return outcome;
}

export type CancelCodeTestState = { ok?: boolean; error?: string } | undefined;

/** Cancels a test recorded by mistake: it stays on record with its reason, but no longer counts. */
export async function cancelCodeTest(_prev: CancelCodeTestState, formData: FormData): Promise<CancelCodeTestState> {
  const user = await requireRole("secretariat", "direction");
  const id = Number(formData.get("id"));
  const reason = text(formData.get("reason"));
  if (!Number.isInteger(id) || id <= 0) return { error: "Test introuvable." };
  if (!reason) return { error: "Indiquez le motif de l'annulation." };
  if (reason.length > 200) return { error: "Le motif est limité à 200 caractères." };

  const { changes } = db()
    .prepare("UPDATE code_tests SET cancelled_at = ?, cancelled_by = ?, cancel_reason = ? WHERE id = ? AND cancelled_at IS NULL")
    .run(nowIso(), user.id, reason, id);
  if (changes === 0) return { error: "Ce test est introuvable ou déjà annulé." };

  revalidatePath("/", "layout");
  return { ok: true };
}

export type DocumentsFormState =
  | { ok?: boolean; error?: string; fieldErrors?: Partial<Record<StudentDocument, string>> }
  | undefined;

/** Records which documents the school has received, and when. Office only. */
export async function saveStudentDocuments(_prev: DocumentsFormState, formData: FormData): Promise<DocumentsFormState> {
  const user = await requireRole("secretariat", "direction");
  const student = findStudent(formData.get("studentId"));
  if (!student) return { error: "Étudiant introuvable." };

  const fieldErrors: Partial<Record<StudentDocument, string>> = {};
  const changes: [StudentDocument, string | null][] = [];
  for (const document of STUDENT_DOCUMENTS) {
    const receivedOn = formData.has(`recu_${document}`) ? text(formData.get(`date_${document}`)) : null;
    const dateError = receivedOn === null ? undefined : pastDateError(receivedOn);
    if (dateError) fieldErrors[document] = dateError;
    // Left as it was in this form: someone else may have saved it meanwhile.
    if ((receivedOn ?? "") !== text(formData.get(`avant_${document}`))) changes.push([document, receivedOn]);
  }
  if (Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  if (changes.length === 0) return { ok: true };

  const conn = db();
  transaction(conn, () => {
    for (const [document, receivedOn] of changes) {
      if (receivedOn === null) {
        conn.prepare("DELETE FROM student_documents WHERE student_id = ? AND document = ?").run(student.id, document);
      } else {
        conn
          .prepare(
            `INSERT INTO student_documents (student_id, document, received_on, recorded_by, created_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (student_id, document) DO UPDATE SET
               received_on = excluded.received_on, recorded_by = excluded.recorded_by, created_at = excluded.created_at`,
          )
          .run(student.id, document, receivedOn, user.id, nowIso());
      }
    }
    conn
      .prepare(
        `INSERT INTO student_profiles (user_id, documents_validated, registered_at)
         SELECT ?, COUNT(*), ? FROM student_documents WHERE student_id = ?
         ON CONFLICT (user_id) DO UPDATE SET documents_validated = excluded.documents_validated`,
      )
      .run(student.id, nowIso(), student.id);
  });

  revalidatePath("/", "layout");
  return { ok: true };
}
