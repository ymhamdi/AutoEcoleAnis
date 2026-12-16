"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CATEGORY_LABELS, CATEGORY_SHORT_LABELS, isCategory } from "@/lib/categories";
import { isDateKey, toDateKey, zonedTimeToUtc } from "@/lib/dates";
import { fullName, parseDinars } from "@/lib/utils";
import { db, nowIso, transaction } from "../db";
import { generatePassword, hashPassword, NO_LOGIN_HASH, noLoginEmail } from "../password";
import { getStudentIdentity } from "../queries/dossier";
import { clearLoginFailuresFor } from "../rate-limit";
import { requireRole } from "../session";

export type StudentField = "firstName" | "lastName" | "phone" | "cin" | "category";

export type StudentFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<StudentField, string>>;
    }
  | undefined;

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

/** Identity fields shared by the new student and edit forms. `id`: the student being edited. */
function readIdentity(formData: FormData, id: number | null) {
  const firstName = text(formData.get("firstName"));
  const lastName = text(formData.get("lastName"));
  const phoneDigits = text(formData.get("phone")).replace(/\s/g, "");
  const cin = text(formData.get("cin")).replace(/\s/g, "");
  const category = formData.get("category");

  const fieldErrors: Partial<Record<StudentField, string>> = {};
  if (!firstName) fieldErrors.firstName = "Le prénom est obligatoire.";
  else if (firstName.length > 60) fieldErrors.firstName = "60 caractères maximum.";
  if (lastName.length > 60) fieldErrors.lastName = "60 caractères maximum.";
  if (phoneDigits && !/^\d{8}$/.test(phoneDigits)) fieldErrors.phone = "8 chiffres, par exemple 98 412 309.";
  // Stored in the usual "98 412 309" grouping.
  const phone = phoneDigits ? `${phoneDigits.slice(0, 2)} ${phoneDigits.slice(2, 5)} ${phoneDigits.slice(5)}` : "";
  if (cin && !/^\d{8}$/.test(cin)) fieldErrors.cin = "Le numéro de CIN compte 8 chiffres.";
  if (!isCategory(category)) fieldErrors.category = "Choisissez une catégorie.";

  if (!fieldErrors.cin && cin) {
    const taken = db().prepare("SELECT user_id FROM student_profiles WHERE cin = ? AND user_id IS NOT ?").get(cin, id);
    if (taken) fieldErrors.cin = "Ce numéro de CIN est déjà utilisé par un autre élève.";
  }

  return { firstName, lastName, phone, cin, category, fieldErrors };
}

/** What is wrong with a login e-mail, null when it can be used. `id`: the user it is meant for. */
function emailError(email: string, id: number | null) {
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Adresse e-mail invalide.";
  const taken = db().prepare("SELECT 1 FROM users WHERE email = ? AND id IS NOT ?").get(email, id);
  return taken ? "Cette adresse est déjà utilisée par un autre compte." : null;
}

export type NewStudentField = StudentField | "registeredAt" | "forfait" | "email";

export type NewStudentState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<NewStudentField, string>>;
      /** Registered with a login: the password is only ever shown here, the database keeps its hash. */
      created?: { id: number; name: string; email: string; password: string };
    }
  | undefined;

/** Registers a student with their forfait, and a login when an e-mail is given. */
export async function createStudent(_prev: NewStudentState, formData: FormData): Promise<NewStudentState> {
  const user = await requireRole("secretariat", "direction");

  const email = text(formData.get("email")).toLowerCase();
  // Hashed first: everything below runs without a pause, so the checks still hold when saving.
  const password = email ? generatePassword() : null;
  const passwordHash = password ? await hashPassword(password) : NO_LOGIN_HASH;

  const identity = readIdentity(formData, null);
  const { firstName, lastName, phone, cin, category } = identity;
  const fieldErrors: Partial<Record<NewStudentField, string>> = identity.fieldErrors;
  const forfait = parseDinars(text(formData.get("forfait")));
  const date = text(formData.get("registeredAt"));
  const today = toDateKey();

  if (!lastName) fieldErrors.lastName = "Le nom est obligatoire.";
  if (forfait === null) fieldErrors.forfait = "Montant en DT, par exemple 850 ou 850,500.";
  else if (forfait === 0) fieldErrors.forfait = "Le forfait doit être supérieur à 0.";
  if (!isDateKey(date)) fieldErrors.registeredAt = "Date invalide.";
  else if (date > today) fieldErrors.registeredAt = "Cette date est dans le futur.";
  else if (date < "2000-01-01") fieldErrors.registeredAt = "Vérifiez l'année.";
  if (email) {
    const problem = emailError(email, null);
    if (problem) fieldErrors.email = problem;
  }
  if (!forfait || !isCategory(category) || Object.keys(fieldErrors).length > 0) {
    return { error: "Vérifiez les champs indiqués.", fieldErrors };
  }

  const registeredAt = date === today ? nowIso() : zonedTimeToUtc(date, "12:00").toISOString();
  const conn = db();
  const id = transaction(conn, () => {
    const studentId = Number(
      conn
        .prepare("INSERT INTO users (email, password_hash, role, first_name, last_name, phone) VALUES (?, ?, 'eleve', ?, ?, ?)")
        .run(email || noLoginEmail(), passwordHash, firstName, lastName, phone || null).lastInsertRowid,
    );
    conn
      .prepare("INSERT INTO student_profiles (user_id, license, cin, registered_at) VALUES (?, ?, ?, ?)")
      .run(studentId, category, cin || null, registeredAt);
    // The ledger holds charges as negative amounts.
    conn
      .prepare("INSERT INTO payments (student_id, label, amount_millimes, paid_at, recorded_by) VALUES (?, ?, ?, ?, ?)")
      .run(studentId, `Forfait permis ${CATEGORY_SHORT_LABELS[category]}`, -forfait, registeredAt, user.id);
    return studentId;
  });

  revalidatePath("/", "layout");
  if (password) return { created: { id, name: fullName(firstName, lastName), email, password } };
  redirect(`/etudiants/${id}?ok=cree`);
}

