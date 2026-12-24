import "server-only";
import type { SQLInputValue } from "node:sqlite";
import { phaseOf, type AppointmentKind, type AppointmentStatus, type ExamResult } from "@/lib/appointments";
import type { LicenseCategory } from "@/lib/categories";
import type { ExamAttempt } from "@/lib/exams";
import type { AppointmentDTO, CategorizedRef, InstructorRef, Ref } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db, nowIso } from "../db";
import { instructorCategories } from "./team";

const BASE_SELECT = /* sql */ `
  SELECT a.id, a.kind, a.status, a.exam_result, a.starts_at, a.ends_at, a.location, a.notes, a.instructor_feedback,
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
  exam_result: ExamResult | null;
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
    examResult: row.exam_result,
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
  vehicleId?: number;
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
  if (filters.vehicleId != null) add("a.vehicle_id = ?", filters.vehicleId);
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

/** Planned sessions not started yet: they must be moved or cancelled before their instructor or vehicle is removed. */
export function listUpcoming(filters: { instructorId: number } | { vehicleId: number }): AppointmentDTO[] {
  return listAppointments({ ...filters, from: nowIso(), statuses: ["planifie"] });
}

export function getAppointment(id: number): AppointmentDTO | null {
  const row = db().prepare(`${BASE_SELECT} WHERE a.id = ?`).get(id) as AppointmentRow | undefined;
  return row ? toDTO(row) : null;
}

/**
 * Active (non-cancelled, non-absent) appointments overlapping [startsAt, endsAt) that share a person or vehicle.
 * Code sessions are group classes: the same class (same instructor, same start and end) doesn't block its instructor.
 */
export function findConflicts(input: {
  kind: AppointmentKind;
  startsAt: string;
  endsAt: string;
  studentId: number;
  instructorId: number | null;
  vehicleId: number | null;
  /** Match every vehicle of this category (to explain why none is free). */
  vehicleCategory?: LicenseCategory;
  excludeId?: number;
}): AppointmentDTO[] {
  const rows = db()
    .prepare(
      `${BASE_SELECT}
        WHERE a.status IN ('planifie', 'effectue')
          AND a.starts_at < :endsAt AND a.ends_at > :startsAt
          AND a.id != :excludeId
          AND (a.student_id = :studentId
               OR (:instructorId IS NOT NULL AND a.instructor_id = :instructorId
                   AND NOT (:kind = 'code' AND a.kind = 'code' AND a.starts_at = :startsAt AND a.ends_at = :endsAt))
               OR (:vehicleId IS NOT NULL AND a.vehicle_id = :vehicleId)
               OR (:vehicleCategory IS NOT NULL AND v.category = :vehicleCategory))
        ORDER BY a.starts_at`,
    )
    .all({
      kind: input.kind,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      studentId: input.studentId,
      instructorId: input.instructorId,
      vehicleId: input.vehicleId,
      vehicleCategory: input.vehicleCategory ?? null,
      excludeId: input.excludeId ?? -1,
    }) as AppointmentRow[];
  return rows.map(toDTO);
}

// --- Form options -------------------------------------------------------------

type NameRow = { id: number; first_name: string; last_name: string };

export function listInstructorOptions(): InstructorRef[] {
  const categories = instructorCategories();
  return (
    db()
      .prepare("SELECT id, first_name, last_name FROM users WHERE role = 'instructeur' AND active = 1 ORDER BY first_name, last_name")
      .all() as NameRow[]
  ).map((r) => ({ id: r.id, name: fullName(r.first_name, r.last_name), categories: categories.get(r.id) ?? [] }));
}

export function listStudentOptions(): CategorizedRef[] {
  return (
    db()
      .prepare(
        `SELECT u.id, u.first_name, u.last_name, COALESCE(p.license, 'B') AS category
           FROM users u LEFT JOIN student_profiles p ON p.user_id = u.id
          WHERE u.role = 'eleve' AND u.active = 1
          ORDER BY u.first_name, u.last_name`,
      )
      .all() as (NameRow & { category: LicenseCategory })[]
  ).map((r) => ({ id: r.id, name: fullName(r.first_name, r.last_name), category: r.category }));
}

export function listVehicleOptions(): CategorizedRef[] {
  return (
    db()
      .prepare("SELECT id, name, plate, category FROM vehicles WHERE active = 1 ORDER BY category, serie, name")
      .all() as { id: number; name: string; plate: string; category: LicenseCategory }[]
  ).map((v) => ({ id: v.id, name: `${v.name} · ${v.plate}`, category: v.category }));
}

export function userHasRole(userId: number, role: "eleve" | "instructeur") {
  return Boolean(db().prepare("SELECT 1 FROM users WHERE id = ? AND role = ? AND active = 1").get(userId, role));
}

/** Category of an active vehicle, or null if it doesn't exist. */
export function getVehicleCategory(vehicleId: number): LicenseCategory | null {
  const row = db().prepare("SELECT category FROM vehicles WHERE id = ? AND active = 1").get(vehicleId) as
    | { category: LicenseCategory }
    | undefined;
  return row?.category ?? null;
}

export function getStudentCategory(studentId: number): LicenseCategory {
  const row = db().prepare("SELECT license FROM student_profiles WHERE user_id = ?").get(studentId) as
    | { license: LicenseCategory }
    | undefined;
  return row?.license ?? "B";
}

/**
 * First active vehicle of the category with no active appointment overlapping [startsAt, endsAt).
 * One whose Visite Technique or Assurance will have expired on the day is only picked when no other is free.
 */
export function findFreeVehicle(input: {
  category: LicenseCategory;
  /** Local date key of the session. */
  date: string;
  startsAt: string;
  endsAt: string;
  excludeId?: number;
}): number | null {
  const row = db()
    .prepare(
      `SELECT v.id FROM vehicles v
        WHERE v.active = 1 AND v.category = :category
          AND NOT EXISTS (
                SELECT 1 FROM appointments a
                 WHERE a.vehicle_id = v.id AND a.id != :excludeId
                   AND a.status IN ('planifie', 'effectue')
                   AND a.starts_at < :endsAt AND a.ends_at > :startsAt)
        ORDER BY COALESCE(v.prochaine_visite < :date, 0) OR COALESCE(v.assurance_date_expiration < :date, 0),
                 v.serie, v.id
        LIMIT 1`,
    )
    .get({
      category: input.category,
      date: input.date,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      excludeId: input.excludeId ?? -1,
    }) as
    | { id: number }
    | undefined;
  return row?.id ?? null;
}

/** Official exam appointments (any status), oldest first. */
export function listExamAttempts(filters: { studentId?: number } = {}): ExamAttempt[] {
  const rows = db()
    .prepare(
      `SELECT id, student_id, kind, starts_at, status, exam_result FROM appointments
        WHERE kind IN ('examen_code', 'examen_parc', 'examen_conduite')
          AND (:studentId IS NULL OR student_id = :studentId)
        ORDER BY starts_at`,
    )
    .all({ studentId: filters.studentId ?? null }) as {
    id: number;
    student_id: number;
    kind: AppointmentKind;
    starts_at: string;
    status: AppointmentStatus;
    exam_result: ExamResult | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    studentId: r.student_id,
    phase: phaseOf(r.kind),
    startsAt: r.starts_at,
    status: r.status,
    result: r.exam_result,
  }));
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
