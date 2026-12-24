// Booking: double-booking, shared Code class, editing, automatic vehicle, warning about expired documents.
import { BASE, check, clean, day, db, launch, loginAs, uid } from "./lib.mjs";

const S = Object.fromEntries(Object.entries({ thomas: "thomas.martin", lea: "lea.bernard", mehdi: "mehdi.gharbi", youssef: "youssef.jebali", hatem: "hatem.jlassi", ines: "ines.haddad", yasmine: "yasmine.trabelsi" }).map(([k, e]) => [k, uid(e)]));
const I = { jean: uid("jean.perrin"), karim: uid("karim.belhadj") };
const V = Object.fromEntries(db.prepare("SELECT id, serie FROM vehicles").all().map((v) => [v.serie, v.id]));
const fr = (key) => key.split("-").reverse().join("/");
const count = () => db.prepare("SELECT COUNT(*) n FROM appointments").get().n;
const last = () => db.prepare("SELECT a.*, v.serie FROM appointments a LEFT JOIN vehicles v ON v.id = a.vehicle_id ORDER BY a.id DESC LIMIT 1").get();

// 249 insured for 30 days, 252 until today, 261 for 31 days with a visite due in 10. 238 has nothing recorded.
const insure = db.prepare("UPDATE vehicles SET assurance_compagnie = 'STAR', assurance_numero_police = 'TEST', assurance_date_debut = ?, assurance_date_expiration = ? WHERE id = ?");
for (const [serie, days] of [["249", 30], ["252", 0], ["261", 31], ["247", 365]]) insure.run(day(-200), day(days), V[serie]);
db.prepare("UPDATE vehicles SET derniere_visite = ?, prochaine_visite = ? WHERE id = ?").run(day(-355), day(10), V["261"]);

