"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { KINDS_WITH_VEHICLE } from "@/lib/appointments";
import { CATEGORY_SHORT_LABELS, LICENSE_CATEGORIES, type LicenseCategory } from "@/lib/categories";
import { MANAGED_STAFF, type StaffRole } from "@/lib/roles";
import { fullName } from "@/lib/utils";
import { db, transaction } from "../db";
import { emailError, parsePhone } from "../identity";
import { generatePassword, hashPassword } from "../password";
import { getStudentCategory, listUpcoming } from "../queries/appointments";
import { getStaff } from "../queries/team";
import { clearLoginFailuresFor } from "../rate-limit";
import { requireRole } from "../session";

// The gérant manages every staff account, the secrétariat instructors only (MANAGED_STAFF).
// Checked here on every action: the pages only hide what can't be done.

export type StaffField = "role" | "firstName" | "lastName" | "phone" | "email" | "categories";
export type StaffLogin = { name: string; role: StaffRole; email: string; password: string };
export type StaffFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<StaffField, string>>;
      /** The password is only ever shown here, the database keeps its hash. */
      created?: StaffLogin;
    }
  | undefined;

const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();
const GONE = "Ce compte n'existe plus, ou vous ne pouvez pas le gérer.";

/** The active account a form is about, if this user may manage it. */
function staffFrom(formData: FormData, roles: readonly StaffRole[]) {
  const staff = getStaff(Number(formData.get("id")), roles);
  return staff?.active ? staff : null;
}

function readStaff(formData: FormData, id: number | null) {
  const firstName = text(formData.get("firstName"));
  const lastName = text(formData.get("lastName"));
  const phone = parsePhone(text(formData.get("phone")));
  const email = text(formData.get("email")).toLowerCase();
  const checked = formData.getAll("categories");
  const categories = LICENSE_CATEGORIES.filter((c) => checked.includes(c));

  const fieldErrors: Partial<Record<StaffField, string>> = {};
  if (!firstName) fieldErrors.firstName = "Le prénom est obligatoire.";
  else if (firstName.length > 60) fieldErrors.firstName = "60 caractères maximum.";
  if (lastName.length > 60) fieldErrors.lastName = "60 caractères maximum.";
  if (phone === null) fieldErrors.phone = "8 chiffres, par exemple 98 412 309.";
  const problem = email ? emailError(email, id) : "L'e-mail sert à se connecter : il est obligatoire.";
  if (problem) fieldErrors.email = problem;
  return { firstName, lastName, phone, email, categories, fieldErrors };
}

const NO_CATEGORY = "Cochez au moins une catégorie enseignée.";

function saveCategories(instructorId: number, categories: readonly LicenseCategory[]) {
  const conn = db();
  conn.prepare("DELETE FROM instructor_categories WHERE instructor_id = ?").run(instructorId);
  const insert = conn.prepare("INSERT INTO instructor_categories (instructor_id, category) VALUES (?, ?)");
  for (const category of categories) insert.run(instructorId, category);
}

