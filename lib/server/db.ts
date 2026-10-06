import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDatabase } from "./seed";

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "anis.db");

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

const globalForDb = globalThis as unknown as { __anisDb?: DatabaseSync };

/** Lazily opened singleton (survives dev hot reloads). Creates and seeds the DB on first use. */
export function db(): DatabaseSync {
  if (globalForDb.__anisDb) return globalForDb.__anisDb;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const conn = new DatabaseSync(DB_PATH);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  conn.exec(SCHEMA);

  const { count } = conn.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  if (count === 0) transaction(conn, () => seedDatabase(conn));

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
