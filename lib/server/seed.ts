import "server-only";
import type { DatabaseSync } from "node:sqlite";
import type { AppointmentKind, AppointmentStatus, ExamResult } from "@/lib/appointments";
import { defaultLocation } from "@/lib/appointments";
import { HEAVY_CATEGORIES, type LicenseCategory } from "@/lib/categories";
import { addDays, toDateKey, zonedTimeToUtc } from "@/lib/dates";
import { codeScore, STUDENT_DOCUMENTS } from "@/lib/progress";
import type { Role } from "@/lib/roles";
import { hashPasswordSync } from "./password";

// Demo data, created on first start. Dates are relative to "today" so the
// agenda always has something to show. Every account uses DEMO_PASSWORD.
export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS: { role: Role; label: string; name: string; email: string }[] = [
  { role: "direction", label: "Gérant", name: "Anis", email: "gerant@anis.local" },
  { role: "secretariat", label: "Secrétariat", name: "Sarra Mansouri", email: "secretariat@anis.local" },
  { role: "instructeur", label: "Moniteur", name: "Jean Perrin", email: "jean.perrin@anis.local" },
  { role: "eleve", label: "Étudiant", name: "Thomas Martin", email: "thomas.martin@anis.local" },
];

type UserSeed = { key: string; role: Role; first: string; last: string; email: string; phone: string };

/** Jean teaches cars only; Karim every category, heavy vehicles and bus included. */
const INSTRUCTOR_CATEGORIES: Record<string, LicenseCategory[]> = {
  jean: ["B", "BH"],
  karim: ["B", "BH", "C", "CE", "D"],
};

const USERS: UserSeed[] = [
  { key: "anis", role: "direction", first: "Anis", last: "", email: "gerant@anis.local", phone: "24 27 56 54" },
  { key: "sarra", role: "secretariat", first: "Sarra", last: "Mansouri", email: "secretariat@anis.local", phone: "22 410 873" },
  { key: "jean", role: "instructeur", first: "Jean", last: "Perrin", email: "jean.perrin@anis.local", phone: "98 102 554" },
  { key: "karim", role: "instructeur", first: "Karim", last: "Belhadj", email: "karim.belhadj@anis.local", phone: "55 318 920" },
  { key: "thomas", role: "eleve", first: "Thomas", last: "Martin", email: "thomas.martin@anis.local", phone: "50 221 447" },
  { key: "yasmine", role: "eleve", first: "Yasmine", last: "Trabelsi", email: "yasmine.trabelsi@anis.local", phone: "29 774 105" },
  { key: "mehdi", role: "eleve", first: "Mehdi", last: "Gharbi", email: "mehdi.gharbi@anis.local", phone: "52 908 316" },
  { key: "ines", role: "eleve", first: "Inès", last: "Haddad", email: "ines.haddad@anis.local", phone: "23 561 288" },
  { key: "lea", role: "eleve", first: "Léa", last: "Bernard", email: "lea.bernard@anis.local", phone: "97 340 612" },
  { key: "youssef", role: "eleve", first: "Youssef", last: "Jebali", email: "youssef.jebali@anis.local", phone: "21 655 093" },
  { key: "sami", role: "eleve", first: "Sami", last: "Ferchichi", email: "sami.ferchichi@anis.local", phone: "26 118 430" },
  { key: "hatem", role: "eleve", first: "Hatem", last: "Jlassi", email: "hatem.jlassi@anis.local", phone: "58 667 201" },
];

type ProfileSeed = {
  category: LicenseCategory;
  cin: string;
  hoursRequired: number;
  documents: number;
  registeredDaysAgo: number;
};

