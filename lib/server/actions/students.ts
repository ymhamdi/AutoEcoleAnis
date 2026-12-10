"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CATEGORY_LABELS, isCategory } from "@/lib/categories";
import { db, transaction } from "../db";
import { getStudentIdentity } from "../queries/dossier";
import { requireRole } from "../session";

export type StudentField = "firstName" | "lastName" | "phone" | "cin" | "category";

export type StudentFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<StudentField, string>>;
    }
  | undefined;

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

/** Secretariat / gérant edit a student's identity and licence category. */
export async function updateStudentDossier(_prev: StudentFormState, formData: FormData): Promise<StudentFormState> {
  await requireRole("secretariat", "direction");

  const id = Number(formData.get("id"));
  const student = Number.isInteger(id) && id > 0 ? getStudentIdentity(id) : null;
  if (!student) return { error: "Cet élève n'existe plus." };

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
    const taken = db().prepare("SELECT user_id FROM student_profiles WHERE cin = ? AND user_id != ?").get(cin, id);
    if (taken) fieldErrors.cin = "Ce numéro de CIN est déjà utilisé par un autre élève.";
  }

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
