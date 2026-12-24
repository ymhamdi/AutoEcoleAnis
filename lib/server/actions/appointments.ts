"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  DURATION_OPTIONS,
  EXAM_RESULT_LABELS,
  isExamKind,
  isKind,
  KIND_LABELS,
  KINDS_WITH_INSTRUCTOR,
  KINDS_WITH_VEHICLE,
  PHASE_LABELS,
  phaseOf,
  type AppointmentKind,
} from "@/lib/appointments";
import { CATEGORY_LABELS } from "@/lib/categories";
import { formatShortDate, formatTimeRange, isDateKey, isTimeKey, toDateKey, zonedTimeToUtc } from "@/lib/dates";
import { examPhaseState } from "@/lib/exams";
import type { AppointmentDTO } from "@/lib/types";
import { db, nowIso, transaction } from "../db";
import {
  findConflicts,
  findFreeVehicle,
  getAppointment,
  getStudentCategory,
  getVehicleCategory,
  listExamAttempts,
  userHasRole,
} from "../queries/appointments";
import { teachesCategory } from "../queries/team";
import { expiredDocumentsOn, getVehicle } from "../queries/vehicles";
import { requireRole } from "../session";

export type AppointmentField =
  | "studentId"
  | "kind"
  | "instructorId"
  | "vehicleId"
  | "date"
  | "time"
  | "duration"
  | "location"
  | "notes";

export type AppointmentFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<AppointmentField, string>>;
      conflicts?: string[];
      /** Nothing was saved: the vehicle's documents will have expired. Resubmit with confirmExpired = key to go ahead. */
      warning?: { key: string; title: string; details: string[] };
    }
  | undefined;

const parseId = (value: FormDataEntryValue | null) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const text = (value: FormDataEntryValue | null) => String(value ?? "").trim();

/** "Moniteur et véhicule déjà pris : leçon de conduite du 17/12/2026, 09:00 – 11:00, Léa Bernard avec Jean Perrin (Kia Rio)." */
function describeConflict(c: AppointmentDTO, taken: { student: boolean; instructor: boolean; vehicle: boolean }) {
  const who = [taken.student && "étudiant", taken.instructor && "moniteur", taken.vehicle && "véhicule"].filter(Boolean).join(", ");
  const reasons = who.replace(/, ([^,]+)$/, " et $1").replace(/^./, (first) => first.toUpperCase());
  const session = `${KIND_LABELS[c.kind].toLowerCase()} du ${formatShortDate(c.startsAt)}, ${formatTimeRange(c.startsAt, c.endsAt)}`;
  // A Code class is named once, not once per candidate attending it.
  const student = c.kind === "code" && !taken.student ? null : c.student.name;
  const people = [student, c.instructor && `avec ${c.instructor.name}`, c.vehicle && `(${c.vehicle.name})`].filter(Boolean).join(" ");
  return `${reasons} déjà pris : ${session}, ${people}.`;
}