const browser = await launch();
try {
  const { page, errors } = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const submit = async () => {
    const before = page.url();
    await page.locator('form button[type="submit"]:not([name])', { hasText: /Créer|Enregistrer les/ }).click();
    return outcome(before);
  };
  const outcome = async () => {
    await page.waitForFunction(() => location.search.includes("ok=") || document.querySelector("dialog[open]") || (document.querySelector('form [role="alert"]') && !document.querySelector('form button[type="submit"]:disabled')), null, { timeout: 30000 });
    await page.waitForTimeout(250);
    if (page.url().includes("ok=")) return { saved: true };
    if (await page.locator("dialog[open]").count()) return { warning: clean(await page.locator("dialog[open]").innerText()) };
    return { blocked: clean(await page.locator('form [role="alert"]').innerText()), vehicleError: clean((await page.locator("#vehicleId-error").allInnerTexts()).join(" ")) };
  };
  const fill = async ({ student, kind = "conduite", date, time, minutes = 120, instructor, vehicle }) => {
    if (student) await page.selectOption("#studentId", String(student));
    if (kind) await page.selectOption("#kind", kind);
    if (date) await page.fill("#date", date);
    if (time) await page.fill("#time", time);
    if (minutes) await page.selectOption("#duration", String(minutes));
    if (instructor) await page.selectOption("#instructorId", String(instructor));
    if (vehicle !== undefined) await page.selectOption("#vehicleId", vehicle ? String(vehicle) : "");
  };
  const book = async (v) => {
    await page.goto(`${BASE}/agenda/nouveau`, { waitUntil: "networkidle" });
    await fill(v);
    return submit();
  };
  const D = day(20);

  // --- Overlaps ---------------------------------------------------------------
  let r = await book({ student: S.mehdi, date: D, time: "09:00", instructor: I.jean, vehicle: V["249"] });
  const base = last();
  check("base session saved", r.saved);
  let n = count();
  r = await book({ student: S.lea, date: D, time: "10:00", instructor: I.jean, vehicle: V["261"] });
  check("instructor overlap blocked, session named", r.blocked?.includes(`Moniteur déjà pris : leçon de conduite du ${fr(D)}, 09:00 – 11:00, Mehdi Gharbi avec Jean Perrin (Peugeot 208).`), r.blocked ?? JSON.stringify(r));
  r = await book({ student: S.mehdi, date: D, time: "10:00", instructor: I.karim });
  check("candidate overlap blocked", r.blocked?.includes("Étudiant déjà pris : leçon de conduite du"), r.blocked ?? JSON.stringify(r));
  r = await book({ student: S.lea, date: D, time: "08:00", instructor: I.karim, vehicle: V["249"] });
  check("vehicle overlap blocked", r.blocked?.includes("Véhicule déjà pris : leçon de conduite du"), r.blocked ?? JSON.stringify(r));
  r = await book({ student: S.mehdi, date: D, time: "09:30", minutes: 30, instructor: I.jean, vehicle: V["249"] });
  check("all three named together", r.blocked?.includes("Étudiant, moniteur et véhicule déjà pris"), r.blocked ?? JSON.stringify(r));
  check("nothing saved by the 4 blocked attempts", count() === n);
  r = await book({ student: S.lea, date: D, time: "11:00", instructor: I.jean, vehicle: V["249"] });
  const leaId = last().id;
  check("back-to-back after (11:00) saved", r.saved, JSON.stringify(r));
  r = await book({ student: S.ines, date: D, time: "08:00", minutes: 60, instructor: I.jean, vehicle: V["249"] });
  check("back-to-back before (08:00–09:00) saved", r.saved, JSON.stringify(r));

  // --- Editing ----------------------------------------------------------------
  await page.goto(`${BASE}/agenda/${leaId}`, { waitUntil: "networkidle" });
  r = await submit();
  check("edit without changes: no conflict with itself", r.saved, JSON.stringify(r));
  await page.goto(`${BASE}/agenda/${leaId}`, { waitUntil: "networkidle" });
  await page.fill("#time", "11:30");
  r = await submit();
  const moved = db.prepare("SELECT starts_at s FROM appointments WHERE id=?").get(leaId).s;
  check("edit to an overlapping time of its own saved", r.saved && moved.includes("T10:30"), moved);
  await page.goto(`${BASE}/agenda/${leaId}`, { waitUntil: "networkidle" });
  await page.fill("#time", "10:30");
  r = await submit();
  check("edit into another session is blocked", r.blocked?.includes("Mehdi Gharbi"), r.blocked ?? JSON.stringify(r));

  // --- Cancelled --------------------------------------------------------------
  page.on("dialog", (d) => d.accept());
  await page.goto(`${BASE}/agenda?date=${D}`, { waitUntil: "networkidle" });
  const row = page.locator("li", { hasText: "Mehdi Gharbi" }).last();
  await row.getByRole("button", { name: /annuler/i }).click();
  await page.waitForTimeout(1500);
  check("session cancelled from the agenda", db.prepare("SELECT status s FROM appointments WHERE id=?").get(base.id).s === "annule");
  r = await book({ student: S.mehdi, date: D, time: "09:00", instructor: I.jean, vehicle: V["249"] });
  check("cancelled session no longer blocks its slot", r.saved, JSON.stringify(r));

  // --- Group Code class ---------------------------------------------------------
  for (const s of ["mehdi", "youssef", "thomas"]) {
    r = await book({ student: S[s], kind: "code", date: D, time: "17:00", instructor: I.karim });
    check(`shared Code class: ${s} saved, no vehicle`, r.saved && last().vehicle_id === null, JSON.stringify(r));
  }
  r = await book({ student: S.mehdi, kind: "code", date: D, time: "17:00", instructor: I.karim });
  check("same candidate twice in the class is blocked", r.blocked?.includes("Mehdi Gharbi"), r.blocked ?? JSON.stringify(r));
  r = await book({ student: S.lea, kind: "code", date: D, time: "18:00", instructor: I.karim });
  check("a different Code class overlapping it is blocked", r.blocked?.includes("Moniteur déjà pris : séance de code"), r.blocked ?? JSON.stringify(r));
  r = await book({ student: S.lea, date: D, time: "17:00", instructor: I.karim, vehicle: V["249"] });
  check("a driving lesson during the class is blocked", r.blocked?.includes("séance de code"), r.blocked ?? JSON.stringify(r));

  // --- Automatic vehicle ---------------------------------------------------------
  const A = day(5);
  r = await book({ student: S.mehdi, date: A, time: "14:00", instructor: I.jean });
  check("auto: first free vehicle is 249", r.saved && last().serie === "249", `${last().serie}`);
  r = await book({ student: S.youssef, date: A, time: "15:00", instructor: I.karim });
  check("auto: 249 busy, 252 uninsured that day → 261, no warning", r.saved && last().serie === "261", `${last().serie} ${JSON.stringify(r)}`);

  // --- Expired documents ----------------------------------------------------------
  n = count();
  r = await book({ student: S.yasmine, date: D, time: "09:00", instructor: I.karim });
  check("auto: only vehicles with expired documents left → warning", Boolean(r.warning?.includes("Kia Rio") && r.warning.includes(`Assurance : expire le ${fr(day(0))}`)), r.warning ?? JSON.stringify(r));
  await page.locator("dialog[open] button", { hasText: "Annuler" }).click();
  await page.waitForTimeout(300);
  check("cancel: nothing saved, form kept", count() === n && (await page.locator("dialog[open]").count()) === 0 && (await page.inputValue("#studentId")) === String(S.yasmine) && (await page.inputValue("#date")) === D);
  r = await submit();
  check("submitting again warns again", Boolean(r.warning));
  await page.locator("dialog[open] button", { hasText: "Enregistrer quand même" }).click();
  await page.waitForURL(/ok=/, { timeout: 30000 });
  check("confirm: saved on 252", count() === n + 1 && last().serie === "252" && last().student_id === S.yasmine);

  r = await book({ student: S.lea, date: day(10), time: "14:00", instructor: I.karim, vehicle: V["261"] });
  check("session on the expiry day itself: no warning", r.saved, JSON.stringify(r));
  r = await book({ student: S.lea, date: day(11), time: "14:00", instructor: I.karim, vehicle: V["261"] });
  check("session the day after: Visite Technique warning", Boolean(r.warning?.includes(`Visite Technique : expire le ${fr(day(10))}`)), r.warning ?? JSON.stringify(r));
  db.prepare("UPDATE vehicles SET assurance_date_expiration = ? WHERE id = ?").run(day(-3), V["261"]);
  await page.locator("dialog[open] button", { hasText: "Enregistrer quand même" }).click();
  await page.waitForFunction(() => document.querySelector("dialog[open]")?.textContent.includes("Assurance"), null, { timeout: 15000 });
  check("documents changed since the warning: asks again, lists both", clean(await page.locator("dialog[open]").innerText()).includes(`Assurance : a expiré le ${fr(day(-3))}`), clean(await page.locator("dialog[open]").innerText()));
  await page.keyboard.press("Escape");
  db.prepare("UPDATE vehicles SET assurance_date_expiration = ? WHERE id = ?").run(day(31), V["261"]);
  r = await book({ student: S.hatem, kind: "conduite", date: day(25), time: "09:00", instructor: I.karim });
  check("insurance not recorded: no warning", r.saved && last().serie === "238", JSON.stringify(r));

  // --- No vehicle left ------------------------------------------------------------
  const D2 = day(25);
  const ins = db.prepare("INSERT INTO appointments (student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, created_at, updated_at) VALUES (?, NULL, ?, 'conduite', ?, ?, ?, ?)");
  const now = new Date().toISOString();
  for (const [s, v] of [["thomas", "249"], ["ines", "252"], ["yasmine", "261"]]) ins.run(S[s], V[v], `${D2}T13:00:00.000Z`, `${D2}T15:00:00.000Z`, now, now);
  r = await book({ student: S.lea, date: D2, time: "14:30", instructor: I.karim });
  check("no free vehicle: says so and names the 3 sessions", r.vehicleError.includes("Aucun véhicule Tourisme B") && (r.blocked.match(/Véhicule déjà pris/g) ?? []).length === 3, `${r.blocked} / ${r.vehicleError}`);

  // --- Payroll question 2: what the only hours figure does with a group class -------
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const hours = async () => { await g.page.goto(`${BASE}/gerant`, { waitUntil: "networkidle" }); return clean(await g.page.locator("figure li", { hasText: "Karim Belhadj" }).innerText()); };
  const before = await hours();
  for (const s of ["mehdi", "youssef", "thomas"]) {
    r = await book({ student: S[s], kind: "code", date: day(1), time: "19:00", instructor: I.karim });
    if (!r.saved) console.log("  could not save", s, JSON.stringify(r));
  }
  console.log(`INFO  Karim's week before one 2 h class with 3 candidates: ${before}\nINFO  after: ${await hours()}`);

  // --- Every view -------------------------------------------------------------------
  errors.length = 0; g.errors.length = 0;
  for (const p of ["/gerant", "/agenda", `/agenda?date=${D}`, "/agenda/nouveau", `/agenda/${leaId}`, "/etudiants", `/etudiants/${S.lea}`, "/vehicules"]) {
    const res = await g.page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
    check(`view ${p}`, res.status() === 200 && g.errors.length === 0, g.errors.join(" | ").slice(0, 300));
  }
  for (const [espace, email, paths] of [["moniteur", "karim.belhadj@anis.local", ["/planning", `/planning?semaine=${D}`, "/etudiants"]], ["etudiant", "thomas.martin@anis.local", ["/etudiant", "/etudiant/rendez-vous"]]]) {
    const s = await loginAs(browser, espace, email);
    for (const p of paths) {
      const res = await s.page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
      check(`${espace} ${p}`, res.status() === 200 && s.errors.length === 0, s.errors.join(" | ").slice(0, 300));
    }
  }
  check("no console errors while booking", errors.length === 0, errors.join(" | ").slice(0, 300));
} finally {
  await browser.close();
}
