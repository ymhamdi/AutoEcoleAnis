// What every suite shares: the app's address, its test database, the browser, and check().
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright-core";

export const BASE = process.env.BASE_URL;
if (!BASE) throw new Error("Lancez les tests avec « npm test ».");

/** The same database file as the app, to prepare data and read what was saved. */
export const db = new DatabaseSync(process.env.DATABASE_PATH);
db.exec("PRAGMA busy_timeout = 5000");

let passed = 0;
let failed = 0;
export function check(name, ok, detail = "") {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}
// A suite that stops halfway exits with an error, whatever it counted.
process.on("exit", (code) => {
  console.log(`${passed} passed, ${failed} failed`);
  if (!code && (failed || !passed)) process.exitCode = 1;
});

/** Text as read on screen: every run of spaces, non-breaking ones included, becomes one space. */
export const clean = (text) => text.replace(/\s+/g, " ").trim();

const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
/** Date key ("2037-12-17") in the school's time zone, some days from today. */
export function day(offset = 0) {
  const [y, m, d] = dateKey.format(new Date()).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

/** Id of a demo account: uid("karim.belhadj"). */
export const uid = (name) => db.prepare("SELECT id FROM users WHERE email = ?").get(`${name}@anis.local`).id;

/** Uses the installed browser: Edge on Windows, Chrome elsewhere, or TEST_BROWSER. */
export const launch = () =>
  chromium.launch({ channel: process.env.TEST_BROWSER ?? (process.platform === "win32" ? "msedge" : "chrome") });

/** Opens a session of its own and signs in with the demo password. Browser errors are collected in `errors`. */
export async function loginAs(browser, espace, email, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, locale: "fr-FR", reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    // The browser may ask for /favicon.ico before the page has named its own icon (app/icon.svg).
    if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(`${m.text()} (${m.location().url})`);
  });
  await page.goto(`${BASE}/login/${espace}`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', "demo1234");
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 60000 }),
    page.click('button[type="submit"]'),
  ]);
  return { context, page, errors };
}

export const isAction = (request) => request.method() === "POST" && Boolean(request.headers()["next-action"]);

/** A form submission's headers without those of its session, to send it again as someone else. */
export async function replayHeaders(request) {
  const own = ["cookie", "content-length", "host", "x-nextjs-request-id"];
  return Object.fromEntries(Object.entries(await request.allHeaders()).filter(([name]) => !name.startsWith(":") && !own.includes(name)));
}
