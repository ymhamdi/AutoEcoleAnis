import "server-only";
import type { DatabaseSync } from "node:sqlite";
import type { AppointmentKind, AppointmentStatus } from "@/lib/appointments";
import { addDays, toDateKey, zonedTimeToUtc } from "@/lib/dates";
import type { Role } from "@/lib/roles";
import { hashPasswordSync } from "./password";

// Demo data, created on first start. Dates are relative to "today" so the
// agenda always has something to show. Every account uses DEMO_PASSWORD.
export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS: { role: Role; label: string; name: string; email: string }[] = [
  { role: "direction", label: "Direction", name: "Anis", email: "direction@anis.local" },
  { role: "secretariat", label: "Secrétariat", name: "Sarra Mansouri", email: "secretariat@anis.local" },
  { role: "instructeur", label: "Instructeur", name: "Jean Perrin", email: "jean.perrin@anis.local" },
  { role: "eleve", label: "Élève", name: "Thomas Martin", email: "thomas.martin@anis.local" },
];

type UserSeed = { key: string; role: Role; first: string; last: string; email: string; phone: string };

const USERS: UserSeed[] = [
  { key: "anis", role: "direction", first: "Anis", last: "", email: "direction@anis.local", phone: "24 27 56 54" },
  { key: "sarra", role: "secretariat", first: "Sarra", last: "Mansouri", email: "secretariat@anis.local", phone: "22 410 873" },
  { key: "jean", role: "instructeur", first: "Jean", last: "Perrin", email: "jean.perrin@anis.local", phone: "98 102 554" },
  { key: "karim", role: "instructeur", first: "Karim", last: "Belhadj", email: "karim.belhadj@anis.local", phone: "55 318 920" },
  { key: "thomas", role: "eleve", first: "Thomas", last: "Martin", email: "thomas.martin@anis.local", phone: "50 221 447" },
  { key: "yasmine", role: "eleve", first: "Yasmine", last: "Trabelsi", email: "yasmine.trabelsi@anis.local", phone: "29 774 105" },
  { key: "mehdi", role: "eleve", first: "Mehdi", last: "Gharbi", email: "mehdi.gharbi@anis.local", phone: "52 908 316" },
  { key: "ines", role: "eleve", first: "Inès", last: "Haddad", email: "ines.haddad@anis.local", phone: "23 561 288" },
  { key: "lea", role: "eleve", first: "Léa", last: "Bernard", email: "lea.bernard@anis.local", phone: "97 340 612" },
  { key: "youssef", role: "eleve", first: "Youssef", last: "Jebali", email: "youssef.jebali@anis.local", phone: "21 655 093" },
];

// key → [code_progress, hours_required, documents_validated, registered (days ago)]
const PROFILES: Record<string, [number, number, number, number]> = {
  thomas: [65, 20, 3, 60],
  yasmine: [90, 20, 4, 90],
  mehdi: [40, 20, 2, 20],
  ines: [100, 20, 4, 120],
  lea: [60, 25, 4, 45],
  youssef: [20, 20, 1, 7],
};

const CODE_TESTS: Record<string, [number, number][]> = {
  // [days ago, score]
  thomas: [[30, 76], [21, 79], [12, 85], [4, 88]],
  yasmine: [[40, 82], [25, 90], [9, 93]],
  mehdi: [[12, 55], [3, 61]],
  ines: [[70, 88], [50, 95], [35, 97]],
  lea: [[30, 70], [18, 74], [6, 80]],
  youssef: [[2, 48]],
};

// [student, label, amount DT, days ago]
const PAYMENTS: [string, string, number, number][] = [
  ["thomas", "Forfait permis B", -1500, 60],
  ["thomas", "Versement espèces", 1470, 30],
  ["yasmine", "Forfait permis B", -1500, 90],
  ["yasmine", "Virement bancaire", 1500, 85],
  ["mehdi", "Forfait permis B", -1500, 20],
  ["mehdi", "Versement espèces", 500, 20],
  ["ines", "Forfait permis B", -1500, 120],
  ["ines", "Chèque", 1500, 118],
  ["lea", "Forfait permis B (boîte auto)", -1700, 45],
  ["lea", "Virement bancaire", 1200, 40],
  ["lea", "Versement espèces", 300, 3],
  ["youssef", "Forfait permis B", -1500, 7],
  ["youssef", "Versement espèces", 300, 7],
];

