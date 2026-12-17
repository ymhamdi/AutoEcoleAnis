import { formatShortDate, formatTimeRange } from "./dates";

// Training follows three phases — Code (theory), Parc (closed-course manoeuvres)
// and Conduite (on-road) — each with its own sessions and its own official exam.
export const PHASES = ["code", "parc", "conduite"] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABELS: Record<Phase, string> = {
  code: "Code",
  parc: "Parc",
  conduite: "Conduite",
};

export const APPOINTMENT_KINDS = ["code", "parc", "conduite", "examen_code", "examen_parc", "examen_conduite"] as const;
export type AppointmentKind = (typeof APPOINTMENT_KINDS)[number];

export const APPOINTMENT_STATUSES = ["planifie", "effectue", "absent", "annule"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Outcome of an official exam, recorded with status "effectue". */
export const EXAM_RESULTS = ["reussi", "echoue"] as const;
export type ExamResult = (typeof EXAM_RESULTS)[number];

export const KIND_LABELS: Record<AppointmentKind, string> = {
  code: "Séance de code",
  parc: "Séance de parc",
  conduite: "Leçon de conduite",
  examen_code: "Examen du code",
  examen_parc: "Examen du parc",
  examen_conduite: "Examen de conduite",
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  planifie: "Planifié",
  effectue: "Effectué",
  absent: "Absent",
  annule: "Annulé",
};

export const EXAM_RESULT_LABELS: Record<ExamResult, string> = {
  reussi: "Réussi",
  echoue: "Échoué",
};

const KIND_PHASE: Record<AppointmentKind, Phase> = {
  code: "code",
  parc: "parc",
  conduite: "conduite",
  examen_code: "code",
  examen_parc: "parc",
  examen_conduite: "conduite",
};

export const EXAM_KIND_BY_PHASE: Record<Phase, AppointmentKind> = {
  code: "examen_code",
  parc: "examen_parc",
  conduite: "examen_conduite",
};

export const phaseOf = (kind: AppointmentKind): Phase => KIND_PHASE[kind];
export const isExamKind = (kind: AppointmentKind) => kind.startsWith("examen_");

/** Kinds that need a vehicle (practical training and exams). */
export const KINDS_WITH_VEHICLE: readonly AppointmentKind[] = ["parc", "conduite", "examen_parc", "examen_conduite"];
/** Kinds that need an instructor: every paid session, and the practical exams. */
export const KINDS_WITH_INSTRUCTOR: readonly AppointmentKind[] = ["code", ...KINDS_WITH_VEHICLE];

export const DURATION_OPTIONS = [30, 60, 90, 120, 150, 180] as const;

export const LOCATIONS = {
  agence: "Agence centre-ville",
  salle: "Salle de code",
  parc: "Parc de manœuvres",
  examen: "Centre d'examen",
} as const;

/** Where a kind of appointment usually takes place. */
export function defaultLocation(kind: AppointmentKind): string {
  if (isExamKind(kind)) return LOCATIONS.examen;
  if (kind === "code") return LOCATIONS.salle;
  if (kind === "parc") return LOCATIONS.parc;
  return LOCATIONS.agence;
}

export const SCHOOL = {
  name: "Auto École Anis",
  phone: "24 27 56 54",
  phoneHref: "tel:+21624275654",
} as const;

/** "17/12/2026, 09:00 – 11:00 · Leçon de conduite · Thomas Martin" */
export function describeSession(a: { kind: AppointmentKind; startsAt: string; endsAt: string; student: { name: string } }) {
  return `${formatShortDate(a.startsAt)}, ${formatTimeRange(a.startsAt, a.endsAt)} · ${KIND_LABELS[a.kind]} · ${a.student.name}`;
}

export function isKind(value: unknown): value is AppointmentKind {
  return typeof value === "string" && (APPOINTMENT_KINDS as readonly string[]).includes(value);
}
