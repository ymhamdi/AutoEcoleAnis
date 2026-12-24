// New student (with and without a login), forfait correction, edit form, access.
import { BASE, check, clean, day, db, isAction, launch, loginAs, replayHeaders } from "./lib.mjs";

const one = (sql, ...a) => db.prepare(sql).get(...a);
const count = () => one("SELECT COUNT(*) n FROM users WHERE role='eleve'").n;
const lastStudent = () => one("SELECT u.*, p.license, p.cin, p.registered_at FROM users u JOIN student_profiles p ON p.user_id=u.id ORDER BY u.id DESC LIMIT 1");
const ledger = (id) => db.prepare("SELECT * FROM payments WHERE student_id=? ORDER BY id").all(id);
const tag = String(Date.now()).slice(-6);
const cin = (n) => `${n}${tag}0`.padEnd(8, "0").slice(0, 8);
const takenCin = one("SELECT cin FROM student_profiles WHERE cin IS NOT NULL LIMIT 1")?.cin;

const browser = await launch();
try {
  const s = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const { page } = s;
  const go = (p, path) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const main = async (p = page) => clean(await p.locator("main").innerText());
  const fill = async (v) => { for (const [k, x] of Object.entries(v)) k === "category" ? await page.selectOption("#category", x) : await page.fill(`#${k}`, x); };
  const answered = (p, click) => Promise.all([p.waitForResponse((r) => isAction(r.request()), { timeout: 30000 }).then((r) => r.finished()), click()]);
  const submit = async () => {
    await answered(page, () => page.getByRole("button", { name: "Inscrire l'étudiant" }).click());
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(250);
  };
  const invalid = () => page.locator('main form [aria-invalid="true"]').evaluateAll((els) => els.map((e) => e.id).join(","));

  // --- Validation --------------------------------------------------------------------
  await go(page, "/etudiants");
  await page.getByRole("link", { name: "Nouvel étudiant" }).click();
  await page.waitForURL("**/etudiants/nouveau");
  const n = count();
  await submit();
  check("empty form: first name, last name and forfait asked", (await invalid()) === "firstName,lastName,forfait", await invalid());
  check("no price suggested", (await page.inputValue("#forfait")) === "");
  const base = { firstName: "Amine", lastName: `Chaabane ${tag}`, cin: cin(1), phone: "54301928", category: "B", forfait: "850" };
  await fill(base);
  for (const [field, bad, good] of [["cin", "0984512", base.cin], ["phone", "123", base.phone], ["forfait", "1.500", "850"], ["forfait", "0", "850"], ["forfait", "abc", "850"], ["registeredAt", day(1), day(0)], ["email", "amine@", ""], ["email", "Gerant@anis.local", ""], ...(takenCin ? [["cin", takenCin, base.cin]] : [])]) {
    await page.fill(`#${field}`, bad);
    await submit();
    check(`${field} "${bad}" refused`, (await invalid()) === field, clean(await page.locator(`#${field}-error`).innerText().catch(() => "?")));
    await page.fill(`#${field}`, good);
  }
  check("typed values kept, nothing saved", (await page.inputValue("#lastName")) === base.lastName && count() === n);

  // --- Without a login -----------------------------------------------------------------
  await submit();
  const a = lastStudent();
  check("registered without e-mail, dossier opens", count() === n + 1 && page.url().endsWith(`/etudiants/${a.id}?ok=cree`), page.url());
  let t = await main();
  check("dossier: identity, forfait, no online access", ["Étudiant enregistré.", base.lastName, base.cin, "54 301 928", "Pas d'accès en ligne", "850DT", "Forfait permis B"].every((x) => t.includes(x)), t.slice(0, 500));
  check("internal address never shown", !(await page.content()).includes("sans-acces"));
  check("ledger: one charge of 850, dated and signed", (() => { const l = ledger(a.id); return l.length === 1 && l[0].amount_millimes === -850000 && l[0].recorded_by === one("SELECT id FROM users WHERE email='secretariat@anis.local'").id && l[0].receipt_number === null; })());
  const guest = await (await browser.newContext()).newPage();
  for (const pw of ["none", ""]) {
    await go(guest, "/login/etudiant");
    await guest.evaluate(() => document.querySelector("form").setAttribute("novalidate", ""));
    await guest.fill('input[name="email"]', a.email);
    await guest.fill('input[name="password"]', pw);
    await guest.click('button[type="submit"]');
    await guest.waitForTimeout(1200);
    check(`no login possible for them (password "${pw}")`, new URL(guest.url()).pathname.startsWith("/login"));
  }
  await go(page, "/paiements");
  check("listed in Paiements with 850 to pay", clean(await page.locator("li", { hasText: base.lastName }).first().innerText()).includes("Reste 850,00 DT"));

  // --- With a login ----------------------------------------------------------------------
  await go(page, "/etudiants/nouveau");
  const email = `salma.${tag}@example.com`;
  await fill({ firstName: "Salma", lastName: `Ben Ali ${tag}`, category: "D", forfait: "1500,500", registeredAt: day(-40), email: email.toUpperCase() });
  await submit();
  const b = lastStudent();
  t = await main();
  const password = clean(await page.locator("dd.font-mono").innerText());
  check("registered with e-mail: access shown once", count() === n + 2 && b.email === email && t.includes(email) && /^[a-z2-9]{5}-[a-z2-9]{5}$/.test(password) && t.includes("ne sera plus affiché"));
  check("the database keeps only a hash", b.password_hash.startsWith("scrypt$") && !JSON.stringify(b).includes(password));
  check("registration date in local time", b.registered_at === `${day(-40)}T11:00:00.000Z`, b.registered_at);
  check("forfait exact to the millime", ledger(b.id)[0].amount_millimes === -1500500 && ledger(b.id)[0].label === "Forfait permis D");
  await page.evaluate(() => { document.querySelector("dd.font-mono").textContent = "xxxxx-xxxxx"; });
  await page.getByRole("link", { name: "Ouvrir le dossier" }).click();
  await page.waitForURL(`**/etudiants/${b.id}`);
  await page.waitForLoadState("networkidle");
  t = await main();
  check("dossier shows the login e-mail, not the password", t.includes(email) && !t.includes(password));
  const st = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const sp = await st.newPage();
  await go(sp, "/login/etudiant");
  await sp.fill('input[name="email"]', email);
  await sp.fill('input[name="password"]', password);
  await Promise.all([sp.waitForURL((u) => u.pathname === "/etudiant", { timeout: 30000 }), sp.click('button[type="submit"]')]);
  await sp.waitForLoadState("networkidle");
  t = await main(sp);
  check("the student signs in and sees their balance", t.includes("-1 500,50 DT"), t.slice(0, 300));

  // --- Forfait correction ----------------------------------------------------------------------
  const forfait = page.locator("#forfaitModal[open]");
  const openForfait = async (p = page) => { await p.getByRole("button", { name: /^Modifier le forfait/ }).click(); await p.locator("#forfaitModal[open]").waitFor(); };
  const save = async (p = page) => {
    await answered(p, () => p.locator("#forfaitModal form > div button[type=submit]").click());
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(250);
  };
  await go(page, `/etudiants/${a.id}`);
  await openForfait();
  await save();
  check("amount and reason required", (await forfait.locator('[aria-invalid="true"]').count()) === 2);
  await page.fill("#forfait", "850");
  await page.fill("#reason", "Remise accordée");
  await save();
  check("same amount refused", (await page.locator("#forfait-error").innerText()).includes("déjà") && ledger(a.id).length === 1);
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  await go(g.page, `/etudiants/${a.id}`);
  await openForfait(g.page);
  await page.fill("#forfait", "800");
  await save();
  let l = ledger(a.id);
  check("850 → 800: old one cancelled with its reason, new one active", l.length === 2 && l[0].cancel_reason === "Remise accordée" && l[0].cancelled_by && l[1].amount_millimes === -800000 && !l[1].cancelled_at && l[1].paid_at === l[0].paid_at);
  t = await main();
  check("dossier: 800 to pay, old forfait still visible", t.includes("Reste à payer 800DT") && t.includes("Motif : Remise accordée") && t.includes("-850,00 DT"), t.slice(-400));
  check("only the active forfait can be changed", (await page.getByRole("button", { name: /^Modifier le forfait/ }).count()) === 1);
  await g.page.fill("#forfait", "700");
  await g.page.fill("#reason", "Autre remise");
  await save(g.page);
  check("changed by someone else meanwhile: refused", clean(await g.page.locator("#forfaitModal [role=alert]").innerText()).includes("entre-temps") && ledger(a.id).length === 2);

  await page.getByRole("button", { name: "Encaisser" }).click();
  await page.fill("#montant", "300");
  await page.locator("#quickPaymentModal form > div button[type=submit]").click();
  await page.locator("#receiptModal[open]").waitFor();
  await page.locator("#receiptModal button", { hasText: "Fermer" }).click();
  await openForfait();
  await page.fill("#forfait", "200");
  await page.fill("#reason", "Abandon de la formation");
  await save();
  const warn = page.locator("#forfaitCredit[open]");
  check("below what was paid: warned, nothing saved", clean(await warn.innerText()).includes("Avoir après ce changement : 100,00 DT") && ledger(a.id).length === 3, clean(await warn.innerText()));
  await warn.locator("button", { hasText: "Annuler" }).click();
  check("going back keeps the form open", (await forfait.count()) === 1 && (await page.inputValue("#forfait")) === "200");
  await save();
  await warn.locator("button[type=submit]").click();
  await page.waitForFunction(() => !document.querySelector("#forfaitModal"), null, { timeout: 20000 });
  l = ledger(a.id);
  t = await main();
  check("confirmed: credit of 100", l.length === 4 && l.filter((x) => !x.cancelled_at).reduce((sum, x) => sum + x.amount_millimes, 0) === 100000 && t.includes("Avoir : 100,00 DT"));
  check("payment itself untouched", l[2].amount_millimes === 300000 && !l[2].cancelled_at && l[2].receipt_number);

  // --- The new student in the rest of the app ------------------------------------------------------
  await go(page, "/agenda/nouveau");
  await page.selectOption("#studentId", String(b.id));
  await page.selectOption("#kind", "conduite");
  await page.fill("#date", day(45));
  await page.fill("#time", "07:00");
  await page.selectOption("#instructorId", String(one("SELECT id FROM users WHERE email='karim.belhadj@anis.local'").id));
  await page.locator("main form button[type=submit]").first().click();
  await page.waitForTimeout(1500);
  if (await page.locator("dialog[open]").count()) { await page.locator("dialog[open] button[type=submit]").click(); await page.waitForTimeout(1500); }
  const booked = one("SELECT v.category FROM appointments x JOIN vehicles v ON v.id=x.vehicle_id WHERE x.student_id=?", b.id);
  check("a driving session can be booked, on a category D vehicle", booked?.category === "D");

  // --- Edit form (shares its fields with the new one) ------------------------------------------------
  await go(page, `/etudiants/${a.id}/modifier`);
  check("edit form filled in", (await page.inputValue("#lastName")) === base.lastName && (await page.inputValue("#cin")) === base.cin && (await page.inputValue("#category")) === "B");
  await page.fill("#phone", "20111222");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(`**/etudiants/${a.id}?ok=modifie`);
  check("edit saved, own CIN accepted", one("SELECT phone FROM users WHERE id=?", a.id).phone === "20 111 222" && (await main()).includes("Dossier mis à jour."));
  await go(page, `/etudiants/${b.id}/modifier`);
  await page.fill("#cin", base.cin);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.locator("#cin-error").waitFor();
  check("another student's CIN refused", (await page.locator("#cin-error").innerText()).includes("déjà utilisé"));

  // --- Access -------------------------------------------------------------------------------------------
  // Karim teaches her (the session booked above): Jean, who teaches cars only, doesn't.
  const m = await loginAs(browser, "moniteur", "karim.belhadj@anis.local");
  await go(m.page, "/etudiants");
  check("instructor: no 'Nouvel étudiant' button", (await m.page.getByRole("link", { name: "Nouvel étudiant" }).count()) === 0);
  await go(m.page, "/etudiants/nouveau");
  check("instructor can't open the form", !m.page.url().endsWith("/nouveau"), m.page.url());
  await go(m.page, `/etudiants/${b.id}`);
  t = await main(m.page);
  check("instructor's view of the dossier: no login e-mail, no forfait", !t.includes(email) && !t.includes("Forfait"), t.slice(0, 200));
  await go(sp, "/etudiants/nouveau");
  check("student can't open the form", !sp.url().endsWith("/nouveau"), sp.url());

  await go(page, "/etudiants/nouveau");
  await fill({ firstName: "Rejeu", lastName: tag, forfait: "100" });
  const captured = page.waitForRequest(isAction);
  await page.getByRole("button", { name: "Inscrire l'étudiant" }).click();
  const req = await captured;
  await page.waitForURL((u) => u.search === "?ok=cree");
  const headers = await replayHeaders(req);
  for (const [who, ctx, expected] of [["gérant", g.context, 1], ["instructor", m.context, 0], ["student", st, 0]]) {
    const before = count();
    await ctx.request.post(`${BASE}/etudiants/nouveau`, { headers, data: req.postDataBuffer(), maxRedirects: 0 });
    check(`same request replayed by ${who}: ${expected} created`, count() - before === expected);
  }

  // --- Layout ---------------------------------------------------------------------------------------------
  await go(page, "/etudiants/nouveau");
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of ["/etudiants/nouveau", `/etudiants/${a.id}`, "/etudiants"]) {
    await go(page, path);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`phone width ${path}: no sideways scroll`, over <= 0, `${over}px`);
  }
  await go(page, `/etudiants/${a.id}`);
  const errs = [...s.errors, ...g.errors, ...m.errors];
  check("no console errors", errs.length === 0, errs.slice(0, 5).join(" | "));
} finally {
  await browser.close();
}
