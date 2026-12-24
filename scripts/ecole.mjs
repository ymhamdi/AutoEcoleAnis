// The app on the school's computer, with its own empty database: data/ecole.db. The demo (data/anis.db) is never used here.
//
// npm run ecole                              starts it on http://localhost:3080, for the tunnel and this computer only
// npm run ecole:compte                       creates the gérant's account, or gives it a new password
// npm run ecole:restaurer -- copie.db        puts a backup back in place (app stopped)
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stripVTControlCharacters } from "node:util";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = process.env.ECOLE_PORT ?? "3080";
const DB = (process.env.DATABASE_PATH ??= path.join(root, "data", "ecole.db"));
process.env.BACKUP_DIR ??= path.join(root, "data", "sauvegardes");
process.env.DEMO_DATA = "off";

const [command, ...args] = process.argv.slice(2);

function stop(message) {
  console.error(message);
  process.exit(1);
}

/** Runs the app's own code here: same database upgrades, same password hashing. */
function appModule(name) {
  const asTypeScript = (file) => ({ url: pathToFileURL(file).href, format: "module-typescript", shortCircuit: true });
  registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
      if (specifier.startsWith("@/")) return asTypeScript(path.join(root, `${specifier.slice(2)}.ts`));
      if (specifier.startsWith("./") && context.parentURL?.endsWith(".ts")) return asTypeScript(fileURLToPath(new URL(`${specifier}.ts`, context.parentURL)));
      return next(specifier, context);
    },
  });
  return import(`@/${name}`);
}

const hasManager = (conn) => Boolean(conn.prepare("SELECT 1 FROM users WHERE role = 'direction' AND active = 1").get());

// --- npm run ecole -----------------------------------------------------------------------

async function start() {
  if (!fs.existsSync(path.join(root, ".next", "BUILD_ID"))) stop("L'application n'est pas compilée. Lancez d'abord « npm run build ».");
  if (!fs.existsSync(DB)) stop("La base de l'école n'existe pas encore. Lancez d'abord « npm run ecole:compte ».");

  // Messages always go to data/journal.txt. Started by Windows, the app gets a console nobody can see, so it can't be the only copy.
  // In a window opened by hand, they still show there too, in colour; the journal gets plain text.
  const journal = path.join(path.dirname(DB), "journal.txt");
  if (fs.existsSync(journal) && fs.statSync(journal).size > 5_000_000) fs.renameSync(journal, `${journal}.ancien`);
  for (const stream of [process.stdout, process.stderr]) {
    const show = stream.isTTY ? stream.write.bind(stream) : null;
    stream.write = (text, ...rest) => {
      fs.appendFileSync(journal, typeof text === "string" ? stripVTControlCharacters(text) : text);
      return show ? show(text, ...rest) : true;
    };
  }
  process.on("uncaughtExceptionMonitor", (error) => fs.appendFileSync(journal, `${error.stack}\n`));
  fs.appendFileSync(journal, `\n${new Date().toISOString()} Démarrage\n`);

  // 127.0.0.1: other computers only get in through the tunnel. Its idle connections last 90 s, so ours must last longer.
  const next = path.join(root, "node_modules", "next", "dist", "bin", "next");
  process.chdir(root);
  process.argv = [process.argv[0], next, "start", "-H", "127.0.0.1", "-p", PORT, "--keepAliveTimeout", "95000"];
  await import(pathToFileURL(next).href);
}

// --- npm run ecole:compte ------------------------------------------------------------------

