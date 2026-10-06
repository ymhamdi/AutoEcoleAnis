export const APPOINTMENT_KINDS = ["conduite", "code", "examen_code", "examen_conduite"] as const;
export type AppointmentKind = (typeof APPOINTMENT_KINDS)[number];

export const APPOINTMENT_STATUSES = ["planifie", "effectue", "absent", "annule"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const KIND_LABELS: Record<AppointmentKind, string> = {
  conduite: "Leçon de conduite",
  code: "Séance de code",
  examen_code: "Examen du code",
  examen_conduite: "Examen de conduite",
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  planifie: "Planifié",
  effectue: "Effectué",
  absent: "Absent",
  annule: "Annulé",
};

/** Kinds that require an instructor (and usually a vehicle). */
export const KINDS_WITH_INSTRUCTOR: readonly AppointmentKind[] = ["conduite", "examen_conduite"];

export const DURATION_OPTIONS = [30, 60, 90, 120, 150, 180] as const;

export const SCHOOL = {
  name: "Auto École Anis",
  phone: "24 27 56 54",
  phoneHref: "tel:+21624275654",
} as const;

export function isKind(value: unknown): value is AppointmentKind {
  return typeof value === "string" && (APPOINTMENT_KINDS as readonly string[]).includes(value);
}