const PROFILES: Record<string, ProfileSeed> = {
  thomas: { category: "B", cin: "09845123", hoursRequired: 20, documents: 3, registeredDaysAgo: 60 },
  yasmine: { category: "B", cin: "11203478", hoursRequired: 20, documents: 4, registeredDaysAgo: 90 },
  mehdi: { category: "B", cin: "07731562", hoursRequired: 20, documents: 2, registeredDaysAgo: 20 },
  ines: { category: "B", cin: "10458236", hoursRequired: 20, documents: 4, registeredDaysAgo: 120 },
  lea: { category: "B", cin: "12067391", hoursRequired: 25, documents: 4, registeredDaysAgo: 45 },
  youssef: { category: "B", cin: "13589024", hoursRequired: 20, documents: 1, registeredDaysAgo: 7 },
  sami: { category: "BH", cin: "08876145", hoursRequired: 20, documents: 4, registeredDaysAgo: 40 },
  hatem: { category: "C", cin: "06612907", hoursRequired: 30, documents: 4, registeredDaysAgo: 45 },
};

const CODE_TESTS: Record<string, [number, number][]> = {
  // [days ago, correct answers out of 30]
  thomas: [[30, 23], [21, 24], [12, 25], [4, 26]],
  yasmine: [[75, 25], [68, 27], [62, 28]],
  mehdi: [[12, 17], [3, 18]],
  ines: [[95, 26], [85, 28], [78, 29]],
  lea: [[44, 21], [42, 22], [41, 24]],
  youssef: [[2, 15]],
  sami: [[32, 25], [27, 27]],
  hatem: [[26, 23], [22, 26]],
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
  ["sami", "Forfait permis B (véhicule adapté)", -1500, 40],
  ["sami", "Versement espèces", 800, 40],
  ["hatem", "Forfait permis C", -2400, 45],
  ["hatem", "Versement espèces", 1200, 45],
  ["hatem", "Versement espèces", 600, 10],
];

// The fleet: 4 passenger cars (one adapted) + 3 heavy vehicles, by registration series.
const VEHICLES = {
  clio: { name: "Renault Clio 5", plate: "261 TU 4821", category: "B", transmission: "manuelle" },
  "208": { name: "Peugeot 208", plate: "249 TU 1307", category: "B", transmission: "automatique" },
  adapte: { name: "Dacia Sandero adaptée", plate: "247 TU 6650", category: "BH", transmission: "automatique" },
  rio: { name: "Kia Rio", plate: "252 TU 3914", category: "B", transmission: "manuelle" },
  camion: { name: "Isuzu NPR (porteur)", plate: "238 TU 8172", category: "C", transmission: "manuelle" },
  semi: { name: "Mercedes Actros + semi-remorque", plate: "224 TU 5096", category: "CE", transmission: "manuelle" },
  bus: { name: "Isuzu Novociti (bus)", plate: "231 TU 7741", category: "D", transmission: "manuelle" },
} as const satisfies Record<string, { name: string; plate: string; category: LicenseCategory; transmission: string }>;

type ApptSeed = {
  student: string;
  instructor?: string;
  vehicle?: keyof typeof VEHICLES;
  kind?: AppointmentKind;
  day: number; // offset from today
  at: string; // "HH:MM" local
  minutes: number;
  status?: AppointmentStatus;
  result?: ExamResult;
  feedback?: string;
};