async function account() {
  let [email, ...names] = args;
  let [firstName, ...rest] = names;
  if (!email || !firstName) {
    if (!process.stdin.isTTY) stop("Indiquez l'e-mail et le nom : npm run ecole:compte -- adresse@exemple.tn Prénom Nom");
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    email ||= await ask.question("E-mail du gérant : ");
    [firstName, ...rest] = (await ask.question("Prénom et nom : ")).trim().split(/\s+/);
    ask.close();
  }
  email = email.trim().toLowerCase();

  const { db } = await appModule("lib/server/db");
  const { emailError } = await appModule("lib/server/identity");
  const { generatePassword, hashPassword } = await appModule("lib/server/password");
  const password = generatePassword();
  const hash = await hashPassword(password);
  const existing = db().prepare("SELECT id, role FROM users WHERE email = ?").get(email);

  if (existing) {
    if (existing.role !== "direction") stop("Cette adresse appartient à un compte qui n'est pas gérant. Rien n'a changé.");
    db().prepare("UPDATE users SET password_hash = ?, active = 1 WHERE id = ?").run(hash, existing.id);
    db().prepare("DELETE FROM sessions WHERE user_id = ?").run(existing.id);
    console.log("\nNouveau mot de passe. L'ancien ne fonctionne plus.");
  } else {
    const problem = emailError(email, null) ?? (firstName ? null : "Indiquez le prénom.");
    if (problem) stop(problem);
    db()
      .prepare("INSERT INTO users (email, password_hash, role, first_name, last_name) VALUES (?, ?, 'direction', ?, ?)")
      .run(email, hash, firstName, rest.join(" "));
    console.log("\nCompte gérant créé.");
  }
  console.log(`  E-mail       : ${email}\n  Mot de passe : ${password}\n\nNotez-le : il n'est affiché qu'une fois. Changez-le dans l'application.`);
}

// --- npm run ecole:restaurer -------------------------------------------------------------------

async function restore() {
  const copy = args[0] && path.resolve(args[0]);
  if (!copy || !fs.existsSync(copy)) stop("Indiquez la copie à remettre en place : npm run ecole:restaurer -- data/sauvegardes/ecole-2027-01-15.db");
  if (path.resolve(DB) === copy) stop("C'est la base actuelle, pas une copie.");
  if (await fetch(`http://127.0.0.1:${PORT}/login`).then(() => true, () => false)) stop("L'application est en marche. Arrêtez-la, puis recommencez.");

  try {
    const conn = new DatabaseSync(copy, { readOnly: true });
    const healthy = conn.prepare("PRAGMA integrity_check").get().integrity_check === "ok";
    const demo = conn.prepare("SELECT 1 FROM users WHERE email = 'gerant@anis.local'").get();
    const usable = healthy && hasManager(conn);
    conn.close();
    if (demo) stop("Cette copie contient les comptes de démonstration, dont le mot de passe est connu. Rien n'a changé.");
    if (!usable) stop("Cette copie est abîmée ou ne contient pas de gérant. Rien n'a changé.");
  } catch {
    stop("Ce fichier n'est pas une copie de l'application. Rien n'a changé.");
  }

  // The current database is put aside, never deleted. SQLite looks for -wal and -shm next to it under the same name.
  const aside = path.join(process.env.BACKUP_DIR, `avant-restauration-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  fs.mkdirSync(path.dirname(DB), { recursive: true });
  fs.mkdirSync(process.env.BACKUP_DIR, { recursive: true });
  fs.copyFileSync(copy, `${DB}.nouvelle`);
  const kept = fs.existsSync(DB);
  try {
    // The database first: Windows refuses to move it while the app has it open, and nothing has moved yet.
    for (const suffix of ["", "-wal", "-shm"]) if (fs.existsSync(DB + suffix)) fs.renameSync(DB + suffix, aside + suffix);
  } catch {
    stop("La base est utilisée par un programme. Arrêtez l'application, puis recommencez.");
  }
  fs.renameSync(`${DB}.nouvelle`, DB);
  // Sessions open on the day of the copy would come back: everyone signs in again.
  const conn = new DatabaseSync(DB);
  conn.exec("DELETE FROM sessions");
  conn.close();
  console.log(`Copie remise en place. Tout le monde devra se reconnecter.${kept ? `\nL'ancienne base est gardée : ${aside}` : ""}\nRelancez l'application.`);
}

const commands = { demarrer: start, compte: account, restaurer: restore };
await (commands[command] ?? (() => stop("Commandes : demarrer, compte, restaurer.")))();
