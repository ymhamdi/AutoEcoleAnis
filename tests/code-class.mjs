// A Code class needs an instructor (and never a vehicle); the Code exam still doesn't.
import { BASE, check, day, db, launch, loginAs, uid } from "./lib.mjs";
const n = () => db.prepare("SELECT COUNT(*) n FROM appointments").get().n;
const last = () => db.prepare("SELECT * FROM appointments ORDER BY id DESC LIMIT 1").get();
const browser = await launch();
try {
  const { page, errors } = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const open = async (v) => {
    await page.goto(`${BASE}/agenda/nouveau`, { waitUntil: "networkidle" });
    await page.selectOption("#studentId", String(v.student));
    await page.selectOption("#kind", v.kind);
    await page.fill("#date", v.date);
    await page.fill("#time", "12:00");
    if (v.instructor) await page.selectOption("#instructorId", String(v.instructor));
  };
  const primary = async () => { await page.evaluate(() => document.querySelector('form [role="alert"]')?.setAttribute('role', 'seen')); await page.locator('main form button[type="submit"]:not(dialog button)').first().click(); await page.waitForFunction(() => !location.pathname.endsWith("/nouveau") || document.querySelector('form [role="alert"]') || document.querySelector("dialog[open]"), null, { timeout: 20000 }); };
  let before = n();
  await open({ student: uid("yasmine.trabelsi"), kind: "code", date: day(33) });
  check("Code: instructor no longer marked optional, no vehicle to choose", !(await page.locator('label[for="instructorId"]').innerText()).includes("Facultatif") && (await page.locator("#vehicleId").isDisabled()));
  await primary();
  check("Code without an instructor refused, nothing saved", (await page.locator("#instructorId-error").count()) === 1 && n() === before, await page.locator("#instructorId-error").innerText());
  await page.selectOption("#instructorId", String(uid("karim.belhadj")));
  await primary();
  check("Code with an instructor saved, without vehicle", n() === before + 1 && last().kind === "code" && last().instructor_id === uid("karim.belhadj") && last().vehicle_id === null);
  before = n();
  const s = db.prepare("SELECT u.id FROM users u WHERE u.role='eleve' AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.student_id=u.id AND a.kind='examen_code' AND (a.status='planifie' OR a.exam_result='reussi'))").get();
  if (s) {
    await open({ student: s.id, kind: "examen_code", date: day(34) });
    await primary();
    check("Code exam without an instructor still allowed", n() === before + 1 && last().instructor_id === null);
  } else console.log("SKIP  no student left to book a Code exam for");
  before = n();
  await open({ student: uid("lea.bernard"), kind: "conduite", date: day(35), instructor: uid("jean.perrin") });
  await primary();
  if (await page.locator("dialog[open]").count()) { await page.locator("dialog[open] button[type=submit]").click(); await page.waitForURL((u) => !u.pathname.endsWith("/nouveau")); }
  check("driving lesson still gets a vehicle automatically", n() === before + 1 && last().vehicle_id !== null);
  check("no console errors", errors.length === 0, errors.join(" | "));
} finally { await browser.close(); }
