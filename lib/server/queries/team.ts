import "server-only";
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
    }));
}

export function getStaff(id: number, roles: readonly StaffRole[]): StaffDTO | null {
  return listStaff(roles).find((s) => s.id === id) ?? null;
}
