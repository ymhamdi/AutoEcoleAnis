import "server-only";
import { LICENSE_CATEGORIES, type LicenseCategory } from "@/lib/categories";
import type { StaffRole } from "@/lib/roles";
import { fullName } from "@/lib/utils";
import { db } from "../db";

export type StaffDTO = {
  id: number;
  role: StaffRole;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string | null;
  active: boolean;
  /** Licence categories an instructor teaches; empty for the other roles. */
  categories: LicenseCategory[];
};

type StaffRow = { id: number; role: StaffRole; first_name: string; last_name: string; email: string; phone: string | null; active: number };

/** Staff accounts with one of these roles, removed ones included (flagged). Never students. */
export function listStaff(roles: readonly StaffRole[]): StaffDTO[] {
  const rows = db()
    .prepare(
      `SELECT id, role, first_name, last_name, email, phone, active FROM users
        WHERE role != 'eleve' ORDER BY first_name, last_name`,
    )
    .all() as StaffRow[];
  const categories = instructorCategories();
  return rows
    .filter((r) => roles.includes(r.role))
    .map((r) => ({
      id: r.id,
      role: r.role,
      firstName: r.first_name,
      lastName: r.last_name,
      name: fullName(r.first_name, r.last_name),
      email: r.email,
      phone: r.phone,
      active: r.active === 1,
      categories: categories.get(r.id) ?? [],
    }));
}

/** Categories taught, per instructor id, in the usual order (B, BH, C, CE, D). */
export function instructorCategories(): Map<number, LicenseCategory[]> {
  const rows = db().prepare("SELECT instructor_id, category FROM instructor_categories").all() as {
    instructor_id: number;
    category: LicenseCategory;
  }[];
  const map = new Map<number, LicenseCategory[]>();
  for (const r of rows) map.set(r.instructor_id, [...(map.get(r.instructor_id) ?? []), r.category]);
  for (const [id, list] of map) map.set(id, LICENSE_CATEGORIES.filter((c) => list.includes(c)));
  return map;
}

export function teachesCategory(instructorId: number, category: LicenseCategory) {
  return Boolean(
    db().prepare("SELECT 1 FROM instructor_categories WHERE instructor_id = ? AND category = ?").get(instructorId, category),
  );
}

export function getStaff(id: number, roles: readonly StaffRole[]): StaffDTO | null {
  return listStaff(roles).find((s) => s.id === id) ?? null;
}
