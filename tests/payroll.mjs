// Payroll: hours, rates, advances, carry-over, settlement, late sessions, cancellation, access.
// Replaces Karim's sessions with known ones. Dates match the test clock in run.mjs: 17 December 2037.
import { BASE, check, clean, day, db, isAction, launch, loginAs, replayHeaders, uid } from "./lib.mjs";

const K = uid("karim.belhadj"), J = uid("jean.perrin");
const ST = { a: uid("thomas.martin"), b: uid("lea.bernard"), c: uid("mehdi.gharbi") };
const car = (cat) => db.prepare("SELECT id FROM vehicles WHERE category = ? ORDER BY id").get(cat).id;
const today = day();

db.prepare("DELETE FROM appointments WHERE instructor_id = ?").run(K);
const add = (kind, start, minutes, cat, status = "effectue", student = ST.a) =>
  Number(db.prepare("INSERT INTO appointments (student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, status) VALUES (?,?,?,?,?,?,?)")
    .run(student, K, cat ? car(cat) : null, kind, start, new Date(Date.parse(start) + minutes * 60000).toISOString(), status).lastInsertRowid);
// October: 2 h B = 14
add("conduite", "2037-10-05T08:00:00.000Z", 120, "B");
// November: 3 h C = 24; 1 h 30 B = 10,5; one 2 h class with 3 students = 14 → 48,5. Exam, absence: 0.
add("conduite", "2037-11-03T08:00:00.000Z", 180, "C");
add("parc", "2037-11-04T08:00:00.000Z", 90, "B");
add("code", "2037-11-05T08:00:00.000Z", 120, null, "effectue", ST.a);
add("code", "2037-11-05T08:00:00.000Z", 120, null, "effectue", ST.b);
add("code", "2037-11-05T08:00:00.000Z", 120, null, "absent", ST.c);
add("examen_conduite", "2037-11-06T08:00:00.000Z", 60, "B");
add("conduite", "2037-11-07T08:00:00.000Z", 120, "B", "absent");
add("conduite", "2037-11-08T08:00:00.000Z", 120, "B", "annule");
const lateId = add("conduite", "2037-11-20T08:00:00.000Z", 60, "B", "planifie");
// 30 Nov 23:30 UTC is 1 December 00:30 in Tunis: December. 1 h B = 7; 2 h D = 16 → 23.
add("conduite", "2037-11-30T23:30:00.000Z", 60, "B");
add("conduite", "2037-12-02T08:00:00.000Z", 120, "D");

const settlements = () => db.prepare("SELECT * FROM payroll_settlements WHERE instructor_id = ? ORDER BY id").all(K);
const advances = () => db.prepare("SELECT * FROM instructor_advances ORDER BY id").all();

