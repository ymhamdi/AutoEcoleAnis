// Plain data shapes passed from the server layer to components (DTOs).
import type { AppointmentKind, AppointmentStatus, ExamResult } from "./appointments";
import type { LicenseCategory } from "./categories";
import type { Role } from "./roles";

export type SessionUser = {
  id: number;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  name: string;
};

export type Person = {
  id?: number;
  name: string;
  avatarUrl?: string;
};

export type Ref = { id: number; name: string };

/** A student or vehicle in a picker, with the licence category it belongs to. */
export type CategorizedRef = Ref & { category: LicenseCategory };

/** Current insurance policy of a vehicle. Dates are local date keys. */
export type Assurance = {
  compagnie: string;
  numeroPolice: string;
  dateDebut: string;
  dateExpiration: string;
  montantAnnuel: number; // DT
};

export type VehicleDTO = {
  id: number;
  name: string;
  plate: string;
  serie: string | null;
  category: LicenseCategory;
  derniereVisite: string | null;
  prochaineVisite: string | null;
  /** null = not recorded ("Non renseignée"). */
  assurance: Assurance | null;
};

export type AppointmentDTO = {
  id: number;
  kind: AppointmentKind;
  status: AppointmentStatus;
  /** Official exams only, once the result is recorded. */
  examResult: ExamResult | null;
  startsAt: string; // UTC ISO
  endsAt: string; // UTC ISO
  student: Ref;
  instructor: Ref | null;
  vehicle: Ref | null;
  location: string | null;
  notes: string | null;
  feedback: string | null;
};

// --- Student dashboard ------------------------------------------------------

export type Lesson = {
  start: string;
  end: string;
  instructor: Person | null;
  vehicle: string | null;
  location: string | null;
};

export type FormationBreakdownItem = {
  label: string;
  value: number; // 0–100
  tone: "brand" | "muted";
};

export type DossierTileId = "documents" | "heures" | "evaluations";

export type DossierTile = {
  id: DossierTileId;
  label: string;
  detail?: string;
  href?: string;
};

export type Transaction = {
  id: string;
  label: string;
  date: string; // ISO
  amount: number; // DT; negative = charge, positive = payment
};
