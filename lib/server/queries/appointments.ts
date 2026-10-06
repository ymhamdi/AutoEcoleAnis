import "server-only";
import type { SQLInputValue } from "node:sqlite";
import type { AppointmentKind, AppointmentStatus } from "@/lib/appointments";
import type { AppointmentDTO, Ref } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db } from "../db";

const BASE_SELECT = /* sql */ `
  SELECT a.id, a.kind, a.status, a.starts_at, a.ends_at, a.location, a.notes, a.instructor_feedback,
         s.id AS student_id, s.first_name AS student_first, s.last_name AS student_last,
         i.id AS instructor_id, i.first_name AS instructor_first, i.last_name AS instructor_last,
         v.id AS vehicle_id, v.name AS vehicle_name
    FROM appointments a
    JOIN users s ON s.id = a.student_id
    LEFT JOIN users i ON i.id = a.instructor_id
    LEFT JOIN vehicles v ON v.id = a.vehicle_id`;

type AppointmentRow = {
  id: number;
  kind: AppointmentKind;
  status: AppointmentStatus;
  starts_at: string;
  ends_at: string;
  location: string | null;
  notes: string | null;
  instructor_feedback: string | null;
  student_id: number;
  student_first: string;
  student_last: string;
  instructor_id: number | null;
  instructor_first: string | null;
  instructor_last: string | null;
  vehicle_id: number | null;
  vehicle_name: string | null;
};

function toDTO(row: AppointmentRow): AppointmentDTO {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    location: row.location,
    notes: row.notes,
    feedback: row.instructor_feedback,
    student: { id: row.student_id, name: fullName(row.student_first, row.student_last) },
    instructor:
      row.instructor_id != null
        ? { id: row.instructor_id, name: fullName(row.instructor_first ?? "", row.instructor_last ?? "") }
        : null,
    vehicle: row.vehicle_id != null ? { id: row.vehicle_id, name: row.vehicle_name ?? "" } : null,
  };
}

export type AppointmentFilters = {
  from?: string; // UTC ISO, inclusive
  to?: string; // UTC ISO, exclusive
  studentId?: number;
  instructorId?: number;
  statuses?: AppointmentStatus[];
  kinds?: AppointmentKind[];
  order?: "asc" | "desc";
  limit?: number;
};

export function listAppointments(filters: AppointmentFilters = {}): AppointmentDTO[] {
  const where: string[] = [];
  const params: SQLInputValue[] = [];
  const add = (clause: string, ...values: SQLInputValue[]) => {
    where.push(clause);
    params.push(...values);
  };
  const placeholders = (values: unknown[]) => values.map(() => "?").join(", ");

  if (filters.from) add("a.starts_at >= ?", filters.from);
  if (filters.to) add("a.starts_at < ?", filters.to);
  if (filters.studentId != null) add("a.student_id = ?", filters.studentId);
  if (filters.instructorId != null) add("a.instructor_id = ?", filters.instructorId);
  if (filters.statuses?.length) add(`a.status IN (${placeholders(filters.statuses)})`, ...filters.statuses);
  if (filters.kinds?.length) add(`a.kind IN (${placeholders(filters.kinds)})`, ...filters.kinds);

  const sql = [
    BASE_SELECT,
    where.length ? `WHERE ${where.join(" AND ")}` : "",
    `ORDER BY a.starts_at ${filters.order === "desc" ? "DESC" : "ASC"}`,
    filters.limit ? `LIMIT ${Math.max(1, Math.floor(filters.limit))}` : "",
  ].join("\n");

  return (db().prepare(sql).all(...params) as AppointmentRow[]).map(toDTO);
}

export function getAppointment(id: number): AppointmentDTO | null {
  const row = db().prepare(`${BASE_SELECT} WHERE a.id = ?`).get(id) as AppointmentRow | undefined;
  return row ? toDTO(row) : null;
}

/** Active (non-cancelled, non-absent) appointments overlapping [startsAt, endsAt) that share a person or vehicle. */
export function findConflicts(input: {
  startsAt: string;
  endsAt: string;
  studentId: number;
  instructorId: number | null;
  vehicleId: number | null;
  excludeId?: number;
}): AppointmentDTO[] {
  const rows = db()
    .prepare(
      `${BASE_SELECT}
        WHERE a.status IN ('planifie', 'effectue')
          AND a.starts_at < :endsAt AND a.ends_at > :startsAt
          AND a.id != :excludeId
          AND (a.student_id = :studentId
               OR (:instructorId IS NOT NULL AND a.instructor_id = :instructorId)
               OR (:vehicleId IS NOT NULL AND a.vehicle_id = :vehicleId))
        ORDER BY a.starts_at`,
    )
    .all({
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      studentId: input.studentId,
      instructorId: input.instructorId,
      vehicleId: input.vehicleId,
      excludeId: input.excludeId ?? -1,
    }) as AppointmentRow[];
  return rows.map(toDTO);
}

// --- Form options -------------------------------------------------------------

type NameRow = { id: number; first_name: string; last_name: string };

function listUsersByRole(role: "eleve" | "instructeur"): Ref[] {
  return (
    db()
      .prepare("SELECT id, first_name, last_name FROM users WHERE role = ? AND active = 1 ORDER BY first_name, last_name")
      .all(role) as NameRow[]
  ).map((r) => ({ id: r.id, name: fullName(r.first_name, r.last_name) }));
}

export const listStudentOptions = () => listUsersByRole("eleve");
export const listInstructorOptions = () => listUsersByRole("instructeur");

export function listVehicleOptions(): (Ref & { transmission: string })[] {
  return (
    db().prepare("SELECT id, name, plate, transmission FROM vehicles ORDER BY name").all() as {
      id: number;
      name: string;
      plate: string;
      transmission: string;
    }[]
  ).map((v) => ({ id: v.id, name: `${v.name} · ${v.plate}`, transmission: v.transmission }));
}

export function userHasRole(userId: number, role: "eleve" | "instructeur") {
  return Boolean(db().prepare("SELECT 1 FROM users WHERE id = ? AND role = ? AND active = 1").get(userId, role));
}

export function vehicleExists(vehicleId: number) {
  return Boolean(db().prepare("SELECT 1 FROM vehicles WHERE id = ?").get(vehicleId));
}

/** Number of non-cancelled appointments per local day key in [from, to). */
export function countByDay(fromIso: string, toIso: string, toKey: (iso: string) => string, instructorId?: number) {
  const rows = db()
    .prepare(
      `SELECT starts_at FROM appointments
        WHERE starts_at >= ? AND starts_at < ? AND status != 'annule'
          ${instructorId != null ? "AND instructor_id = ?" : ""}`,
    )
    .all(...([fromIso, toIso, ...(instructorId != null ? [instructorId] : [])] as SQLInputValue[])) as {
    starts_at: string;
  }[];
  const counts: Record<string, number> = {};
  for (const r of rows) {
    const key = toKey(r.starts_at);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
