// The school's computer: empty database, gérant's account, backups, restore, and the sign-in limit behind a tunnel.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { BASE, check, clean, day, isAction, launch, loginAs } from "./lib.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = path.join(path.dirname(process.env.DATABASE_PATH), "ecole-dossier");
fs.mkdirSync(dir, { recursive: true });
const DB = path.join(dir, "ecole.db"), COPIES = path.join(dir, "sauvegardes"), PORT = String(Number(new URL(BASE).port) + 1);
const env = { ...process.env, DATABASE_PATH: DB, BACKUP_DIR: COPIES, ECOLE_PORT: PORT };
const URL_ECOLE = `http://localhost:${PORT}`;
const script = path.join(root, "scripts", "ecole.mjs");
const run = (...args) => {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: root, env, encoding: "utf8", input: "" });
  return { code: r.status, text: clean(r.stdout + r.stderr) };
};
const one = (sql, ...args) => { const c = new DatabaseSync(DB); c.exec("PRAGMA busy_timeout = 5000"); try { return c.prepare(sql).get(...args); } finally { c.close(); } };
const copies = () => fs.readdirSync(COPIES).filter((f) => f.endsWith(".db")).sort();

let app;
async function start(extra = {}) {
  app = spawn(process.execPath, [script, "demarrer"], { cwd: root, env: { ...env, ...extra }, stdio: ["ignore", "pipe", "pipe"] });
  for (let i = 0; i < 120; i++) {
    if (app.exitCode !== null) throw new Error("L'application de l'école s'est arrêtée au démarrage.");
    if (await fetch(`${URL_ECOLE}/login`).then((r) => r.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("L'application de l'école ne répond pas.");
}
async function halt() {
  const closed = new Promise((resolve) => app.on("close", resolve));
  app.kill();
  await closed;
}
/** A request as the tunnel passes it on: public name, visitor's address last. */
const viaTunnel = (pathname, headers = {}) =>
  new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port: PORT, path: pathname, headers: { host: "ecole.example.tn", "x-forwarded-host": "ecole.example.tn", "x-forwarded-proto": "https", "x-forwarded-for": "203.0.113.7", ...headers } }, (r) => { r.resume(); resolve(r); }).on("error", reject);
  });