export type StudentAccessState =
  | { error?: string; fieldErrors?: { email?: string }; created?: { email: string; password: string } }
  | undefined;

/** Gives a student a login, or a new password when theirs is lost. The old password and open sessions stop working. */
export async function saveStudentAccess(_prev: StudentAccessState, formData: FormData): Promise<StudentAccessState> {
  await requireRole("secretariat", "direction");

  const email = text(formData.get("email")).toLowerCase();
  // Hashed first: the checks and the write below run without a pause.
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  const id = Number(formData.get("id"));
  // Students only: office and instructor accounts can't be changed from here.
  const student = Number.isInteger(id) && id > 0 ? getStudentIdentity(id) : null;
  if (!student) return { error: "Cet élève n'existe plus." };
  const problem = email ? emailError(email, id) : "Indiquez l'adresse e-mail de l'étudiant.";
  if (problem) return { error: "Vérifiez les champs indiqués.", fieldErrors: { email: problem } };

  const conn = db();
  transaction(conn, () => {
    conn.prepare("UPDATE users SET email = ?, password_hash = ? WHERE id = ?").run(email, passwordHash, id);
    conn.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
  });
  clearLoginFailuresFor(email);

  revalidatePath("/", "layout");
  return { created: { email, password } };
}

/** Secretariat / gérant edit a student's identity and licence category. */
export async function updateStudentDossier(_prev: StudentFormState, formData: FormData): Promise<StudentFormState> {
  await requireRole("secretariat", "direction");

  const id = Number(formData.get("id"));
  const student = Number.isInteger(id) && id > 0 ? getStudentIdentity(id) : null;
  if (!student) return { error: "Cet élève n'existe plus." };

  const { firstName, lastName, phone, cin, category, fieldErrors } = readIdentity(formData, id);

  // Planned practical sessions are booked on vehicles of the current category.
  if (!fieldErrors.category && category !== student.category) {
    const { planned } = db()
      .prepare(
        `SELECT COUNT(*) AS planned FROM appointments
          WHERE student_id = ? AND status = 'planifie' AND vehicle_id IS NOT NULL AND starts_at > ?`,
      )
      .get(id, new Date().toISOString()) as { planned: number };
    if (planned > 0) {
      fieldErrors.category = `${planned} séance${planned > 1 ? "s" : ""} pratique${planned > 1 ? "s" : ""} déjà planifiée${
        planned > 1 ? "s" : ""
      } sur un véhicule ${CATEGORY_LABELS[student.category]}. Annulez-les avant de changer de catégorie.`;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Vérifiez les champs indiqués.", fieldErrors };
  }

  const conn = db();
  transaction(conn, () => {
    conn.prepare("UPDATE users SET first_name = ?, last_name = ?, phone = ? WHERE id = ?").run(firstName, lastName, phone || null, id);
    const updated = conn
      .prepare("UPDATE student_profiles SET license = ?, cin = ? WHERE user_id = ?")
      .run(category as string, cin || null, id);
    if (updated.changes === 0) {
      conn
        .prepare("INSERT INTO student_profiles (user_id, license, cin, registered_at) VALUES (?, ?, ?, ?)")
        .run(id, category as string, cin || null, new Date().toISOString());
    }
  });

  revalidatePath("/", "layout");
  redirect(`/etudiants/${id}?ok=modifie`);
}