/** Creates an instructor, secrétariat or gérant account with a generated password. */
export async function createStaff(_prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const user = await requireRole("secretariat", "direction");
  // Hashed first: everything below runs without a pause, so the checks still hold when saving.
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  const { firstName, lastName, phone, email, categories, fieldErrors } = readStaff(formData, null);
  const role = MANAGED_STAFF[user.role].find((r) => r === formData.get("role"));
  if (!role) fieldErrors.role = "Choisissez une fonction.";
  if (!lastName) fieldErrors.lastName = "Le nom est obligatoire.";
  if (role === "instructeur" && categories.length === 0) fieldErrors.categories = NO_CATEGORY;
  if (!role || Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  const conn = db();
  transaction(conn, () => {
    const id = conn
      .prepare("INSERT INTO users (email, password_hash, role, first_name, last_name, phone) VALUES (?, ?, ?, ?, ?, ?)")
      .run(email, passwordHash, role, firstName, lastName, phone || null).lastInsertRowid;
    if (role === "instructeur") saveCategories(Number(id), categories);
  });
  revalidatePath("/", "layout");
  return { created: { name: fullName(firstName, lastName), role, email, password } };
}

/** Edits a staff member's name, phone and sign-in e-mail. The role never changes: past pay and sessions depend on it. */
export async function updateStaff(_prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const user = await requireRole("secretariat", "direction");
  const staff = staffFrom(formData, MANAGED_STAFF[user.role]);
  if (!staff) return { error: GONE };

  const { firstName, lastName, phone, email, categories, fieldErrors } = readStaff(formData, staff.id);
  const instructor = staff.role === "instructeur";
  if (instructor && categories.length === 0) fieldErrors.categories = NO_CATEGORY;
  else if (instructor) {
    // A category can't be taken away while sessions of that category are still planned with them.
    const removed = staff.categories.filter((c) => !categories.includes(c));
    const planned = removed.length
      ? listUpcoming({ instructorId: staff.id }).filter(
          (a) => KINDS_WITH_VEHICLE.includes(a.kind) && removed.includes(getStudentCategory(a.student.id) ?? "B"),
        ).length
      : 0;
    if (planned > 0) {
      fieldErrors.categories = `${planned} séance${planned > 1 ? "s" : ""} à venir en ${removed.map((c) => CATEGORY_SHORT_LABELS[c]).join(", ")} : réattribuez-les ou annulez-les avant de retirer cette catégorie.`;
    }
  }
  if (Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  const conn = db();
  transaction(conn, () => {
    conn
      .prepare("UPDATE users SET first_name = ?, last_name = ?, phone = ?, email = ? WHERE id = ?")
      .run(firstName, lastName, phone || null, email, staff.id);
    if (instructor) saveCategories(staff.id, categories);
  });
  revalidatePath("/", "layout");
  redirect("/moniteurs/equipe?ok=modifie");
}

/** Replaces a lost password. The old one and every open session stop working. */
export async function resetStaffPassword(_prev: StaffFormState, formData: FormData): Promise<StaffFormState> {
  const user = await requireRole("secretariat", "direction");
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  const staff = staffFrom(formData, MANAGED_STAFF[user.role]);
  if (!staff) return { error: GONE };
  if (staff.id === user.id) return { error: "Changez votre propre mot de passe depuis « Mon mot de passe »." };

  const conn = db();
  transaction(conn, () => {
    conn.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, staff.id);
    conn.prepare("DELETE FROM sessions WHERE user_id = ?").run(staff.id);
  });
  clearLoginFailuresFor(staff.email);
  return { created: { name: staff.name, role: staff.role, email: staff.email, password } };
}

export type RemoveState = { error?: string } | undefined;

/** Closes an account: signed out, no longer offered for new sessions. Past sessions and pay stay. */
export async function removeStaff(_prev: RemoveState, formData: FormData): Promise<RemoveState> {
  const user = await requireRole("secretariat", "direction");
  const staff = staffFrom(formData, MANAGED_STAFF[user.role]);
  if (!staff) return { error: GONE };
  // Nobody removes their own account, so there is always a gérant left.
  if (staff.id === user.id) return { error: "Vous ne pouvez pas retirer votre propre compte." };
  if (listUpcoming({ instructorId: staff.id }).length > 0) {
    revalidatePath("/", "layout");
    return { error: "Des séances à venir lui sont attribuées. Réattribuez-les ou annulez-les d'abord." };
  }

  const conn = db();
  transaction(conn, () => {
    conn.prepare("UPDATE users SET active = 0 WHERE id = ?").run(staff.id);
    conn.prepare("DELETE FROM sessions WHERE user_id = ?").run(staff.id);
  });
  revalidatePath("/", "layout");
  redirect("/moniteurs/equipe?ok=retire");
}

/** Reopens a removed account, with the password it had. */
export async function restoreStaff(formData: FormData) {
  const user = await requireRole("secretariat", "direction");
  const staff = getStaff(Number(formData.get("id")), MANAGED_STAFF[user.role]);
  if (!staff) return;
  db().prepare("UPDATE users SET active = 1 WHERE id = ?").run(staff.id);
  revalidatePath("/", "layout");
  redirect("/moniteurs/equipe?ok=remis");
}