export async function saveAppointment(_prev: AppointmentFormState, formData: FormData): Promise<AppointmentFormState> {
  const user = await requireRole("secretariat", "direction");

  const id = parseId(formData.get("id"));
  const studentId = parseId(formData.get("studentId"));
  const kind = formData.get("kind");
  let instructorId = parseId(formData.get("instructorId"));
  let vehicleId = parseId(formData.get("vehicleId"));
  const date = text(formData.get("date"));
  const time = text(formData.get("time"));
  const duration = Number(formData.get("duration"));
  const location = text(formData.get("location"));
  const notes = text(formData.get("notes"));

  const fieldErrors: Partial<Record<AppointmentField, string>> = {};
  if (!studentId || !userHasRole(studentId, "eleve")) fieldErrors.studentId = "Choisissez un élève.";
  if (!isKind(kind)) fieldErrors.kind = "Choisissez un type de rendez-vous.";

  const needsInstructor = isKind(kind) && KINDS_WITH_INSTRUCTOR.includes(kind);
  const needsVehicle = isKind(kind) && KINDS_WITH_VEHICLE.includes(kind);
  if (!needsVehicle) vehicleId = null;
  if (needsInstructor && !instructorId) fieldErrors.instructorId = "Un moniteur est requis pour ce type.";
  else if (instructorId && !userHasRole(instructorId, "instructeur")) fieldErrors.instructorId = "Moniteur introuvable.";

  // Practical sessions use a vehicle of the student's own category. No vehicle
  // chosen = pick the first free one at save time.
  const category = studentId && !fieldErrors.studentId ? getStudentCategory(studentId) : null;
  if (vehicleId) {
    const vehicleCategory = getVehicleCategory(vehicleId);
    if (!vehicleCategory) fieldErrors.vehicleId = "Véhicule introuvable.";
    else if (category && vehicleCategory !== category) {
      fieldErrors.vehicleId = `Ce véhicule ne correspond pas à la catégorie de l'élève (${CATEGORY_LABELS[category]}).`;
    }
  }

  // Lessons and exams on a vehicle go to an instructor who teaches the student's category. Code is open to all.
  if (needsVehicle && instructorId && category && !fieldErrors.instructorId && !teachesCategory(instructorId, category)) {
    fieldErrors.instructorId = `Ce moniteur n'enseigne pas la catégorie ${CATEGORY_LABELS[category]}.`;
  }

  // One official exam per phase at a time, and none once the phase is passed.
  if (isKind(kind) && isExamKind(kind) && studentId && !fieldErrors.studentId) {
    const phase = phaseOf(kind);
    const state = examPhaseState(listExamAttempts({ studentId }).filter((a) => a.phase === phase && a.id !== id));
    if (state.status === "reussi") {
      fieldErrors.kind = `L'examen ${PHASE_LABELS[phase].toLowerCase()} est déjà réussi pour cet élève.`;
    } else if ((state.status === "programme" || state.status === "a_saisir") && state.date) {
      fieldErrors.kind = `Un examen ${PHASE_LABELS[phase].toLowerCase()} est déjà programmé le ${formatShortDate(state.date)}.`;
    }
  }

  if (!isDateKey(date)) fieldErrors.date = "Date invalide.";
  if (!isTimeKey(time)) fieldErrors.time = "Heure invalide.";
  else if (time < "06:00" || time > "21:00") fieldErrors.time = "Choisissez une heure entre 06:00 et 21:00.";
  if (!(DURATION_OPTIONS as readonly number[]).includes(duration)) fieldErrors.duration = "Durée invalide.";
  if (location.length > 120) fieldErrors.location = "120 caractères maximum.";
  if (notes.length > 500) fieldErrors.notes = "500 caractères maximum.";

  if (!fieldErrors.date && !fieldErrors.time && zonedTimeToUtc(date, time).getTime() < Date.now()) {
    fieldErrors.date = "Ce créneau est déjà passé.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Vérifiez les champs indiqués.", fieldErrors };
  }
  if (!needsInstructor && !instructorId) instructorId = null;

  if (id) {
    const existing = getAppointment(id);
    if (!existing) return { error: "Ce rendez-vous n'existe plus." };
    if (existing.status !== "planifie") return { error: "Seuls les rendez-vous planifiés peuvent être modifiés." };
  }

  const startsAt = zonedTimeToUtc(date, time).toISOString();
  const endsAt = new Date(new Date(startsAt).getTime() + duration * 60_000).toISOString();

  // Check + write in one immediate transaction so concurrent bookings can't double-book.
  const conn = db();
  const outcome = transaction(conn, () => {
    if (needsVehicle && !vehicleId) {
      vehicleId = findFreeVehicle({ category: category!, date, startsAt, endsAt, excludeId: id ?? undefined });
    }
    const noVehicle = needsVehicle && !vehicleId;
    const found = findConflicts({
      kind: kind as AppointmentKind,
      startsAt,
      endsAt,
      studentId: studentId!,
      instructorId,
      vehicleId,
      vehicleCategory: noVehicle ? category! : undefined,
      excludeId: id ?? undefined,
    });
    if (noVehicle || found.length > 0) {
      const conflicts = found.map((c) =>
        describeConflict(c, {
          student: c.student.id === studentId,
          instructor: instructorId !== null && c.instructor?.id === instructorId,
          vehicle: c.vehicle !== null && (noVehicle ? getVehicleCategory(c.vehicle.id) === category : c.vehicle.id === vehicleId),
        }),
      );
      return { conflicts: [...new Set(conflicts)], noVehicle };
    }

    // Expired documents don't block: the user confirms. The key ties that answer to this vehicle, day and documents.
    const vehicle = vehicleId ? getVehicle(vehicleId) : null;
    const expired = vehicle ? expiredDocumentsOn(vehicle, date) : [];
    if (vehicle && expired.length > 0) {
      const key = [vehicle.id, date, ...expired.map((d) => d.label + d.expiration)].join("|");
      if (formData.get("confirmExpired") !== key) {
        const today = toDateKey();
        return {
          warning: {
            key,
            title: `${vehicle.name} (${vehicle.plate}) ne sera pas en règle le ${formatShortDate(startsAt)}.`,
            details: expired.map(
              (d) => `${d.label} : ${d.expiration < today ? "a expiré" : "expire"} le ${formatShortDate(d.expiration)}.`,
            ),
          },
        };
      }
    }

    const values = {
      studentId: studentId!,
      instructorId,
      vehicleId,
      kind: kind as string,
      startsAt,
      endsAt,
      location: location || null,
      notes: notes || null,
      now: nowIso(),
    };
    if (id) {
      conn
        .prepare(
          `UPDATE appointments
              SET student_id = :studentId, instructor_id = :instructorId, vehicle_id = :vehicleId, kind = :kind,
                  starts_at = :startsAt, ends_at = :endsAt, location = :location, notes = :notes, updated_at = :now
            WHERE id = :id AND status = 'planifie'`,
        )
        .run({ ...values, id });
    } else {
      conn
        .prepare(
          `INSERT INTO appointments
             (student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, location, notes, created_by, created_at, updated_at)
           VALUES (:studentId, :instructorId, :vehicleId, :kind, :startsAt, :endsAt, :location, :notes, :userId, :now, :now)`,
        )
        .run({ ...values, userId: user.id });
    }
    return { saved: true as const };
  });

  if ("warning" in outcome) return { warning: outcome.warning };
  if ("conflicts" in outcome) {
    return {
      error: "Ce créneau n'est pas disponible.",
      conflicts: outcome.conflicts,
      fieldErrors: outcome.noVehicle
        ? { vehicleId: `Aucun véhicule ${CATEGORY_LABELS[category!]} n'est libre sur ce créneau.` }
        : undefined,
    };
  }

  revalidatePath("/", "layout");
  redirect(`/agenda?date=${date}&ok=${id ? "modifie" : "cree"}`);
}