type ApptSeed = {
  student: string;
  instructor?: string;
  vehicle?: "clio" | "208";
  kind?: AppointmentKind;
  day: number; // offset from today
  at: string; // "HH:MM" local
  minutes: number;
  status?: AppointmentStatus;
  location?: string;
  feedback?: string;
};

const AGENCY = "Agence centre-ville";
const EXAM_CENTER = "Centre d'examen";
const CODE_ROOM = "Salle de code";

const APPOINTMENTS: ApptSeed[] = [
  // --- Past -----------------------------------------------------------------
  { student: "thomas", instructor: "jean", vehicle: "clio", day: -14, at: "09:00", minutes: 120, status: "effectue", feedback: "Bonne prise en main du véhicule. Revoir les démarrages en côte." },
  { student: "lea", instructor: "karim", vehicle: "208", day: -12, at: "10:00", minutes: 120, status: "effectue", feedback: "Bonne maîtrise de la boîte automatique." },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: -10, at: "18:00", minutes: 120, status: "effectue", feedback: "Progrès nets sur les ronds-points. Attention aux angles morts." },
  { student: "lea", instructor: "karim", vehicle: "208", day: -8, at: "15:00", minutes: 120, status: "effectue", feedback: "Travailler l'insertion sur voie rapide." },
  { student: "thomas", kind: "code", day: -7, at: "17:00", minutes: 60, status: "effectue", location: CODE_ROOM },
  { student: "yasmine", instructor: "jean", vehicle: "clio", day: -6, at: "09:00", minutes: 120, status: "effectue", feedback: "Très bonne anticipation. Prête pour un examen blanc." },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: -6, at: "18:00", minutes: 120, status: "effectue", feedback: "Créneau maîtrisé. Prochaine étape : circulation dense en ville." },
  { student: "ines", instructor: "karim", vehicle: "208", day: -5, at: "09:00", minutes: 120, status: "effectue", feedback: "Conduite fluide et sûre." },
  { student: "youssef", instructor: "karim", vehicle: "208", day: -4, at: "16:00", minutes: 90, status: "effectue", feedback: "Première leçon : installation, commandes, démarrage." },
  { student: "mehdi", instructor: "jean", vehicle: "clio", day: -3, at: "10:00", minutes: 60, status: "absent" },
  { student: "lea", instructor: "karim", vehicle: "208", day: -2, at: "09:00", minutes: 120, status: "annule" },
  { student: "ines", instructor: "jean", vehicle: "clio", day: -2, at: "14:00", minutes: 120, status: "effectue", feedback: "Examen blanc réussi." },
  { student: "yasmine", instructor: "jean", vehicle: "clio", day: -1, at: "09:00", minutes: 120, status: "effectue", feedback: "Parcours d'examen réalisé sans faute majeure." },

  // --- Today ----------------------------------------------------------------
  { student: "mehdi", instructor: "jean", vehicle: "clio", day: 0, at: "08:00", minutes: 120 },
  { student: "ines", instructor: "karim", vehicle: "208", day: 0, at: "09:00", minutes: 120 },
  { student: "lea", instructor: "karim", vehicle: "208", day: 0, at: "11:30", minutes: 90 },
  { student: "youssef", instructor: "jean", vehicle: "clio", day: 0, at: "14:00", minutes: 120 },
  { student: "yasmine", instructor: "karim", vehicle: "208", day: 0, at: "16:00", minutes: 120 },

  // --- Upcoming -------------------------------------------------------------
  { student: "yasmine", instructor: "jean", vehicle: "clio", day: 1, at: "09:00", minutes: 120 },
  { student: "lea", instructor: "karim", vehicle: "208", day: 1, at: "10:00", minutes: 120 },
  { student: "mehdi", instructor: "jean", vehicle: "clio", day: 1, at: "14:00", minutes: 120 },
  { student: "mehdi", kind: "code", day: 1, at: "17:00", minutes: 60, location: CODE_ROOM },
  { student: "youssef", kind: "code", day: 1, at: "17:00", minutes: 60, location: CODE_ROOM },
  { student: "youssef", instructor: "karim", vehicle: "208", day: 2, at: "09:00", minutes: 120 },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: 2, at: "18:00", minutes: 120 },
  { student: "ines", instructor: "jean", vehicle: "clio", kind: "examen_conduite", day: 3, at: "09:00", minutes: 120, location: EXAM_CENTER },
  { student: "mehdi", instructor: "karim", vehicle: "208", day: 3, at: "14:00", minutes: 120 },
  { student: "youssef", instructor: "jean", vehicle: "clio", day: 4, at: "16:00", minutes: 90 },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: 5, at: "18:00", minutes: 120 },
  { student: "lea", instructor: "karim", vehicle: "208", day: 6, at: "10:00", minutes: 120 },
  { student: "thomas", kind: "examen_code", day: 9, at: "09:00", minutes: 60, location: EXAM_CENTER },
];