const APPOINTMENTS: ApptSeed[] = [
  // --- Exams already taken ------------------------------------------------------
  { student: "ines", kind: "examen_code", day: -75, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "yasmine", kind: "examen_code", day: -60, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "lea", kind: "examen_code", day: -40, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "sami", kind: "examen_code", day: -25, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "hatem", kind: "examen_code", day: -20, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "mehdi", kind: "examen_code", day: -10, at: "09:00", minutes: 60, status: "effectue", result: "echoue" },
  { student: "ines", instructor: "jean", vehicle: "clio", kind: "examen_parc", day: -30, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "yasmine", instructor: "jean", vehicle: "rio", kind: "examen_parc", day: -13, at: "09:00", minutes: 60, status: "effectue", result: "reussi" },
  { student: "lea", instructor: "karim", vehicle: "208", kind: "examen_parc", day: -5, at: "14:00", minutes: 60, status: "effectue", result: "echoue", feedback: "Créneau manqué : deux touches de plot." },

  // --- Past Parc sessions ---------------------------------------------------------
  { student: "ines", instructor: "jean", vehicle: "clio", kind: "parc", day: -40, at: "10:00", minutes: 90, status: "effectue", feedback: "Marche arrière en L maîtrisée." },
  { student: "ines", instructor: "jean", vehicle: "clio", kind: "parc", day: -35, at: "10:00", minutes: 90, status: "effectue", feedback: "Prête pour l'examen du parc." },
  { student: "yasmine", instructor: "jean", vehicle: "rio", kind: "parc", day: -28, at: "09:00", minutes: 90, status: "effectue", feedback: "Créneau à reprendre côté droit." },
  { student: "yasmine", instructor: "jean", vehicle: "rio", kind: "parc", day: -20, at: "09:00", minutes: 90, status: "effectue", feedback: "Toutes les manœuvres sans faute." },
  { student: "lea", instructor: "karim", vehicle: "208", kind: "parc", day: -11, at: "10:00", minutes: 90, status: "effectue", feedback: "Créneau et marche arrière à revoir." },
  { student: "lea", instructor: "karim", vehicle: "208", kind: "parc", day: -9, at: "10:00", minutes: 90, status: "effectue" },
  { student: "sami", instructor: "karim", vehicle: "adapte", kind: "parc", day: -9, at: "14:00", minutes: 120, status: "effectue", feedback: "Bonne prise en main des commandes au volant." },
  { student: "hatem", instructor: "karim", vehicle: "camion", kind: "parc", day: -6, at: "13:00", minutes: 120, status: "effectue", feedback: "Gabarit bien évalué, attention aux rétroviseurs." },
  { student: "sami", instructor: "jean", vehicle: "adapte", kind: "parc", day: -2, at: "10:00", minutes: 120, status: "effectue", feedback: "Rangement en bataille réussi." },

  // --- Past driving lessons and code sessions ---------------------------------------
  { student: "thomas", instructor: "jean", vehicle: "clio", day: -14, at: "09:00", minutes: 120, status: "effectue", feedback: "Bonne prise en main du véhicule. Revoir les démarrages en côte." },
  { student: "lea", instructor: "karim", vehicle: "208", day: -12, at: "10:00", minutes: 120, status: "effectue", feedback: "Bonne maîtrise de la boîte automatique." },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: -10, at: "18:00", minutes: 120, status: "effectue", feedback: "Progrès nets sur les ronds-points. Attention aux angles morts." },
  { student: "lea", instructor: "karim", vehicle: "208", day: -8, at: "15:00", minutes: 120, status: "effectue", feedback: "Travailler l'insertion sur voie rapide." },
  { student: "thomas", kind: "code", day: -7, at: "17:00", minutes: 60, status: "effectue" },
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
  { student: "sami", instructor: "jean", vehicle: "adapte", kind: "parc", day: 1, at: "11:30", minutes: 90 },
  { student: "mehdi", instructor: "jean", vehicle: "clio", day: 1, at: "14:00", minutes: 120 },
  { student: "mehdi", kind: "code", day: 1, at: "17:00", minutes: 60 },
  { student: "youssef", kind: "code", day: 1, at: "17:00", minutes: 60 },
  { student: "youssef", instructor: "karim", vehicle: "208", day: 2, at: "09:00", minutes: 120 },
  { student: "hatem", instructor: "karim", vehicle: "camion", kind: "parc", day: 2, at: "14:00", minutes: 120 },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: 2, at: "18:00", minutes: 120 },
  { student: "ines", instructor: "jean", vehicle: "clio", kind: "examen_conduite", day: 3, at: "09:00", minutes: 120 },
  { student: "mehdi", instructor: "karim", vehicle: "208", day: 3, at: "14:00", minutes: 120 },
  { student: "lea", instructor: "karim", vehicle: "208", kind: "parc", day: 3, at: "16:30", minutes: 90 },
  { student: "sami", instructor: "karim", vehicle: "adapte", kind: "parc", day: 4, at: "10:00", minutes: 120 },
  { student: "youssef", instructor: "jean", vehicle: "clio", day: 4, at: "16:00", minutes: 90 },
  { student: "thomas", instructor: "jean", vehicle: "clio", day: 5, at: "18:00", minutes: 120 },
  { student: "lea", instructor: "karim", vehicle: "208", day: 6, at: "10:00", minutes: 120 },
  { student: "hatem", instructor: "karim", vehicle: "camion", kind: "examen_parc", day: 6, at: "14:00", minutes: 60 },
  { student: "thomas", kind: "examen_code", day: 9, at: "09:00", minutes: 60 },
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
  const insertCategory = conn.prepare("INSERT INTO instructor_categories (instructor_id, category) VALUES (?, ?)");
  for (const [key, categories] of Object.entries(INSTRUCTOR_CATEGORIES)) {
    for (const category of categories) insertCategory.run(ids[key]!, category);
  }

  const insertProfile = conn.prepare(
    `INSERT INTO student_profiles (user_id, license, cin, hours_required, documents_validated, registered_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertDocument = conn.prepare(
    "INSERT INTO student_documents (student_id, document, received_on, recorded_by, created_at) VALUES (?, ?, ?, ?, ?)",
  );
  for (const [key, p] of Object.entries(PROFILES)) {
    const registeredAt = daysAgoIso(p.registeredDaysAgo);
    insertProfile.run(ids[key]!, p.category, p.cin, p.hoursRequired, p.documents, registeredAt);
    for (const document of STUDENT_DOCUMENTS.slice(0, p.documents)) {
      insertDocument.run(ids[key]!, document, addDays(today, -p.registeredDaysAgo), ids.sarra!, registeredAt);
    }
  }

  const insertVehicle = conn.prepare(
    "INSERT INTO vehicles (name, plate, serie, category, transmission, carburant) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const vehicles = {} as Record<keyof typeof VEHICLES, number>;
  for (const [key, v] of Object.entries(VEHICLES) as [keyof typeof VEHICLES, (typeof VEHICLES)[keyof typeof VEHICLES]][]) {
    const serie = v.plate.split(" ")[0]!;
    vehicles[key] = Number(insertVehicle.run(v.name, v.plate, serie, v.category, v.transmission, HEAVY_CATEGORIES.includes(v.category) ? "gasoil" : "essence").lastInsertRowid);
  }

  const insertTest = conn.prepare(
    "INSERT INTO code_tests (student_id, score, correct_answers, taken_at, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const [key, tests] of Object.entries(CODE_TESTS)) {
    for (const [daysAgo, correct] of tests) {
      const takenAt = daysAgoIso(daysAgo, "17:30");
      insertTest.run(ids[key]!, codeScore(correct), correct, takenAt, ids.sarra!, takenAt);
    }
  }

  const insertPayment = conn.prepare(
    "INSERT INTO payments (student_id, label, amount_millimes, paid_at, recorded_by) VALUES (?, ?, ?, ?, ?)",
  );
  for (const [key, label, amount, daysAgo] of PAYMENTS) {
    insertPayment.run(ids[key]!, label, Math.round(amount * 1000), daysAgoIso(daysAgo), ids.sarra!);
  }

  const insertAppointment = conn.prepare(
    `INSERT INTO appointments
       (student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, status, exam_result, location, instructor_feedback, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const a of APPOINTMENTS) {
    const kind = a.kind ?? "conduite";
    const start = zonedTimeToUtc(addDays(today, a.day), a.at);
    const end = new Date(start.getTime() + a.minutes * 60_000);
    insertAppointment.run(
      ids[a.student]!,
      a.instructor ? ids[a.instructor]! : null,
      a.vehicle ? vehicles[a.vehicle] : null,
      kind,
      start.toISOString(),
      end.toISOString(),
      a.status ?? "planifie",
      a.result ?? null,
      defaultLocation(kind),
      a.feedback ?? null,
      ids.sarra!,
    );
  }
}
