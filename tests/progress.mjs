// Student progress: Code tests, documents received, required hours, and who may record them.
import { BASE, check, clean, day, db, isAction, launch, loginAs, replayHeaders, uid } from "./lib.mjs";

const one = (sql, ...args) => db.prepare(sql).get(...args);
const tests = (id) => db.prepare("SELECT * FROM code_tests WHERE student_id = ? ORDER BY id").all(id);
const papers = (id) => db.prepare("SELECT document, received_on FROM student_documents WHERE student_id = ? ORDER BY document").all(id).map((d) => `${d.document} ${d.received_on}`).join(",");
const counted = (id) => one("SELECT documents_validated n FROM student_profiles WHERE user_id = ?", id).n;
const fr = (key) => key.split("-").reverse().join("/");
const thomas = uid("thomas.martin"), yasmine = one("SELECT id FROM users WHERE first_name = 'Yasmine'").id, mehdi = uid("mehdi.gharbi");
const jean = uid("jean.perrin"), karim = uid("karim.belhadj");

const browser = await launch();
try {
  const go = (p, path) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const settle = async (p) => { await p.waitForLoadState("networkidle"); await p.waitForTimeout(250); };
  const sent = async (p, click) => { await Promise.all([p.waitForResponse((r) => isAction(r.request()), { timeout: 30000 }).then((r) => r.finished()), click()]); await settle(p); };
  const s = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const e = await loginAs(browser, "etudiant", "thomas.martin@anis.local");
  const { page } = s;
  const card = async (title, p = page) => clean(await p.locator("section", { has: p.getByRole("heading", { name: title, exact: true }) }).first().innerText());
  const row = async (name) => { await go(page, "/etudiants"); return clean(await page.locator("tbody tr", { hasText: name }).innerText()); };
  const average = async () => { await go(g.page, "/gerant"); return clean(await g.page.locator("p", { hasText: /^Score code moyen$/i }).first().locator("xpath=../..").innerText()).match(/(\d+) %/)?.[1]; };
  const dashboard = async () => { await go(e.page, "/etudiant"); return clean(await e.page.locator("main").innerText()); };

  const openTest = async (p = page) => { await p.getByRole("button", { name: "Ajouter un test" }).click(); await p.locator("#codeTestModal[open]").waitFor(); };
  const submitTest = (p = page) => sent(p, () => p.locator("#codeTestModal form > div button[type=submit]").click());
  const addTest = async (correct, date, p = page) => { await openTest(p); await p.fill("#bonnesReponses", correct); if (date) await p.fill("#date", date); await submitTest(p); };
  const error = (id, p = page) => p.locator(`#${id}-error`).innerText().catch(() => null);

  // --- What the demo starts with -------------------------------------------------------
  await go(page, `/etudiants/${thomas}`);
  let t = await card("Progression");
  check("Code: average of the last 4 tests (23, 24, 25, 26 out of 30 → 82 %)", t.includes("Code 82 %") && t.includes("Moyenne des 4 derniers tests") && t.includes("26/30 · 87 %"), t);
  check("practice: 6 h out of 20 h", t.includes("Pratique 6 h / 20 h"), t.slice(0, 160));
  t = await card("Documents");
  check("documents: 3 out of 4, the missing one named", t.includes("3/4 reçus") && t.includes("Demande de permis signée Manquant") && t.includes(`Copie de la CIN Reçu le ${fr(day(-60))}`), t);
  const averageBefore = await average();

  // --- Code tests ------------------------------------------------------------------------
  await openTest();
  await submitTest();
  check("empty test refused", (await error("bonnesReponses")) === "Un nombre entre 0 et 30." && tests(thomas).length === 4);
  for (const bad of ["31", "-1", "ab", "2,"]) {
    await page.fill("#bonnesReponses", bad);
    await submitTest();
    check(`"${bad}" correct answers refused`, Boolean(await error("bonnesReponses")) && tests(thomas).length === 4);
  }
  await page.fill("#bonnesReponses", "24");
  await page.fill("#date", day(1));
  await submitTest();
  check("date in the future refused", (await error("date")) === "Cette date est dans le futur." && (await page.inputValue("#bonnesReponses")) === "24" && tests(thomas).length === 4);
  await page.fill("#date", day(0));
  await submitTest();
  let last = tests(thomas).at(-1);
  check("24 out of 30 saved as 80 %, with who and when", last.correct_answers === 24 && last.score === 80 && last.recorded_by === uid("secretariat") && last.taken_at.startsWith(day(0)), JSON.stringify(last));
  t = await card("Progression");
  check("file: 24/30 · 80 %, average of 80, 83, 87 and 80 = 83 %", t.includes(`24/30 · 80 % ${fr(day(0))} · Sarra Mansouri`) && t.includes("Code 83 %") && t.includes("1 test plus ancien"), t);
  check("confirmation shown", (await page.locator("main").innerText()).includes("Test de code enregistré."));
  t = await row("Thomas");
  check("students list: 83 %, last test 80 %", t.includes("83 % test 80 %"), t);
  t = await dashboard();
  check("student sees it: 83 % and the new score", t.includes("83%") && clean(await e.page.locator('ol[aria-label="Scores des derniers tests"]').innerText()).startsWith("80 % 83 % 87 % 80 %"), t.slice(0, 400));

  await go(page, `/etudiants/${thomas}`);
  await addTest("24");
  const twice = page.locator("#testCheck[open]");
  check("same test entered twice: asked first", clean(await twice.innerText()).includes("semble déjà enregistré") && tests(thomas).length === 5);
  await twice.locator("button", { hasText: "Annuler" }).click();
  check("going back keeps what was typed", (await page.inputValue("#bonnesReponses")) === "24");
  await submitTest();
  await sent(page, () => twice.locator("button[type=submit]").click());
  check("saved when confirmed", tests(thomas).length === 6);
  await addTest("5", day(-50));
  t = await card("Progression");
  check("older test entered later: kept by date, average unchanged (83, 87, 80, 80)", tests(thomas).length === 7 && t.includes("Code 83 %"), t.slice(0, 60));

  // --- Cancelling ----------------------------------------------------------------------------
  const cancel = () => page.locator('button[aria-label^="Annuler le test : 24/30 · 80 %"]').first().click();
  await addTest("0");
  check("0 out of 30 is a real score", tests(thomas).at(-1).score === 0 && (await card("Progression")).includes("Code 62 %"), (await card("Progression")).slice(0, 60));
  await page.getByRole("button", { name: /^Annuler le test : 0\/30/ }).click();
  const submitCancel = () => sent(page, () => page.locator("#cancelTestModal button[type=submit]").click());
  await submitCancel();
  check("cancelling needs a reason", (await error("reason")) === "Indiquez le motif de l'annulation." && tests(thomas).every((x) => !x.cancelled_at));
  await page.fill("#reason", "Mauvais étudiant");
  await submitCancel();
  t = await card("Progression");
  check("cancelled: kept with its reason, no longer counted", tests(thomas).at(-1).cancelled_by === uid("secretariat") && t.includes("Motif : Mauvais étudiant (Sarra Mansouri") && t.includes("Code 83 %"), t);
  t = await row("Thomas");
  check("students list ignores the cancelled test", t.includes("83 % test 80 %"), t);
  check("student doesn't see the cancelled test", !clean(await (await dashboard(), e.page.locator('ol[aria-label="Scores des derniers tests"]')).innerText()).includes(" 0 %"));
  // The 8 last tests: Thomas goes from 87 to 80, so 644/8 becomes 637/8.
  check("gérant's average Code score: last valid test of each student", averageBefore === "81" && (await average()) === "80", `${averageBefore} → ${await average()}`);

  // --- Code exam passed ----------------------------------------------------------------------------
  await go(page, `/etudiants/${yasmine}`);
  t = await card("Progression");
  check("Code exam passed: 100 %", t.includes("Code 100 %") && t.includes("Examen du code réussi"), t.slice(0, 120));
  await addTest("10");
  check("a later test doesn't lower it", (await card("Progression")).includes("Code 100 %") && (await row("Yasmine")).includes("100 % test 33 %"));

  // --- Tests from before correct answers were asked --------------------------------------------------
  db.prepare("UPDATE code_tests SET correct_answers = NULL, recorded_by = NULL WHERE student_id = ?").run(mehdi);
  await go(page, `/etudiants/${mehdi}`);
  t = await card("Progression");
  check("older percentage-only tests still shown and counted", t.includes("60 %") && !t.includes("/30") && t.includes("Code 59 %") && t.includes("Moyenne des 2 derniers tests"), t);

  // --- Documents ------------------------------------------------------------------------------------------
  const openDocs = async (p = page) => { await p.getByRole("button", { name: "Mettre à jour" }).click(); await p.locator("#documentsModal[open]").waitFor(); };
  const saveDocs = (p = page) => sent(p, () => p.locator("#documentsModal button[type=submit]").click());
  const box = (d, p = page) => p.locator(`input[name="recu_${d}"]`);
  await go(page, `/etudiants/${thomas}`);
  await openDocs();
  check("form shows what is already received", (await page.locator('#documentsModal input[type="checkbox"]:checked').count()) === 3 && (await page.inputValue("#date_cin")) === day(-60));
  await box("demande").check();
  check("ticking a document proposes today's date", (await page.inputValue("#date_demande")) === day(0));
  await page.fill("#date_demande", day(2));
  await saveDocs();
  check("received in the future refused", (await error("date_demande")) === "Cette date est dans le futur." && counted(thomas) === 3);
  await page.fill("#date_demande", day(-1));
  await saveDocs();
  t = await card("Documents");
  check("4th document saved with its date", counted(thomas) === 4 && papers(thomas).includes(`demande ${day(-1)}`) && t.includes("4/4 reçus") && t.includes(`Demande de permis signée Reçu le ${fr(day(-1))}`) && !t.includes("Manquant"), t);
  check("untouched documents keep who recorded them", one("SELECT created_at c FROM student_documents WHERE student_id = ? AND document = 'cin'", thomas).c.startsWith(day(-60)));
  check("student sees 4/4", (await dashboard()).includes("4/4 validés"));
  await openDocs();
  await box("photos").uncheck();
  await saveDocs();
  check("unticked by mistake: can be taken back", counted(thomas) === 3 && !papers(thomas).includes("photos") && (await card("Documents")).includes("Photos d'identité Manquant"));

  // Two people on the same file: nobody's tick is lost.
  await go(g.page, `/etudiants/${thomas}`);
  await openDocs();
  await openDocs(g.page);
  await box("photos", g.page).check();
  await saveDocs(g.page);
  await page.fill("#date_cin", day(-59));
  await saveDocs();
  check("both changes kept when two people save", counted(thomas) === 4 && papers(thomas).includes(`photos ${day(0)}`) && papers(thomas).includes(`cin ${day(-59)}`), papers(thomas));

  // A count saved before the list existed.
  db.prepare("DELETE FROM student_documents WHERE student_id = ?").run(mehdi);
  await go(page, `/etudiants/${mehdi}`);
  t = await card("Documents");
  check("older count kept, and the office asked to say which ones", t.includes("2/4 reçus") && t.includes("2 documents ont été comptés avant cette liste") && t.includes("À préciser") && !t.includes("Manquant"), t);
  await openDocs();
  await saveDocs();
  check("saving without ticking anything keeps the count", counted(mehdi) === 2);
  await openDocs();
  for (const d of ["cin", "photos", "certificat_medical"]) await box(d).check();
  await saveDocs();
  t = await card("Documents");
  check("list filled in: it replaces the old count", counted(mehdi) === 3 && t.includes("3/4 reçus") && !t.includes("avant cette liste"), t);

  // --- Required hours -------------------------------------------------------------------------------------------
  await go(page, `/etudiants/${thomas}/modifier`);
  check("edit form shows the required hours", (await page.inputValue("#hoursRequired")) === "20");
  const saveFile = () => sent(page, () => page.locator("main form button[type=submit]").click());
  for (const bad of ["", "0", "301", "12,"]) {
    await page.fill("#hoursRequired", bad);
    await saveFile();
    check(`"${bad}" hours refused`, Boolean(await error("hoursRequired")) && one("SELECT hours_required h FROM student_profiles WHERE user_id = ?", thomas).h === 20);
  }
  await page.fill("#hoursRequired", "24");
  await saveFile();
  await page.waitForURL(/ok=modifie/);
  check("24 h saved: 6 h / 24 h in the file", (await card("Progression")).includes("6 h / 24 h"));
  check("and in the list and the student's space (25 %)", (await row("Thomas")).includes("6 h / 24 h") && /6 h \/ 24 h/.test(t = await dashboard()) && t.includes("25%"), t.slice(0, 300));
  await go(page, "/etudiants/nouveau");
  check("new student: 20 h proposed", (await page.inputValue("#hoursRequired")) === "20");
  for (const [k, v] of Object.entries({ firstName: "Rania", lastName: "Trabelsi", forfait: "900", hoursRequired: "30" })) await page.fill(`#${k}`, v);
  await saveFile();
  await page.waitForURL(/ok=cree/);
  const rania = one("SELECT user_id id, hours_required h FROM student_profiles ORDER BY user_id DESC LIMIT 1");
  t = await card("Progression");
  check("new student: 30 h, nothing recorded yet", rania.h === 30 && t.includes("0 h / 30 h") && t.includes("Code 0 %") && t.includes("Aucun test enregistré") && (await card("Documents")).includes("0/4 reçus"), t);

  // --- Instructor ---------------------------------------------------------------------------------------------------
  const teaches = (i, st) => Boolean(one("SELECT 1 x FROM appointments WHERE instructor_id = ? AND student_id = ?", i, st));
  check("demo: Jean teaches Thomas, nobody teaches the new student yet", teaches(jean, thomas) && !teaches(jean, rania.id) && !teaches(karim, rania.id));
  const m = await loginAs(browser, "moniteur", "jean.perrin@anis.local");
  await go(m.page, `/etudiants/${thomas}`);
  t = clean(await m.page.locator("main").innerText());
  check("instructor: progress visible, no documents, finances or cancel button", t.includes("24/30 · 80 %") && !t.includes("Certificat médical") && !t.toUpperCase().includes("FINANCES") && (await m.page.locator('button[title="Annuler le test"]').count()) === 0, t.slice(0, 200));
  const n = tests(thomas).length;
  let cap = m.page.waitForRequest(isAction);
  await addTest("27", undefined, m.page);
  let req = await cap;
  last = tests(thomas).at(-1);
  check("instructor records a test for their student", tests(thomas).length === n + 1 && last.recorded_by === jean && last.score === 90 && (await card("Progression", m.page)).includes("Jean Perrin"));

  // Replays: the same requests for another student, or with another session.
  const swap = (body, from, to) => Buffer.from(body.toString("latin1").replace(new RegExp(`(name="[^"]*(?:studentId|id)"\r\n\r\n)${from}\r\n`), `$1${to}\r\n`), "latin1");
  const post = async (who, request, data = request.postDataBuffer()) => who.context.request.post(`${BASE}/etudiants/${thomas}`, { headers: await replayHeaders(request), data, maxRedirects: 0 });
  const forged = swap(req.postDataBuffer(), thomas, rania.id);
  check("forged request does name the other student", !forged.equals(req.postDataBuffer()));
  await post(m, req, forged);
  check("test for a student they don't teach: refused", tests(rania.id).length === 0);
  await post(s, req, forged);
  check("same request from the office: accepted", tests(rania.id).length === 1);
  db.prepare("UPDATE code_tests SET cancelled_at = taken_at, cancelled_by = ?, cancel_reason = 'x' WHERE id = ?").run(jean, last.id);
  await post(e, req);
  check("test sent by a student: refused", tests(thomas).length === n + 1);

  await go(page, `/etudiants/${thomas}`);
  await openDocs();
  await box("photos").uncheck();
  cap = page.waitForRequest(isAction);
  await saveDocs();
  req = await cap;
  await openDocs();
  await box("photos").check();
  await saveDocs();
  // The same form again, as it was: photos received before it, unticked in it.
  const replayDocs = async (who) => { await post(who, req); return papers(thomas).includes("photos"); };
  check("documents sent by an instructor: refused", await replayDocs(m));
  check("documents sent by a student: refused", await replayDocs(e));
  check("same request from the gérant: accepted", !(await replayDocs(g)) && counted(thomas) === 3);

  await go(page, `/etudiants/${thomas}`);
  await cancel();
  await page.fill("#reason", "Erreur");
  cap = page.waitForRequest(isAction);
  await submitCancel();
  req = await cap;
  const done = tests(thomas).findLast((x) => x.cancel_reason === "Erreur");
  db.prepare("UPDATE code_tests SET cancelled_at = NULL, cancelled_by = NULL, cancel_reason = NULL WHERE id = ?").run(done.id);
  const state = () => one("SELECT cancelled_at c FROM code_tests WHERE id = ?", done.id).c;
  await post(m, req);
  check("cancellation sent by an instructor: refused", state() === null);
  await post(g, req);
  check("same cancellation from the gérant: accepted", state() !== null);

  // --- Layout ------------------------------------------------------------------------------------------------------------
  for (const [p, path] of [[page, `/etudiants/${thomas}`], [m.page, `/etudiants/${thomas}`], [page, `/etudiants/${thomas}/modifier`], [page, "/etudiants"]]) {
    await p.setViewportSize({ width: 360, height: 780 });
    await go(p, path);
    check(`phone width ${path.replace(/\d+/, "[id]")}: no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
  }
  await go(page, `/etudiants/${thomas}`);
  for (const [open, id] of [[openTest, "codeTestModal"], [openDocs, "documentsModal"]]) {
    await open();
    check(`phone width ${id}: fits`, await page.locator(`#${id}`).evaluate((d) => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth));
    await page.keyboard.press("Escape");
    await page.locator(`#${id}`).waitFor({ state: "detached" });
  }
  const errs = [...s.errors, ...g.errors, ...e.errors, ...m.errors];
  check("no console errors", errs.length === 0, errs.slice(0, 4).join(" | "));
} finally {
  await browser.close();
}