export function seedDatabase(conn: DatabaseSync) {
  const now = new Date();
  const today = toDateKey(now);
  const daysAgoIso = (days: number, at = "10:00") => zonedTimeToUtc(addDays(today, -days), at).toISOString();

  const passwordHash = hashPasswordSync(DEMO_PASSWORD);
  const ids: Record<string, number> = {};

  const insertUser = conn.prepare(
    "INSERT INTO users (email, password_hash, role, first_name, last_name, phone) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const u of USERS) {
    ids[u.key] = Number(insertUser.run(u.email, passwordHash, u.role, u.first, u.last, u.phone).lastInsertRowid);
  }

  const insertProfile = conn.prepare(
    `INSERT INTO student_profiles (user_id, code_progress, hours_required, documents_validated, registered_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  for (const [key, [code, hours, docs, registeredDaysAgo]] of Object.entries(PROFILES)) {
    insertProfile.run(ids[key]!, code, hours, docs, daysAgoIso(registeredDaysAgo));
  }

  const insertVehicle = conn.prepare("INSERT INTO vehicles (name, plate, transmission) VALUES (?, ?, ?)");
  const vehicles = {
    clio: Number(insertVehicle.run("Renault Clio", "184 TU 2231", "manuelle").lastInsertRowid),
    "208": Number(insertVehicle.run("Peugeot 208", "201 TU 5480", "automatique").lastInsertRowid),
  };

  const insertTest = conn.prepare("INSERT INTO code_tests (student_id, score, taken_at) VALUES (?, ?, ?)");
  for (const [key, tests] of Object.entries(CODE_TESTS)) {
    for (const [daysAgo, score] of tests) insertTest.run(ids[key]!, score, daysAgoIso(daysAgo, "17:30"));
  }

  const insertPayment = conn.prepare(
    "INSERT INTO payments (student_id, label, amount_millimes, paid_at, recorded_by) VALUES (?, ?, ?, ?, ?)",
  );
  for (const [key, label, amount, daysAgo] of PAYMENTS) {
    insertPayment.run(ids[key]!, label, Math.round(amount * 1000), daysAgoIso(daysAgo), ids.sarra!);
  }

  const insertAppointment = conn.prepare(
    `INSERT INTO appointments
       (student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, status, location, instructor_feedback, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const a of APPOINTMENTS) {
    const start = zonedTimeToUtc(addDays(today, a.day), a.at);
    const end = new Date(start.getTime() + a.minutes * 60_000);
    insertAppointment.run(
      ids[a.student]!,
      a.instructor ? ids[a.instructor]! : null,
      a.vehicle ? vehicles[a.vehicle] : null,
      a.kind ?? "conduite",
      start.toISOString(),
      end.toISOString(),
      a.status ?? "planifie",
      a.location ?? AGENCY,
      a.feedback ?? null,
      ids.sarra!,
    );
  }
}