const browser = await launch();
try {
  // --- First start ---------------------------------------------------------------------
  let r = run("demarrer");
  check("starting before the account exists: refused, says what to do", r.code === 1 && r.text.includes("ecole:compte") && !fs.existsSync(DB), r.text);
  r = run("compte");
  check("account command without details: asks for them", r.code === 1 && r.text.includes("Indiquez l'e-mail et le nom"), r.text);
  r = run("compte", "pas-une-adresse", "Anis");
  check("wrong e-mail refused", r.code === 1 && r.text === "Adresse e-mail invalide.", r.text);
  r = run("compte", "Anis@Exemple.tn", "Anis", "Ben", "Salah");
  let password = /Mot de passe : (\S+)/.exec(r.text)?.[1];
  check("gérant's account created, password shown", r.code === 0 && r.text.includes("Compte gérant créé") && /^[a-z2-9]{5}-[a-z2-9]{5}$/.test(password), r.text.replace(password, "•••"));
  check("nothing else in the database: no demo people", one("SELECT COUNT(*) n FROM users").n === 1 && one("SELECT COUNT(*) n FROM vehicles").n === 0 && one("SELECT COUNT(*) n FROM payments").n === 0);
  check("password stored as a hash", !JSON.stringify(one("SELECT * FROM users")).includes(password));

  await start();
  check("started, with a first copy of the day", copies().join() === `ecole-${day(0)}.db`, copies().join());
  const { address } = await new Promise((resolve) => { const s = http.get({ host: "127.0.0.1", port: PORT, path: "/login" }, (x) => { x.resume(); resolve({ address: x.socket.remoteAddress }); }); s.on("error", () => resolve({})); });
  const lan = Object.values((await import("node:os")).networkInterfaces()).flat().find((i) => i.family === "IPv4" && !i.internal)?.address;
  const reachable = lan && (await new Promise((resolve) => { const q = http.get({ host: lan, port: PORT, path: "/login", timeout: 3000 }, () => resolve(true)); q.on("error", () => resolve(false)); q.on("timeout", () => { q.destroy(); resolve(false); }); }));
  check("other computers can't reach it directly", address === "127.0.0.1" && !reachable, `${lan ?? "no network"} → ${reachable ? "open" : "closed"}`);

  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "fr-FR", reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The app is stopped on purpose between steps: requests made meanwhile fail.
  page.on("console", (m) => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico") && !/ERR_CONNECTION_(REFUSED|RESET)/.test(m.text())) errors.push(`${m.text()} (${m.location().url})`); });
  const signIn = async (email, pass, espace = "gerant", p = page) => {
    await p.goto(`${URL_ECOLE}/login/${espace}`, { waitUntil: "networkidle" });
    await p.fill('input[name="email"]', email);
    await p.fill('input[name="password"]', pass);
    await Promise.all([p.waitForResponse((x) => isAction(x.request())).then((x) => x.finished()), p.click('button[type="submit"]')]);
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(250);
    return !new URL(p.url()).pathname.startsWith("/login");
  };
  check("demo password doesn't open it", !(await signIn("gerant@anis.local", "demo1234")));
  check("gérant signs in", await signIn("anis@exemple.tn", password), page.url());

  // --- Every page on an empty database ------------------------------------------------------
  const go = (x) => page.goto(`${URL_ECOLE}${x}`, { waitUntil: "networkidle" });
  for (const x of ["/gerant", "/agenda", "/agenda/nouveau", "/etudiants", "/etudiants/nouveau", "/moniteurs", "/moniteurs/equipe", "/moniteurs/equipe/nouveau", "/paiements", "/vehicules", "/vehicules/nouveau", "/mot-de-passe"]) {
    const res = await go(x);
    const t = clean(await page.locator("main").innerText());
    check(`empty school: ${x}`, res.status() === 200 && new URL(page.url()).pathname === x && !/NaN|undefined|null|Infinity/.test(t), t.slice(0, 90));
  }

  // --- A first working day, starting from nothing -----------------------------------------------
  const send = (click) => Promise.all([page.waitForResponse((x) => isAction(x.request()), { timeout: 30000 }).then((x) => x.finished()), click()]).then(() => page.waitForLoadState("networkidle")).then(() => page.waitForTimeout(250));
  const submit = () => send(() => page.locator("main form button[type=submit]").last().click());
  const fill = async (v) => { for (const [k, x] of Object.entries(v)) (await page.locator(`#${k}`).evaluate((e) => e.tagName)) === "SELECT" ? await page.selectOption(`#${k}`, x) : await page.fill(`#${k}`, x); };
  await go("/moniteurs/equipe/nouveau");
  await fill({ role: "instructeur", firstName: "Karim", lastName: "Test", email: "karim@exemple.tn" });
  await page.check('input[name="categories"][value="B"]');
  await submit();
  check("first instructor added", one("SELECT role r FROM users WHERE email = 'karim@exemple.tn'")?.r === "instructeur", clean(await page.locator("main").innerText()).slice(0, 120));
  await go("/vehicules/nouveau");
  await fill({ name: "Clio", plate: "261 TU 1111", category: "B", transmission: "manuelle", carburant: "essence" });
  await submit();
  check("first vehicle added", one("SELECT COUNT(*) n FROM vehicles").n === 1);
  await go("/etudiants/nouveau");
  await fill({ firstName: "Rania", lastName: "Test", forfait: "900" });
  await submit();
  const rania = one("SELECT id FROM users WHERE first_name = 'Rania'")?.id;
  check("first student added", Boolean(rania) && page.url().endsWith(`/etudiants/${rania}?ok=cree`), page.url());
  await go(`/agenda/nouveau?etudiant=${rania}`);
  await page.selectOption("#instructorId", String(one("SELECT id FROM users WHERE role = 'instructeur'").id));
  await fill({ date: day(1), time: "10:00" });
  await send(() => page.locator('form button[type="submit"]:not([name])', { hasText: /Créer/ }).click());
  check("first lesson booked", one("SELECT COUNT(*) n FROM appointments").n === 1, page.url());

  // --- Copies ---------------------------------------------------------------------------------------
  await go("/gerant");
  const card = () => page.locator("section", { has: page.getByRole("heading", { name: "Sauvegardes", exact: true }) });
  let t = clean(await card().innerText());
  check("gérant sees the date of the last copy", t.includes(`Dernière copie : ${day(0).split("-").reverse().join("/")}`), t);
  const [download] = await Promise.all([page.waitForEvent("download"), card().getByRole("link", { name: "Télécharger une copie" }).click()]);
  const saved = path.join(dir, "cle-usb.db");
  await download.saveAs(saved);
  const copy = new DatabaseSync(saved, { readOnly: true });
  check("downloaded copy: complete and healthy", download.suggestedFilename() === `auto-ecole-anis-${day(0)}.db` && copy.prepare("PRAGMA integrity_check").get().integrity_check === "ok" && copy.prepare("SELECT COUNT(*) n FROM users").get().n === 3 && copy.prepare("SELECT COUNT(*) n FROM appointments").get().n === 1);
  copy.close();
  check("no copy left behind in the temporary folder", !fs.readdirSync((await import("node:os")).tmpdir()).some((f) => /^anis-\w{6}$/.test(f)));
  const guest = await viaTunnel("/gerant/sauvegarde");
  check("download without signing in: sent to the login page", guest.statusCode === 307 && guest.headers.location.includes("/login"), `${guest.statusCode} ${guest.headers.location}`);
  // With the demo app, every other role.
  for (const [espace, email] of [["secretariat", "secretariat@anis.local"], ["moniteur", "jean.perrin@anis.local"], ["etudiant", "thomas.martin@anis.local"]]) {
    const other = await loginAs(browser, espace, email);
    const res = await other.context.request.get(`${BASE}/gerant/sauvegarde`, { maxRedirects: 0 });
    check(`download by ${espace}: refused`, res.status() === 307 && !(await res.body()).toString("latin1").startsWith("SQLite"), String(res.status()));
    await other.context.close();
  }
  const demo = await loginAs(browser, "gerant", "gerant@anis.local");
  t = clean(await demo.page.locator("section", { has: demo.page.getByRole("heading", { name: "Sauvegardes", exact: true }) }).innerText());
  check("demo: says that no automatic copy is made", t.includes("Pas de copie automatique ici"), t);
  await demo.context.close();

  // --- Behind the tunnel --------------------------------------------------------------------------------
  r = await viaTunnel("/agenda");
  const location = new URL(r.headers.location, "https://ecole.example.tn");
  check("signed out: the redirect stays on the public address", r.statusCode === 307 && location.host === "ecole.example.tn" && location.pathname === "/login/secretariat", r.headers.location);
  r = await viaTunnel("/login");
  const h = r.headers;
  check("protective headers sent", h["x-frame-options"] === "DENY" && h["x-content-type-options"] === "nosniff" && h["strict-transport-security"]?.startsWith("max-age=") && h["x-robots-tag"] === "noindex" && !h["x-powered-by"], JSON.stringify(h).slice(0, 80));

  // The limit counts the address added by the tunnel, whatever the visitor sends before it.
  const guess = async (visitor, forged, tries, email = "anis@exemple.tn") => {
    const c = await browser.newContext();
    const p = await c.newPage();
    let n = 0;
    await p.route("**/login/**", (q) => q.continue({ headers: { ...q.request().headers(), "x-forwarded-for": `${forged ? `10.0.0.${++n}, ` : ""}${visitor}` } }));
    await p.goto(`${URL_ECOLE}/login/gerant`, { waitUntil: "networkidle" });
    const out = [];
    for (let i = 0; i < tries; i++) {
      await p.fill('input[name="email"]', email);
      await p.fill('input[name="password"]', `faux-${i}`);
      await Promise.all([p.waitForResponse((x) => x.request().method() === "POST").then((x) => x.finished()), p.click('button[type="submit"]')]);
      await p.waitForTimeout(250);
      out.push((await p.locator("body").innerText()).includes("Trop de tentatives"));
    }
    await c.close();
    return out.map((b) => (b ? "blocked" : "tried")).join(" ");
  };
  let seen = await guess("203.0.113.7", true, 7);
  check("5 wrong passwords, then blocked, even with a made-up address each time", seen === "tried tried tried tried tried blocked blocked", seen);
  seen = await guess("198.51.100.4", false, 1);
  check("someone else, elsewhere, isn't blocked", seen === "tried", seen);
  await halt();

  // --- The days after ---------------------------------------------------------------------------------------
  for (let i = 1; i <= 34; i++) fs.copyFileSync(saved, path.join(COPIES, `ecole-${day(-i)}.db`));
  fs.writeFileSync(path.join(COPIES, "notes.txt"), "à garder");
  await start({ TEST_CLOCK_OFFSET: String(Number(process.env.TEST_CLOCK_OFFSET) + 864e5) });
  check("30 copies kept, the oldest removed, other files left alone", copies().length === 30 && copies().at(-1) === `ecole-${day(1)}.db` && copies()[0] === `ecole-${day(-28)}.db` && fs.existsSync(path.join(COPIES, "notes.txt")), `${copies().length}: ${copies()[0]} → ${copies().at(-1)}`);
  r = run("restaurer", saved);
  check("restoring while the app runs: refused", r.code === 1 && r.text.includes("en marche"), r.text);
  r = run("compte", "karim@exemple.tn", "Karim");
  check("account command on an instructor: refused", r.code === 1 && one("SELECT role r FROM users WHERE email = 'karim@exemple.tn'").r === "instructeur", r.text);
  r = run("compte", "anis@exemple.tn", "Anis");
  const old = password;
  password = /Mot de passe : (\S+)/.exec(r.text)?.[1];
  check("forgotten password: a new one, the old one stops working", r.code === 0 && password !== old && !(await signIn("anis@exemple.tn", old)) && (await signIn("anis@exemple.tn", password)), r.text.replace(password, "•••"));
  await halt();

  // --- Restore -------------------------------------------------------------------------------------------------
  const files = () => fs.readdirSync(COPIES).filter((f) => f.startsWith("avant-restauration"));
  const broken = path.join(dir, "abimee.db");
  fs.writeFileSync(broken, "ceci n'est pas une base");
  for (const [name, file, why] of [["missing file", path.join(dir, "rien.db"), "Indiquez la copie"], ["not a database", broken, "n'est pas une copie"], ["demo database", process.env.DATABASE_PATH, "comptes de démonstration"], ["current database", DB, "base actuelle"]]) {
    r = run("restaurer", file);
    check(`restore, ${name}: refused, nothing moved`, r.code === 1 && r.text.includes(why) && files().length === 0 && one("SELECT COUNT(*) n FROM users").n === 3, r.text);
  }
  { const c = new DatabaseSync(DB); c.exec("DELETE FROM appointments; UPDATE users SET first_name = 'Effacée' WHERE first_name = 'Rania'"); c.close(); }
  r = run("restaurer", saved);
  check("copy put back: student and lesson are there again", r.code === 0 && one("SELECT COUNT(*) n FROM appointments").n === 1 && Boolean(one("SELECT 1 x FROM users WHERE first_name = 'Rania'")), r.text);
  const aside = new DatabaseSync(path.join(COPIES, files().find((f) => f.endsWith(".db"))), { readOnly: true });
  check("database from before the restore is kept", Boolean(aside.prepare("SELECT 1 x FROM users WHERE first_name = 'Effacée'").get()));
  aside.close();
  check("sessions from the copy closed", one("SELECT COUNT(*) n FROM sessions").n === 0);
  await start();
  await page.goto(`${URL_ECOLE}/gerant`, { waitUntil: "networkidle" });
  check("signed out after the restore", new URL(page.url()).pathname.startsWith("/login"), page.url());
  check("app works on the restored copy, with the password of that day", await signIn("anis@exemple.tn", old), page.url());

  // --- When copies fail --------------------------------------------------------------------------------------------
  await halt();
  for (const f of copies()) fs.rmSync(path.join(COPIES, f));
  fs.copyFileSync(saved, path.join(COPIES, `ecole-${day(-3)}.db`));
  fs.mkdirSync(path.join(COPIES, `ecole-${day(0)}.db.tmp`)); // the copy can't be written there
  fs.writeFileSync(path.join(COPIES, `ecole-${day(0)}.db.tmp`, "x"), "");
  await start();
  await context.clearCookies();
  await signIn("anis@exemple.tn", old);
  t = clean(await card().innerText());
  check("copy impossible: the app still starts and warns the gérant", t.includes(`La dernière copie automatique date du ${day(-3).split("-").reverse().join("/")}`), t);
  check("and the reason is in the log", fs.readFileSync(path.join(dir, "journal.txt"), "utf8").includes("Sauvegarde impossible"));
  await page.setViewportSize({ width: 360, height: 780 });
  await go("/gerant");
  check("phone width /gerant: no sideways scroll", (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
  check("no console errors", errors.length === 0, errors.slice(0, 4).join(" | "));
  await halt();
} finally {
  if (app?.exitCode === null) app.kill();
  await browser.close();
}