const browser = await launch();
try {
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const s = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const go = (p, path) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const card = (p) => p.locator("section", { has: p.getByRole("heading", { name: "Karim Belhadj" }) });
  const text = async (p) => clean(await card(p).innerText());
  const has = (t, ...parts) => parts.every((x) => t.includes(x));
  const closed = (p, id) => p.waitForFunction((i) => !document.getElementById(i), id, { timeout: 20000 });
  const tile = async (p, label) => clean(await p.locator("p", { hasText: new RegExp(`^${label}$`) }).first().locator("xpath=../..").innerText());

  // --- Hours and rates ---------------------------------------------------------------
  await go(g.page, "/moniteurs?mois=2037-10");
  let t = await text(g.page);
  check("October: 2 h × 7 = 14", has(t, "H. Conduite 2 h", "2 h × 7 DT 14,00 DT", "Net à payer 14,00 DT"), t);
  await go(g.page, "/moniteurs?mois=2037-11");
  t = await text(g.page);
  check("November hours: class counted once, exam/absence/cancelled left out", has(t, "H. Code 2 h", "H. Parc 1 h 30", "H. Conduite 3 h"), t);
  check("November pay: 3 h 30 × 7 + 3 h × 8 = 48,5", has(t, "3 h 30 × 7 DT 24,50 DT", "3 h × 8 DT 24,00 DT", "Salaire brut 48,50 DT"));
  check("session to validate announced, not counted", t.includes("1 séance passée reste à valider"));
  check("November waits for October", t.includes("Réglez d'abord la paie d'octobre 2037") && (await card(g.page).getByRole("button", { name: /Régler la paie/ }).count()) === 0);
  await go(g.page, "/moniteurs");
  t = await text(g.page);
  check("December: session at 00:30 local on the 1st counts here (7 + 16 = 23)", has(t, "Salaire brut 23,00 DT", "1 h × 7 DT", "2 h × 8 DT"), t);

  // --- Advances ------------------------------------------------------------------------
  await go(s.page, "/moniteurs?mois=2037-11");
  const advForm = s.page.locator("#advanceModal[open]");
  const openAdvance = async (p = s.page) => { await card(p).getByRole("button", { name: /^Avance/ }).click(); await p.locator("#advanceModal[open]").waitFor(); };
  const submitAdvance = async () => {
    await advForm.locator("button[type=submit]").click();
    await s.page.waitForFunction(() => !document.querySelector("#advanceModal") || (document.querySelector("#advanceModal [role=alert]") && !document.querySelector("#advanceModal button[type=submit]:disabled")), null, { timeout: 20000 });
    await s.page.waitForTimeout(150);
  };
  await openAdvance();
  for (const [montant, date] of [["", today], ["0", today], ["1.500", today], ["abc", today], ["50", "2037-12-31"]]) {
    await s.page.fill("#montant", montant);
    await s.page.fill("#date", date);
    await submitAdvance();
    check(`advance "${montant}" on ${date} refused`, (await advForm.locator("[aria-invalid=true]").count()) === 1 && advances().length === 0);
  }
  await s.page.fill("#montant", "100");
  await s.page.fill("#date", "2037-11-10");
  await submitAdvance();
  t = await text(s.page);
  check("advance of 100 saved and deducted: net 0, 51,5 carried over", advances().length === 1 && has(t, "Avances -100,00 DT", "Net à payer 0,00 DT", "reportées sur la prochaine paie 51,50 DT"), t);
  check("confirmation message", clean(await s.page.locator('main p[role="status"]').first().innerText()).includes("Karim Belhadj"));

  // --- Settlement ------------------------------------------------------------------------
  const settle = async (p) => {
    await card(p).getByRole("button", { name: /Régler la paie/ }).click();
    const m = p.locator("#settleModal[open]");
    await m.waitFor();
    return m;
  };
  const confirmSettle = async (p) => {
    await p.locator("#settleModal button[type=submit]").click();
    await p.waitForFunction(() => !document.querySelector("#settleModal") || document.querySelector("#settleModal [role=alert]"), null, { timeout: 20000 });
    await p.waitForTimeout(200);
  };
  await go(g.page, "/moniteurs?mois=2037-10");
  await settle(g.page);
  await confirmSettle(g.page);
  t = await text(g.page);
  check("October settled: 14, by the gérant", settlements().length === 1 && settlements()[0].net_millimes === 14000 && has(t, "RÉGLÉE", "Net payé 14,00 DT", "par Anis") || has(t, "Réglée", "Net payé 14,00 DT", "par Anis"), t);

  await go(s.page, "/moniteurs?mois=2037-11");
  let m = await settle(s.page);
  let mt = clean(await m.innerText());
  check("settle window: figures and the session still to validate", has(mt, "Salaire brut 48,50 DT", "Avances à déduire -100,00 DT", "Net à payer 0,00 DT", "51,50 DT", "1 séance à valider"), mt);

  // Two people at once: an advance recorded meanwhile, then the same month settled twice.
  db.prepare("INSERT INTO instructor_advances (instructor_id, amount_millimes, paid_on, recorded_by, created_at) VALUES (?, 5000, '2037-11-11', 1, '2037-11-11T09:00:00.000Z')").run(K);
  await confirmSettle(s.page);
  check("figures changed meanwhile: refused", clean(await s.page.locator("#settleModal [role=alert]").innerText()).includes("ont changé") && settlements().length === 1);
  db.prepare("DELETE FROM instructor_advances WHERE amount_millimes = 5000").run();
  await go(s.page, "/moniteurs?mois=2037-11");
  await go(g.page, "/moniteurs?mois=2037-11");
  await settle(s.page);
  await settle(g.page);
  await confirmSettle(s.page);
  await confirmSettle(g.page);
  check("same month settled twice: second refused", settlements().length === 2 && clean(await g.page.locator("#settleModal [role=alert]").innerText()).includes("déjà réglée"));
  const nov = () => JSON.stringify([settlements()[1], db.prepare("SELECT * FROM payroll_lines WHERE settlement_id = ? ORDER BY id").all(settlements()[1].id)]);
  const novBefore = nov();
  check("November recorded: gross, advances, net, carry and 3 sessions with their rates", (() => { const r = settlements()[1]; const l = db.prepare("SELECT minutes, rate_millimes FROM payroll_lines WHERE settlement_id = ? ORDER BY starts_at").all(r.id); return r.gross_millimes === 48500 && r.advances_millimes === 100000 && r.net_millimes === 0 && r.carried_out_millimes === 51500 && l.map((x) => `${x.minutes}x${x.rate_millimes}`).join() === "180x8000,90x7000,120x7000"; })());

  await go(g.page, "/moniteurs");
  t = await text(g.page);
  check("December: 51,5 brought forward, 28,5 carried on", has(t, "reportées de la paie précédente -51,50 DT", "Net à payer 0,00 DT", "prochaine paie 28,50 DT"), t);

  // --- After the settlement -------------------------------------------------------------
  const k = await loginAs(browser, "moniteur", "karim.belhadj@anis.local");
  const item = k.page.locator("form", { has: k.page.locator(`input[name=id][value="${lateId}"]`) });
  await item.locator("button[type=submit]").click();
  for (let i = 0; i < 40 && db.prepare("SELECT status FROM appointments WHERE id = ?").get(lateId).status !== "effectue"; i++) await k.page.waitForTimeout(250);
  await go(g.page, "/moniteurs");
  t = await text(g.page);
  check("November session validated later: in December, shown separately", has(t, "Salaire brut 30,00 DT", "dont séances de mois déjà réglés (1 h) 7,00 DT"), t);
  await card(g.page).locator("summary", { hasText: "Séances à payer" }).click();
  check("the late session says why", (await text(g.page)).includes("validée après la paie de novembre 2037"));
  // Second student of the settled class validated late: the class is already paid.
  db.prepare("UPDATE appointments SET status = 'effectue' WHERE kind = 'code' AND instructor_id = ? AND student_id = ?").run(K, ST.c);
  await go(g.page, "/moniteurs");
  check("a class already paid isn't paid again", (await text(g.page)).includes("Salaire brut 30,00 DT"));
  await openAdvance(g.page);
  await g.page.fill("#montant", "10,500");
  await g.page.fill("#date", "2037-11-28");
  await g.page.locator("#advanceModal button[type=submit]").click();
  await closed(g.page, "advanceModal");
  t = await text(g.page);
  check("advance dated in the settled month: deducted in December", has(t, "Avances -10,50 DT", "28/11/2037") || t.includes("Avances -10,50 DT"), t);
  check("November settlement unchanged", nov() === novBefore);
  await go(g.page, "/moniteurs?mois=2037-11");
  t = await text(g.page);
  check("November page unchanged: 48,5 gross, 100 advance", has(t, "Salaire brut 48,50 DT", "Avances -100,00 DT", "Net payé 0,00 DT"), t);
  check("advance already deducted: no cancel button", (await card(g.page).locator('button[title="Annuler l\'avance"]').count()) === 0);

  // --- Cancel an advance -----------------------------------------------------------------
  await go(g.page, "/moniteurs");
  await card(g.page).locator("summary", { hasText: "Avances" }).click();
  await card(g.page).locator('button[title="Annuler l\'avance"]').click();
  await g.page.locator("#cancelAdvanceModal button[type=submit]").click();
  await g.page.locator("#reason-error").waitFor();
  check("cancelling needs a reason", advances().every((a) => !a.cancelled_at));
  await g.page.fill("#reason", "Mauvais moniteur");
  await g.page.locator("#cancelAdvanceModal button[type=submit]").click();
  await closed(g.page, "cancelAdvanceModal");
  check("advance cancelled, kept with its reason", advances().at(-1).cancel_reason === "Mauvais moniteur" && !(await text(g.page)).includes("-10,50 DT"));

  // --- Settle December, cancel, settle again ------------------------------------------------
  m = await settle(g.page);
  check("month in progress announced", clean(await m.innerText()).includes("Le mois n'est pas terminé"));
  await confirmSettle(g.page);
  check("December settled: 30 − 51,5 → net 0, 21,5 carried", settlements().at(-1).net_millimes === 0 && settlements().at(-1).carried_out_millimes === 21500);
  await go(g.page, "/moniteurs?mois=2037-11");
  check("only the latest settlement can be cancelled", (await card(g.page).getByRole("button", { name: /Annuler le règlement/ }).count()) === 0);
  await go(g.page, "/moniteurs");
  await card(g.page).getByRole("button", { name: /Annuler le règlement/ }).click();
  await g.page.fill("#reason", "Réglée trop tôt");
  await g.page.locator("#cancelSettlementModal button[type=submit]").click();
  await closed(g.page, "cancelSettlementModal");
  t = await text(g.page);
  check("settlement cancelled: December payable again, same figures", has(t, "Salaire brut 30,00 DT", "-51,50 DT") && settlements().at(-1).cancel_reason === "Réglée trop tôt", t);
  await settle(g.page);
  await confirmSettle(g.page);
  check("settled again: cancelled one kept, one active per month", settlements().filter((x) => x.month === "2037-12").length === 2 && settlements().filter((x) => x.month === "2037-12" && !x.cancelled_at).length === 1);
  const history = clean(await g.page.locator("section", { has: g.page.getByRole("heading", { name: "Paies réglées" }) }).innerText());
  check("history shows all four, cancelled one with its reason", (history.match(/Karim Belhadj/g) ?? []).length === 4 && history.includes("Motif : Réglée trop tôt"), history);

  // --- Charges ------------------------------------------------------------------------------
  const insurance = db.prepare("SELECT COALESCE(SUM(assurance_montant_annuel_millimes),0) t FROM vehicles WHERE active=1").get().t / 1000;
  const jean = db.prepare("SELECT a.starts_at s, a.ends_at e, v.category c FROM appointments a JOIN vehicles v ON v.id=a.vehicle_id WHERE a.instructor_id=? AND a.status='effectue' AND a.kind IN ('parc','conduite')").all(J)
    .reduce((sum, r) => sum + ((Date.parse(r.e) - Date.parse(r.s)) / 3600000) * (["C", "CE", "D"].includes(r.c) ? 8 : 7), 0);
  const expected = insurance + jean + 14 + 48.5 + 30;
  const shown = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(expected).replace(/\s/g, " ");
  await go(g.page, "/gerant");
  t = await tile(g.page, "Charges");
  check(`Charges = insurance ${insurance} + gross pay of the year ${jean + 92.5}`, t.includes(`${shown} DT`), t);
  await go(g.page, "/paiements");
  check("same Charges on Paiements", (await tile(g.page, "Charges")).includes(`${shown} DT`));

  // --- Instructor's own view and access -----------------------------------------------------------
  await go(k.page, "/ma-paie");
  t = clean(await k.page.locator("main").innerText());
  check("instructor sees their own month", has(t, "Salaire brut 30,00 DT", "Net payé 0,00 DT") && !t.includes("Jean"), t);
  check("instructor's page is read-only", (await k.page.locator("main button").count()) === 0);
  const j = await loginAs(browser, "moniteur", "jean.perrin@anis.local");
  await go(j.page, "/ma-paie?mois=2037-11");
  t = clean(await j.page.locator("main").innerText());
  check("another instructor sees none of it", !t.includes("Karim") && t.includes("Aucune paie réglée") && t.includes("Salaire brut 42,00 DT"), t);
  await go(k.page, "/moniteurs");
  check("instructor can't open /moniteurs", !new URL(k.page.url()).pathname.startsWith("/moniteurs"), k.page.url());
  const e = await loginAs(browser, "etudiant", "thomas.martin@anis.local");
  for (const path of ["/moniteurs", "/ma-paie"]) {
    await go(e.page, path);
    check(`student can't open ${path}`, !new URL(e.page.url()).pathname.startsWith(path), e.page.url());
  }

  // The secrétariat's own request, sent again with the other sessions.
  await go(s.page, "/moniteurs");
  const before = advances().length;
  const captured = s.page.waitForRequest(isAction);
  await s.page.locator("section", { has: s.page.getByRole("heading", { name: "Jean Perrin" }) }).getByRole("button", { name: /^Avance/ }).click();
  await s.page.fill("#montant", "20");
  await s.page.locator("#advanceModal button[type=submit]").click();
  const req = await captured;
  await closed(s.page, "advanceModal");
  check("advance saved by the secrétariat", advances().length === before + 1);
  const headers = await replayHeaders(req);
  for (const [who, context, expected] of [["the gérant", g.context, 1], ["an instructor", k.context, 0], ["a student", e.context, 0]]) {
    const n = advances().length;
    await context.request.post(`${BASE}/moniteurs`, { headers, data: req.postDataBuffer(), maxRedirects: 0 });
    check(`same request sent by ${who}: ${expected} saved`, advances().length - n === expected);
  }

  // --- Layout -------------------------------------------------------------------------------------------
  for (const [p, path, name] of [[s.page, "/moniteurs", "office"], [k.page, "/ma-paie", "instructor"]]) {
    await p.setViewportSize({ width: 360, height: 780 });
    await go(p, path);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const cut = await p.evaluate(() => [...document.querySelectorAll("main p, main dd, main dt, main h2, main button")].filter((e) => { const b = e.closest("section, div.rounded-2xl"); return b && e.offsetWidth && !e.closest(".sr-only") && e.scrollWidth > e.clientWidth + 1 || (b && e.getBoundingClientRect().right > b.getBoundingClientRect().right); }).map((e) => e.innerText.slice(0, 30)));
    check(`phone width, ${name}: no text cut off`, cut.length === 0, cut.join(" | "));
    check(`phone width, ${name}: no sideways scroll`, over <= 0, `${over}px`);
  }
  await go(g.page, "/moniteurs?mois=2038-05");
  check("future month falls back to the current one", clean(await g.page.locator("main").innerText()).includes("décembre 2037"));
  await go(g.page, "/moniteurs?mois=abc");
  check("invalid month falls back to the current one", clean(await g.page.locator("main").innerText()).includes("décembre 2037"));
  const errs = [...g.errors, ...s.errors, ...k.errors, ...j.errors, ...e.errors];
  check("no console errors", errs.length === 0, errs.slice(0, 5).join(" | "));
} finally {
  await browser.close();
}
