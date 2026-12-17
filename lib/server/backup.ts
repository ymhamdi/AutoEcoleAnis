import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { toDateKey } from "@/lib/dates";
import { DB_PATH } from "./db";

// Daily copies, made on the school's computer only: « npm run ecole » sets BACKUP_DIR.
const DAYS_KEPT = 30;
const CHECK_EVERY_MS = 15 * 60 * 1000;
const DAILY_COPY = /^ecole-(\d{4}-\d{2}-\d{2})\.db$/;

const backupDir = () => process.env.BACKUP_DIR;

const dailyCopies = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => DAILY_COPY.test(f)).sort() : []);

/**
 * Complete copy of the database, while the app is in use. Opens its own connection,
 * so it also works before the app has upgraded the database. Replaces `target` only once the copy is checked.
 */
function copyDatabase(target: string) {
  const draft = `${target}.tmp`;
  fs.rmSync(draft, { force: true });
  try {
    const source = new DatabaseSync(DB_PATH, { readOnly: true });
    try {
      source.exec("PRAGMA busy_timeout = 5000");
      source.prepare("VACUUM INTO ?").run(draft);
    } finally {
      source.close();
    }
    const copy = new DatabaseSync(draft, { readOnly: true });
    try {
      const { quick_check: result } = copy.prepare("PRAGMA quick_check").get() as { quick_check: string };
      if (result !== "ok") throw new Error(`Copie illisible : ${result}`);
    } finally {
      copy.close();
    }
    fs.renameSync(draft, target);
  } finally {
    fs.rmSync(draft, { force: true });
  }
}

function backUpToday(dir: string, replace: boolean) {
  try {
    const target = path.join(dir, `ecole-${toDateKey()}.db`);
    if (!fs.existsSync(DB_PATH) || (!replace && fs.existsSync(target))) return;
    fs.mkdirSync(dir, { recursive: true });
    copyDatabase(target);
    // The last 30 copies rather than the last 30 days: a computer switched off for a month keeps its copies.
    for (const old of dailyCopies(dir).slice(0, -DAYS_KEPT)) fs.rmSync(path.join(dir, old));
  } catch (error) {
    // The app must keep working; the gérant sees that the last copy is old.
    console.error("Sauvegarde impossible :", error);
  }
}

/** Called once when the server starts, before it opens (and perhaps upgrades) the database. */
export function startDailyBackups() {
  const dir = backupDir();
  if (!dir) return;
  backUpToday(dir, true);
  setInterval(() => backUpToday(dir, false), CHECK_EVERY_MS).unref();
}

/** Date key of the latest daily copy; undefined where no automatic copies are made. */
export function lastBackup(): string | null | undefined {
  const dir = backupDir();
  return dir && (DAILY_COPY.exec(dailyCopies(dir).at(-1) ?? "")?.[1] ?? null);
}

/** A fresh copy, to download. */
export function readDatabaseCopy(): Buffer<ArrayBuffer> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "anis-"));
  try {
    const file = path.join(dir, "copie.db");
    copyDatabase(file);
    return fs.readFileSync(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