export async function cancelAppointment(formData: FormData) {
  await requireRole("secretariat", "direction");
  const id = parseId(formData.get("id"));
  if (!id) return;

  db()
    .prepare("UPDATE appointments SET status = 'annule', updated_at = ? WHERE id = ? AND status = 'planifie'")
    .run(nowIso(), id);
  revalidatePath("/", "layout");
}

export type CompleteLessonState = { error?: string; success?: string } | undefined;

export async function completeAppointment(_prev: CompleteLessonState, formData: FormData): Promise<CompleteLessonState> {
  const user = await requireRole("instructeur", "secretariat", "direction");
  const id = parseId(formData.get("id"));
  const outcome = String(formData.get("outcome") ?? "");
  const feedback = text(formData.get("feedback"));

  if (!id) return { error: "Rendez-vous invalide." };
  if (feedback.length > 500) return { error: "Le bilan est limité à 500 caractères." };

  const existing = getAppointment(id);
  if (!existing) return { error: "Ce rendez-vous n'existe plus." };
  if (user.role === "instructeur" && existing.instructor?.id !== user.id) {
    return { error: "Ce rendez-vous ne vous est pas attribué." };
  }
  if (existing.status !== "planifie") return { error: "Ce rendez-vous a déjà été traité." };
  if (existing.startsAt > nowIso()) return { error: "Un rendez-vous ne peut être validé qu'après son début." };

  // Exams record a result (réussi / échoué); sessions only whether they took place.
  const exam = isExamKind(existing.kind);
  const allowed = exam ? ["reussi", "echoue", "absent"] : ["effectue", "absent"];
  if (!allowed.includes(outcome)) {
    return { error: exam ? "Indiquez le résultat de l'examen." : "Indiquez si la leçon a eu lieu." };
  }
  const status = outcome === "absent" ? "absent" : "effectue";
  const examResult = exam && outcome !== "absent" ? outcome : null;

  db()
    .prepare(
      `UPDATE appointments SET status = ?, exam_result = ?, instructor_feedback = ?, updated_at = ?
        WHERE id = ? AND status = 'planifie'`,
    )
    .run(status, examResult, feedback || null, nowIso(), id);

  revalidatePath("/", "layout");
  if (outcome === "absent") return { success: "Absence enregistrée." };
  if (exam) return { success: `Résultat enregistré : ${EXAM_RESULT_LABELS[outcome as "reussi" | "echoue"]}.` };
  return { success: "Leçon validée." };
}
