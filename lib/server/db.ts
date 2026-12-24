import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDatabase } from "./seed";

export const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "anis.db");

// Base schema (version 0). Later changes go in MIGRATIONS below — never edit
// this block, or existing databases and new ones would drift apart.
const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('direction', 'secretariat', 'instructeur', 'eleve')),
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL DEFAULT '',
  phone         TEXT,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS student_profiles (
  user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  license             TEXT NOT NULL DEFAULT 'B',
  code_progress       INTEGER NOT NULL DEFAULT 0 CHECK (code_progress BETWEEN 0 AND 100),
  hours_required      INTEGER NOT NULL DEFAULT 20,
  documents_validated INTEGER NOT NULL DEFAULT 0,
  documents_required  INTEGER NOT NULL DEFAULT 4,
  registered_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicles (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  plate        TEXT NOT NULL UNIQUE,
  transmission TEXT NOT NULL CHECK (transmission IN ('manuelle', 'automatique'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id                  INTEGER PRIMARY KEY,
  student_id          INTEGER NOT NULL REFERENCES users(id),
  instructor_id       INTEGER REFERENCES users(id),
  vehicle_id          INTEGER REFERENCES vehicles(id),
  kind                TEXT NOT NULL CHECK (kind IN ('conduite', 'code', 'examen_code', 'examen_conduite')),
  starts_at           TEXT NOT NULL,
  ends_at             TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'planifie' CHECK (status IN ('planifie', 'effectue', 'absent', 'annule')),
  location            TEXT,
  notes               TEXT,
  instructor_feedback TEXT,
  created_by          INTEGER REFERENCES users(id),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_appointments_start      ON appointments(starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_instructor ON appointments(instructor_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_student    ON appointments(student_id, starts_at);

CREATE TABLE IF NOT EXISTS code_tests (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score      INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  taken_at   TEXT NOT NULL
);

-- Amounts in millimes (1 DT = 1000). Negative = charge, positive = payment received.
CREATE TABLE IF NOT EXISTS payments (
  id              INTEGER PRIMARY KEY,
  student_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label           TEXT NOT NULL,
  amount_millimes INTEGER NOT NULL,
  paid_at         TEXT NOT NULL,
  recorded_by     INTEGER REFERENCES users(id)
);

-- id = SHA-256 of the random token stored in the cookie.
CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`;

// Migration N brings the database from user_version N to N + 1. Append only.
const CATEGORY_CHECK = "('B', 'BH', 'C', 'CE', 'D')";

const MIGRATIONS: { name: string; sql: string }[] = [
  {
    name: "phases-parc-categories-cin",
    sql: /* sql */ `
      -- Students: checked licence category + national ID card (CIN, 8 digits).
      CREATE TABLE student_profiles_new (
        user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        license             TEXT NOT NULL DEFAULT 'B' CHECK (license IN ${CATEGORY_CHECK}),
        cin                 TEXT CHECK (cin IS NULL OR (length(cin) = 8 AND cin NOT GLOB '*[^0-9]*')),
        code_progress       INTEGER NOT NULL DEFAULT 0 CHECK (code_progress BETWEEN 0 AND 100),
        hours_required      INTEGER NOT NULL DEFAULT 20,
        documents_validated INTEGER NOT NULL DEFAULT 0,
        documents_required  INTEGER NOT NULL DEFAULT 4,
        registered_at       TEXT NOT NULL
      );
      INSERT INTO student_profiles_new
             (user_id, license, code_progress, hours_required, documents_validated, documents_required, registered_at)
      SELECT user_id, CASE WHEN license IN ${CATEGORY_CHECK} THEN license ELSE 'B' END,
             code_progress, hours_required, documents_validated, documents_required, registered_at
        FROM student_profiles;
      DROP TABLE student_profiles;
      ALTER TABLE student_profiles_new RENAME TO student_profiles;
      CREATE UNIQUE INDEX idx_student_profiles_cin ON student_profiles(cin) WHERE cin IS NOT NULL;

      -- Vehicles: registration series ("261" in "261 TU 4821") + the category they serve.
      ALTER TABLE vehicles ADD COLUMN serie TEXT;
      ALTER TABLE vehicles ADD COLUMN category TEXT NOT NULL DEFAULT 'B' CHECK (category IN ${CATEGORY_CHECK});
      ALTER TABLE vehicles ADD COLUMN active INTEGER NOT NULL DEFAULT 1;
      UPDATE vehicles SET serie = substr(plate, 1, instr(plate, ' ') - 1) WHERE instr(plate, ' ') > 1;

      -- Appointments: Parc phase (sessions + exam) and the result of official exams.
      CREATE TABLE appointments_new (
        id                  INTEGER PRIMARY KEY,
        student_id          INTEGER NOT NULL REFERENCES users(id),
        instructor_id       INTEGER REFERENCES users(id),
        vehicle_id          INTEGER REFERENCES vehicles(id),
        kind                TEXT NOT NULL CHECK (kind IN ('code', 'parc', 'conduite', 'examen_code', 'examen_parc', 'examen_conduite')),
        starts_at           TEXT NOT NULL,
        ends_at             TEXT NOT NULL,
        status              TEXT NOT NULL DEFAULT 'planifie' CHECK (status IN ('planifie', 'effectue', 'absent', 'annule')),
        exam_result         TEXT CHECK (exam_result IN ('reussi', 'echoue')),
        location            TEXT,
        notes               TEXT,
        instructor_feedback TEXT,
        created_by          INTEGER REFERENCES users(id),
        created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        CHECK (ends_at > starts_at),
        CHECK (exam_result IS NULL OR (status = 'effectue' AND kind IN ('examen_code', 'examen_parc', 'examen_conduite')))
      );
      INSERT INTO appointments_new
             (id, student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, status, location, notes,
              instructor_feedback, created_by, created_at, updated_at)
      SELECT id, student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, status, location, notes,
             instructor_feedback, created_by, created_at, updated_at
        FROM appointments;
      DROP TABLE appointments;
      ALTER TABLE appointments_new RENAME TO appointments;
      CREATE INDEX idx_appointments_start      ON appointments(starts_at);
      CREATE INDEX idx_appointments_instructor ON appointments(instructor_id, starts_at);
      CREATE INDEX idx_appointments_student    ON appointments(student_id, starts_at);
      CREATE INDEX idx_appointments_vehicle    ON appointments(vehicle_id, starts_at);
    `,
  },
  {
    name: "vehicles-visite-assurance",
    // Local date keys (YYYY-MM-DD). NULL = not recorded: existing vehicles keep
    // NULL ("Non renseignée") until someone enters the real documents.
    sql: /* sql */ `
      ALTER TABLE vehicles ADD COLUMN derniere_visite TEXT;
      ALTER TABLE vehicles ADD COLUMN prochaine_visite TEXT;
      ALTER TABLE vehicles ADD COLUMN assurance_compagnie TEXT;
      ALTER TABLE vehicles ADD COLUMN assurance_numero_police TEXT;
      ALTER TABLE vehicles ADD COLUMN assurance_date_debut TEXT;
      ALTER TABLE vehicles ADD COLUMN assurance_date_expiration TEXT;
      ALTER TABLE vehicles ADD COLUMN assurance_montant_annuel_millimes INTEGER
        CHECK (assurance_montant_annuel_millimes >= 0);
    `,
  },
  {
    name: "payments-mode-receipt-cancellation",
    // NULL mode / receipt_number = recorded before they existed. A cancelled
    // payment keeps its row and number; every total ignores it.
    sql: /* sql */ `
      ALTER TABLE payments ADD COLUMN mode TEXT CHECK (mode IN ('especes', 'cheque', 'virement', 'carte'));
      ALTER TABLE payments ADD COLUMN receipt_number TEXT;
      ALTER TABLE payments ADD COLUMN cancelled_at TEXT;
      ALTER TABLE payments ADD COLUMN cancelled_by INTEGER REFERENCES users(id);
      ALTER TABLE payments ADD COLUMN cancel_reason TEXT;
      CREATE UNIQUE INDEX idx_payments_receipt ON payments(receipt_number) WHERE receipt_number IS NOT NULL;
      CREATE INDEX idx_payments_student ON payments(student_id, paid_at);
    `,
  },
  {
    name: "instructor-payroll",
    // Months are "2026-12", dates local date keys. A settlement keeps its own copy of
    // the sessions, rates and amounts paid. Nothing is deleted: mistakes are cancelled.
    sql: /* sql */ `
      CREATE TABLE instructor_advances (
        id              INTEGER PRIMARY KEY,
        instructor_id   INTEGER NOT NULL REFERENCES users(id),
        amount_millimes INTEGER NOT NULL CHECK (amount_millimes > 0),
        paid_on         TEXT NOT NULL,
        recorded_by     INTEGER REFERENCES users(id),
        created_at      TEXT NOT NULL,
        settlement_id   INTEGER REFERENCES payroll_settlements(id), -- the one that deducted it
        cancelled_at    TEXT,
        cancelled_by    INTEGER REFERENCES users(id),
        cancel_reason   TEXT
      );
      CREATE INDEX idx_instructor_advances ON instructor_advances(instructor_id, paid_on);

      CREATE TABLE payroll_settlements (
        id                   INTEGER PRIMARY KEY,
        instructor_id        INTEGER NOT NULL REFERENCES users(id),
        month                TEXT NOT NULL,
        gross_millimes       INTEGER NOT NULL CHECK (gross_millimes >= 0),
        advances_millimes    INTEGER NOT NULL CHECK (advances_millimes >= 0),
        carried_in_millimes  INTEGER NOT NULL CHECK (carried_in_millimes >= 0),
        net_millimes         INTEGER NOT NULL CHECK (net_millimes >= 0),
        carried_out_millimes INTEGER NOT NULL CHECK (carried_out_millimes >= 0),
        settled_at           TEXT NOT NULL,
        settled_by           INTEGER REFERENCES users(id),
        cancelled_at         TEXT,
        cancelled_by         INTEGER REFERENCES users(id),
        cancel_reason        TEXT,
        CHECK (gross_millimes - advances_millimes - carried_in_millimes = net_millimes - carried_out_millimes)
      );
      CREATE UNIQUE INDEX idx_payroll_settlement_month ON payroll_settlements(instructor_id, month) WHERE cancelled_at IS NULL;

      CREATE TABLE payroll_lines (
        id              INTEGER PRIMARY KEY,
        settlement_id   INTEGER NOT NULL REFERENCES payroll_settlements(id),
        kind            TEXT NOT NULL CHECK (kind IN ('code', 'parc', 'conduite')),
        starts_at       TEXT NOT NULL,
        ends_at         TEXT NOT NULL,
        category        TEXT NOT NULL CHECK (category IN ${CATEGORY_CHECK}),
        minutes         INTEGER NOT NULL,
        rate_millimes   INTEGER NOT NULL,
        amount_millimes INTEGER NOT NULL
      );
      CREATE INDEX idx_payroll_lines_settlement ON payroll_lines(settlement_id);
    `,
  },
  {
    name: "vehicles-fuel-log",
    // Odometer readings and consumption are worked out from the log. filled_on is a local date key.
    sql: /* sql */ `
      ALTER TABLE vehicles ADD COLUMN carburant TEXT NOT NULL DEFAULT 'essence' CHECK (carburant IN ('essence', 'gasoil'));
      UPDATE vehicles SET carburant = 'gasoil' WHERE category IN ('C', 'CE', 'D');

      CREATE TABLE fuel_logs (
        id              INTEGER PRIMARY KEY,
        vehicle_id      INTEGER NOT NULL REFERENCES vehicles(id),
        filled_on       TEXT NOT NULL,
        volume_ml       INTEGER NOT NULL CHECK (volume_ml > 0),
        amount_millimes INTEGER NOT NULL CHECK (amount_millimes > 0),
        km              INTEGER NOT NULL CHECK (km > 0),
        recorded_by     INTEGER REFERENCES users(id),
        created_at      TEXT NOT NULL,
        cancelled_at    TEXT,
        cancelled_by    INTEGER REFERENCES users(id),
        cancel_reason   TEXT
      );
      CREATE INDEX idx_fuel_logs_vehicle ON fuel_logs(vehicle_id, filled_on);
    `,
  },
  {
    name: "student-progress",
    // Earlier tests keep their percentage, without correct answers. documents_validated becomes the
    // number of rows below; a count saved before them stays until the list is filled in.
    sql: /* sql */ `
      ALTER TABLE code_tests ADD COLUMN correct_answers INTEGER CHECK (correct_answers BETWEEN 0 AND 30);
      ALTER TABLE code_tests ADD COLUMN recorded_by INTEGER REFERENCES users(id);
      ALTER TABLE code_tests ADD COLUMN created_at TEXT;
      ALTER TABLE code_tests ADD COLUMN cancelled_at TEXT;
      ALTER TABLE code_tests ADD COLUMN cancelled_by INTEGER REFERENCES users(id);
      ALTER TABLE code_tests ADD COLUMN cancel_reason TEXT;
      CREATE INDEX idx_code_tests_student ON code_tests(student_id, taken_at);

      -- received_on is a local date key.
      CREATE TABLE student_documents (
        student_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        document    TEXT NOT NULL CHECK (document IN ('cin', 'photos', 'certificat_medical', 'demande')),
        received_on TEXT NOT NULL,
        recorded_by INTEGER REFERENCES users(id),
        created_at  TEXT NOT NULL,
        PRIMARY KEY (student_id, document)
      );
    `,
  },
  {
    name: "instructor-categories",
    // The licence categories each instructor teaches. Instructors already there keep all of them until their
    // account says otherwise, so no planned session becomes impossible.
    sql: /* sql */ `
      CREATE TABLE instructor_categories (
        instructor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category      TEXT NOT NULL CHECK (category IN ${CATEGORY_CHECK}),
        PRIMARY KEY (instructor_id, category)
      );
      INSERT INTO instructor_categories (instructor_id, category)
        SELECT u.id, c.category FROM users u
          CROSS JOIN (SELECT 'B' AS category UNION ALL SELECT 'BH' UNION ALL SELECT 'C' UNION ALL SELECT 'CE' UNION ALL SELECT 'D') c
         WHERE u.role = 'instructeur';
    `,
  },
];

/** Applies pending migrations one by one. The version is read inside each transaction, so concurrent starts are safe. */
function migrate(conn: DatabaseSync) {
  for (;;) {
    const done = transaction(conn, () => {
      const { user_version: version } = conn.prepare("PRAGMA user_version").get() as { user_version: number };
      const migration = MIGRATIONS[version];
      if (!migration) return true;
      conn.exec(migration.sql);
      conn.exec(`PRAGMA user_version = ${version + 1}`);
      return false;
    });
    if (done) return;
  }
}

const globalForDb = globalThis as unknown as { __anisDb?: DatabaseSync };

/**
 * Lazily opened singleton (survives dev hot reloads). Creates, migrates and seeds the DB on first use.
 * DEMO_DATA=off leaves it empty: the demo accounts share a known password and must never be online.
 */
export function db(): DatabaseSync {
  if (globalForDb.__anisDb) return globalForDb.__anisDb;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const conn = new DatabaseSync(DB_PATH);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  conn.exec(SCHEMA);
  migrate(conn);

  const { count } = conn.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (count === 0 && process.env.DEMO_DATA !== "off") transaction(conn, () => seedDatabase(conn));

  globalForDb.__anisDb = conn;
  return conn;
}

export function transaction<T>(conn: DatabaseSync, fn: () => T): T {
  conn.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    conn.exec("COMMIT");
    return result;
  } catch (error) {
    conn.exec("ROLLBACK");
    throw error;
  }
}

export const nowIso = () => new Date().toISOString();
