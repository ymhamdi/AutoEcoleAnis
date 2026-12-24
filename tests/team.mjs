// Vehicles and staff: add, edit, remove, restore, own password, who may do what.
import { BASE, check, clean, day, db, isAction, launch, loginAs, replayHeaders } from "./lib.mjs";

const one = (sql, ...a) => db.prepare(sql).get(...a);
const user = (email) => one("SELECT * FROM users WHERE email = ?", email);
const cats = (id) => one("SELECT group_concat(category) c FROM (SELECT category FROM instructor_categories WHERE instructor_id = ? ORDER BY category)", id).c;

const browser = await launch();
try {
  const go = (p, path) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const answered = async (p, click) => {
    await Promise.all([p.waitForResponse((r) => isAction(r.request()), { timeout: 30000 }).then((r) => r.finished()), click()]);
    await p.waitForLoadState("networkidle"); await p.waitForTimeout(400);
  };
  const press = (p, name, exact = true) => answered(p, () => p.locator("main").getByRole("button", { name, exact }).first().click());
  const main = async (p) => clean(await p.locator("main").innerText());
  const path = (p) => { const u = new URL(p.url()); return u.pathname + u.search; };
  const invalid = (p) => p.locator('main [aria-invalid="true"]').evaluateAll((e) => e.map((x) => x.id).join(","));
  const fill = async (p, v) => { for (const [k, x] of Object.entries(v)) (await p.locator(`#${k}`).evaluate((e) => e.tagName)) === "SELECT" ? await p.selectOption(`#${k}`, x) : await p.fill(`#${k}`, x); };
  const signIn = async (space, email, password) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "fr-FR", reducedMotion: "reduce" });
    const page = await context.newPage(); const errors = [];
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await go(page, `/login/${space}`);
    await page.fill('input[name="email"]', email); await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]'); await page.waitForTimeout(1500);
    return { context, page, errors, ok: !page.url().includes("/login") };
  };
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const s = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const charges = async () => { await go(g.page, "/gerant"); const t = clean(await g.page.locator("p", { hasText: /^Charges$/ }).first().locator("xpath=../..").innerText()); return Number(t.match(/([\d ]+) DT/)[1].replace(/ /g, "")); };
  // Same request, other session or other values.
  const capture = async (p, act) => { const w = p.waitForRequest(isAction); await act(); const r = await w; return { url: r.url(), headers: await replayHeaders(r), body: r.postDataBuffer() }; };
  const setField = (body, name, value) => Buffer.from(body.toString("latin1").replace(new RegExp(`(name="[^"]*${name}"\\r\\n\\r\\n)[^\\r]*`), `$1${value}`), "latin1");
  const replay = (ctx, r, body = r.body) => ctx.request.post(r.url, { headers: r.headers, data: body, maxRedirects: 0 });

  // --- Vehicles ------------------------------------------------------------------------------
  const p = s.page;
  await go(p, "/vehicules");
  await p.getByRole("link", { name: "Ajouter un véhicule" }).click();
  await p.waitForURL("**/vehicules/nouveau"); await p.waitForTimeout(300);
  const n = () => one("SELECT COUNT(*) n FROM vehicles").n;
  const before = n();
  await press(p, "Ajouter le véhicule");
  check("empty vehicle form: everything asked", (await invalid(p)) === "name,plate,category,transmission,carburant", await invalid(p));
  await fill(p, { name: "Toyota Yaris", plate: "261TU4821", category: "B", transmission: "manuelle", carburant: "essence" });
  await press(p, "Ajouter le véhicule");
  check("plate already in the fleet refused, however it is typed", (await invalid(p)) === "plate" && n() === before, clean(await p.locator("#plate-error").innerText()));
  await fill(p, { plate: "258tu77" });
  await press(p, "Ajouter le véhicule");
  const yaris = one("SELECT * FROM vehicles WHERE name = 'Toyota Yaris'");
  check("vehicle added, plate tidied, series found", path(p) === "/vehicules?ok=ajoute" && yaris?.plate === "258 TU 77" && yaris.serie === "258" && yaris.active === 1, JSON.stringify({ url: path(p), plate: yaris?.plate, serie: yaris?.serie }));
  check("card shown with documents to fill in", (await main(p)).includes("Véhicule ajouté") && (await main(p)).includes("TOYOTA YARIS"));
  await go(p, "/agenda/nouveau");
  check("offered for new sessions", (await p.locator("#vehicleId").innerText()).includes("Toyota Yaris") || (await p.locator("#vehicleId").innerHTML()).includes("Toyota Yaris") || Boolean(await p.selectOption("#studentId", { index: 1 }).then(async () => (await p.locator("#vehicleId").innerHTML()).includes("Toyota Yaris"))));
  await go(p, `/vehicules/${yaris.id}`);
  check("no sessions yet: category can change", await p.locator("#category").isEnabled());
  await fill(p, { name: "Toyota Yaris 2", category: "C", carburant: "gasoil" });
  await press(p, "Enregistrer");
  let y = one("SELECT * FROM vehicles WHERE id = ?", yaris.id);
  check("vehicle edited", path(p) === "/vehicules?ok=modifie" && y.name === "Toyota Yaris 2" && y.category === "C" && y.carburant === "gasoil");
  db.prepare("UPDATE vehicles SET category = 'B' WHERE id = ?").run(yaris.id);

  const clio = one("SELECT * FROM vehicles WHERE plate = '261 TU 4821'");
  await go(p, `/vehicules/${clio.id}`);
  check("vehicle with sessions: category locked and why", (await p.locator("#category").isDisabled()) && (await main(p)).includes("fixe le tarif des moniteurs"));
  const upcomingClio = one("SELECT COUNT(*) n FROM appointments WHERE vehicle_id = ? AND status = 'planifie' AND starts_at > ?", clio.id, new Date().toISOString()).n;
  check(`removal blocked: ${upcomingClio} upcoming sessions listed, no button`, upcomingClio > 0 && (await p.locator('main a[href^="/agenda/"]').count()) === upcomingClio && (await p.getByRole("button", { name: "Retirer le véhicule" }).count()) === 0);
  let req = await capture(p, () => press(p, "Enregistrer"));
  check("saving a locked vehicle keeps its category", one("SELECT category c FROM vehicles WHERE id = ?", clio.id).c === "B");
  const forged = Buffer.from(req.body.toString("latin1").replace(/(------[^\r]+)(\r\nContent-Disposition: form-data; name=")([^"]*)name"/, (m, b, h, pre) => `${b}${h}${pre}category"\r\n\r\nC\r\n${b}${h}${pre}name"`), "latin1");
  await replay(s.context, req, forged);
  check("forged category on a vehicle with sessions refused", forged.length > req.body.length && one("SELECT category c FROM vehicles WHERE id = ?", clio.id).c === "B");

  // Remove a vehicle with insurance and fuel.
  const today = day();
  const c0 = await charges();
  db.prepare("UPDATE vehicles SET assurance_compagnie='STAR', assurance_numero_police='Y1', assurance_date_debut=?, assurance_date_expiration=?, assurance_montant_annuel_millimes=900000 WHERE id=?").run(today, day(348), yaris.id);
  db.prepare("INSERT INTO fuel_logs (vehicle_id, filled_on, volume_ml, amount_millimes, km, created_at) VALUES (?, ?, 20000, 50000, 1000, ?)").run(yaris.id, today, new Date().toISOString());
  check("insurance and fuel count in Charges", (await charges()) - c0 === 950, `${c0} → ${await charges()}`);
  await go(p, `/vehicules/${yaris.id}`);
  check("removal page says the insurance leaves the Charges", (await main(p)).includes("Son assurance (900,00 DT) ne comptera plus dans les charges"));
  const removeReq = await capture(p, () => press(p, "Retirer le véhicule"));
  check("vehicle removed, listed apart", path(p) === "/vehicules?ok=retire" && (await main(p)).includes("VÉHICULES RETIRÉS (1)") && one("SELECT active a FROM vehicles WHERE id = ?", yaris.id).a === 0);
  check("Charges: insurance gone at once, fuel still there", (await charges()) - c0 === 50);
  check("its fuel stays in the log", (await main(p)).includes("Toyota Yaris 2"));
  await go(p, "/agenda/nouveau");
  check("no longer offered for sessions", !(await p.content()).includes("Toyota Yaris"));
  await go(p, `/vehicules/${yaris.id}`);
  check("its edit page is closed", (await p.content()).includes("404") || (await main(p).catch(() => "")).includes("introuvable"), clean(await p.locator("body").innerText()).slice(0, 80));
  await go(p, "/vehicules/nouveau");
  await fill(p, { name: "Autre", plate: "258 TU 77", category: "B", transmission: "manuelle", carburant: "essence" });
  await press(p, "Ajouter le véhicule");
  check("adding its plate again: told to put it back", clean(await p.locator("#plate-error").innerText()).includes("remettez-le en service"), clean(await p.locator("#plate-error").innerText()));
  await go(p, "/vehicules");
  await press(p, "Remettre Toyota Yaris 2 en service");
  check("vehicle restored with its insurance", path(p) === "/vehicules?ok=remis" && (await charges()) - c0 === 950);
  const m = await loginAs(browser, "moniteur", "karim.belhadj@anis.local");
  await replay(m.context, removeReq);
  check("instructor can't remove a vehicle", one("SELECT active a FROM vehicles WHERE id = ?", yaris.id).a === 1);
  await go(m.page, "/vehicules/nouveau");
  check("instructor can't open the vehicle form", path(m.page) === "/planning", path(m.page));

  // --- Staff, gérant ----------------------------------------------------------------------------
  const q = g.page;
  await go(q, "/moniteurs");
  await q.getByRole("link", { name: "Gérer l'équipe" }).click();
  await q.waitForURL("**/moniteurs/equipe"); await q.waitForTimeout(300);
  let t = await main(q);
  check("gérant sees instructors, secrétariat and gérants, never students", t.includes("MONITEURS (2)") && t.includes("SECRÉTARIAT (1)") && t.includes("GÉRANTS (1)") && t.includes("Anis (vous)") && !t.includes("Thomas"));
  await q.getByRole("link", { name: "Ajouter une personne" }).click();
  await q.waitForURL("**/equipe/nouveau"); await q.waitForTimeout(300);
  await press(q, "Créer le compte");
  check("empty staff form", (await invalid(q)) === "role,firstName,lastName,email", await invalid(q));
  await fill(q, { role: "instructeur", firstName: "Nadia", lastName: "Riahi", phone: "98412", email: "karim.belhadj@anis.local" });
  await press(q, "Créer le compte");
  check("bad phone and taken e-mail refused", (await invalid(q)).startsWith("phone,email,"), clean(await q.locator("#email-error").innerText()));
  check(
    "an instructor needs at least one category",
    (await q.locator('input[name="categories"]').count()) === 5 && clean(await q.locator("#categories-error").innerText()) === "Cochez au moins une catégorie enseignée.",
  );
  await q.check('input[name="categories"][value="C"]');
  await fill(q, { phone: "98412309", email: "Nadia.Riahi@anis.local" });
  const createReq = await capture(q, () => press(q, "Créer le compte"));
  const pw = clean(await q.locator("main dd").nth(1).innerText());
  const nadia = user("nadia.riahi@anis.local");
  check("account created, password shown once, not stored", /^[a-z2-9]{5}-[a-z2-9]{5}$/.test(pw) && nadia.role === "instructeur" && nadia.phone === "98 412 309" && !nadia.password_hash.includes(pw), pw.replace(/\w/g, "•"));
  check("her category saved: heavy vehicle C only", cats(nadia.id) === "C", cats(nadia.id));
  await q.getByRole("link", { name: "Retour à l'équipe" }).click(); await q.waitForTimeout(500);
  check("password gone once left", !(await q.content()).includes(pw));
  let na = await signIn("moniteur", "nadia.riahi@anis.local", pw);
  check("she signs in with it", na.ok && path(na.page) === "/planning", path(na.page));
  await go(p, "/agenda/nouveau");
  check("offered for new sessions", (await p.locator("#instructorId").innerHTML()).includes("Nadia Riahi"));

  // --- Categories taught --------------------------------------------------------------------------
  const jean = user("jean.perrin@anis.local"), thomas = user("thomas.martin@anis.local"), hatem = user("hatem.jlassi@anis.local");
  check("demo: Jean teaches cars, Karim every category", cats(jean.id) === "B,BH" && cats(user("karim.belhadj@anis.local").id) === "B,BH,C,CE,D");
  const option = (id) => p.locator(`#instructorId option[value="${id}"]`);
  const submitSession = () => answered(p, () => p.locator("main form button[type=submit]").first().click());
  await p.selectOption("#studentId", String(thomas.id));
  await p.selectOption("#kind", "conduite");
  check(
    "car lesson: Nadia greyed out",
    (await option(nadia.id).isDisabled()) && clean(await option(nadia.id).innerText()).includes("n'enseigne pas B") && clean(await p.locator("#instructorId-hint").innerText()).includes("Tourisme B"),
  );
  await p.selectOption("#studentId", String(hatem.id));
  check("heavy lesson: Nadia offered, Jean greyed out", !(await option(nadia.id).isDisabled()) && (await option(jean.id).isDisabled()));
  // A request that slips past the form is refused all the same.
  await p.selectOption("#studentId", String(thomas.id));
  await p.fill("#date", day(40));
  await p.fill("#time", "08:00");
  await option(nadia.id).evaluate((o) => { o.disabled = false; o.selected = true; });
  await submitSession();
  check(
    "car lesson with Nadia refused by the server",
    clean(await p.locator("#instructorId-error").innerText()) === "Ce moniteur n'enseigne pas la catégorie Tourisme B." &&
      !one("SELECT 1 FROM appointments WHERE instructor_id = ? AND student_id = ?", nadia.id, thomas.id),
  );
  await go(p, "/agenda/nouveau");
  await p.selectOption("#studentId", String(thomas.id));
  await p.selectOption("#kind", "code");
  await p.fill("#date", day(40));
  await p.fill("#time", "18:00");
  await p.selectOption("#instructorId", String(nadia.id));
  await submitSession();
  const codeClass = one("SELECT id FROM appointments WHERE instructor_id = ? AND kind = 'code'", nadia.id);
  check("Code class: open to every instructor", Boolean(codeClass), path(p));
  await go(p, "/agenda/nouveau");
  await p.selectOption("#studentId", String(hatem.id));
  await p.selectOption("#kind", "conduite");
  await p.fill("#date", day(41));
  await p.fill("#time", "09:00");
  await p.selectOption("#instructorId", String(nadia.id));
  await submitSession();
  if (await p.locator("dialog[open]").count()) await answered(p, () => p.locator("dialog[open] button[type=submit]").click());
  const heavy = one("SELECT id FROM appointments WHERE instructor_id = ? AND student_id = ? AND kind = 'conduite'", nadia.id, hatem.id);
  check("heavy lesson with Nadia saved", Boolean(heavy), path(p));
  await go(q, `/moniteurs/equipe/${nadia.id}`);
  await q.uncheck('input[name="categories"][value="C"]');
  await q.check('input[name="categories"][value="B"]');
  await press(q, "Enregistrer");
  check(
    "C can't be taken away while a C lesson is planned",
    clean(await q.locator("#categories-error").innerText()).startsWith("1 séance à venir en C") && cats(nadia.id) === "C",
    clean(await q.locator("main").innerText()).slice(0, 200),
  );
  await q.check('input[name="categories"][value="C"]');
  await press(q, "Enregistrer");
  check("B added next to C", cats(nadia.id) === "B,C" && path(q) === "/moniteurs/equipe?ok=modifie");
  const nadiaRow = clean(await q.locator("main li", { hasText: "nadia.riahi@anis.local" }).first().innerText());
  check("team list shows her categories", nadiaRow.includes("B Tourisme B C Poids lourd C") && !nadiaRow.includes("CE"), nadiaRow);
  // Out of the way of the removal checks below.
  db.prepare("UPDATE appointments SET status = 'annule' WHERE id IN (?, ?)").run(codeClass.id, heavy.id);

  // Lost password.
  await go(q, `/moniteurs/equipe/${nadia.id}`);
  const resetReq = await capture(q, () => press(q, "Créer un nouveau mot de passe"));
  const pw2 = clean(await q.locator("main dd").nth(1).innerText());
  await go(na.page, "/planning");
  check("new password: she is signed out", path(na.page).startsWith("/login"), path(na.page));
  check("old password refused, new one works", !(await signIn("moniteur", "nadia.riahi@anis.local", pw)).ok && (await signIn("moniteur", "nadia.riahi@anis.local", pw2)).ok);
  await go(q, `/moniteurs/equipe/${nadia.id}`);
  await fill(q, { lastName: "Riahi Ben Salah" });
  const updateReq = await capture(q, () => press(q, "Enregistrer"));
  check("name edited", path(q) === "/moniteurs/equipe?ok=modifie" && (await main(q)).includes("Nadia Riahi Ben Salah"));

  // --- Staff, secrétariat ------------------------------------------------------------------------
  await go(p, "/moniteurs/equipe");
  t = await main(p);
  check("secrétariat sees instructors only", t.includes("MONITEURS (3)") && !t.includes("SECRÉTARIAT (") && !t.includes("GÉRANTS") && !t.includes("gerant@anis.local"));
  await go(p, "/moniteurs/equipe/nouveau");
  check("secrétariat can only create instructors", (await p.locator("#role").count()) === 0 && (await main(p)).includes("Nouveau moniteur"));
  const anis = user("gerant@anis.local"), sarra = user("secretariat@anis.local");
  for (const [who, id] of [["gérant", anis.id], ["secrétariat", sarra.id], ["student", user("thomas.martin@anis.local").id]]) {
    await go(p, `/moniteurs/equipe/${id}`);
    check(`secrétariat can't open the ${who} account`, (await p.locator("#email").count()) === 0);
  }
  const users = () => one("SELECT COUNT(*) n FROM users").n;
  const nUsers = users();
  const str = (u) => JSON.stringify(user(u.email));
  const [a0, s0] = [str(anis), str(sarra)];
  for (const role of ["direction", "secretariat", "eleve"]) await replay(s.context, createReq, setField(setField(createReq.body, "role", role), "email", `${role}.x@anis.local`));
  check("secrétariat forging a gérant, secrétariat or student account: refused", users() === nUsers);
  await replay(s.context, createReq, setField(createReq.body, "email", "ok.x@anis.local"));
  check("same request for an instructor: accepted (the replay works)", users() === nUsers + 1);
  for (const id of [anis.id, sarra.id]) {
    await replay(s.context, resetReq, setField(resetReq.body, "id", id));
    await replay(s.context, updateReq, setField(updateReq.body, "id", id));
  }
  check("secrétariat forging a password or an edit on office accounts: refused", str(anis) === a0 && str(sarra) === s0);
  const hash = () => user("nadia.riahi@anis.local").password_hash;
  const h0 = hash();
  await replay(m.context, resetReq); await replay(m.context, createReq, setField(createReq.body, "email", "no.x@anis.local"));
  check("instructor forging either: refused", hash() === h0 && users() === nUsers + 1);
  await replay(s.context, resetReq);
  check("secrétariat resetting an instructor: accepted", hash() !== h0);

  // --- Removing an instructor ---------------------------------------------------------------------
  const karim = user("karim.belhadj@anis.local");
  const nowIso = new Date().toISOString();
  const upcomingKarim = one("SELECT COUNT(*) n FROM appointments WHERE instructor_id = ? AND status = 'planifie' AND starts_at > ?", karim.id, nowIso).n;
  await go(q, `/moniteurs/equipe/${karim.id}`);
  check(`instructor removal blocked: ${upcomingKarim} sessions listed`, upcomingKarim > 0 && (await q.locator('main a[href^="/agenda/"]').count()) === upcomingKarim && (await q.getByRole("button", { name: "Retirer ce compte" }).count()) === 0);
  // Nadia: one session done two days ago (14 DT), one still planned.
  const lesson = (from, status) => Number(db.prepare("INSERT INTO appointments (student_id, instructor_id, vehicle_id, kind, starts_at, ends_at, status) VALUES (?, ?, ?, 'conduite', ?, ?, ?)").run(user("thomas.martin@anis.local").id, nadia.id, yaris.id, new Date(from).toISOString(), new Date(from + 72e5).toISOString(), status).lastInsertRowid);
  lesson(Date.now() - 1728e5, "effectue");
  await go(q, `/moniteurs/equipe/${nadia.id}`);
  const late = lesson(Date.now() + 40 * 864e5, "planifie");
  const removal = await capture(q, () => press(q, "Retirer ce compte"));
  check("session booked meanwhile: removal refused, session now listed", user("nadia.riahi@anis.local").active === 1 && (await q.locator(`main a[href="/agenda/${late}"]`).count()) === 1);
  await q.locator(`main a[href="/agenda/${late}"]`).click(); await q.waitForURL(`**/agenda/${late}`); await q.waitForTimeout(400);
  await q.selectOption("#instructorId", String(karim.id));
  await answered(q, () => q.locator("main form button[type=submit]:visible").first().click());
  check("session given to another instructor", one("SELECT instructor_id i FROM appointments WHERE id = ?", late).i === karim.id, path(q));
  na = await signIn("moniteur", "nadia.riahi@anis.local", "x");
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(karim.password_hash, nadia.id); // known password: demo1234
  na = await signIn("moniteur", "nadia.riahi@anis.local", "demo1234");
  const month = today.slice(0, 7);
  await go(q, `/moniteurs/equipe/${nadia.id}`);
  await press(q, "Retirer ce compte");
  check("instructor removed", path(q) === "/moniteurs/equipe?ok=retire" && (await main(q)).includes("COMPTES RETIRÉS (1)") && user("nadia.riahi@anis.local").active === 0);
  await go(na.page, "/planning");
  check("signed out at once, and can't sign back in", path(na.page).startsWith("/login") && !(await signIn("moniteur", "nadia.riahi@anis.local", "demo1234")).ok);
  await go(p, "/agenda/nouveau");
  check("no longer offered for sessions", !(await p.locator("#instructorId").innerHTML()).includes("Nadia Riahi Ben Salah"));
  const doneMonth = day(-2).slice(0, 7);
  await go(p, `/moniteurs?mois=${doneMonth}`);
  const card = p.locator("section", { has: p.getByRole("heading", { name: "Nadia Riahi Ben Salah (retiré)" }) });
  t = clean(await card.innerText());
  check("unpaid pay still shown: 2 h × 7 DT = 14 DT", t.includes("À régler") && t.includes("Net à payer 14,00 DT"), t.slice(0, 160));
  await card.scrollIntoViewIfNeeded();
  await card.getByRole("button", { name: /^Régler la paie/ }).click();
  await answered(p, () => p.locator("#settleModal button[type=submit]").click());
  check("and can be settled", one("SELECT net_millimes m FROM payroll_settlements WHERE instructor_id = ? AND month = ? AND cancelled_at IS NULL", nadia.id, doneMonth)?.m === 14000);
  const other = `${Number(month.slice(0, 4)) - 1}-${month.slice(5)}`;
  await go(p, `/moniteurs?mois=${other}`);
  check("nothing owed that month: not listed", !(await main(p)).includes("(retiré)"), other);
  await go(q, "/moniteurs/equipe/nouveau");
  await fill(q, { role: "instructeur", firstName: "Nadia", lastName: "Bis", email: "nadia.riahi@anis.local" });
  await press(q, "Créer le compte");
  check("her e-mail again: told to put the account back", clean(await q.locator("#email-error").innerText()).includes("compte retiré"));
  await go(q, "/moniteurs/equipe");
  await press(q, "Remettre Nadia Riahi Ben Salah en service");
  check("account restored, she signs in again", path(q) === "/moniteurs/equipe?ok=remis" && (await signIn("moniteur", "nadia.riahi@anis.local", "demo1234")).ok);

  // The gérant can't lock the school out.
  await go(q, `/moniteurs/equipe/${anis.id}`);
  check("own account: no removal, link to change the password", (await q.getByRole("button", { name: /Retirer|nouveau mot de passe/ }).count()) === 0 && (await q.getByRole("link", { name: "Changer mon mot de passe" }).count()) === 1);
  await replay(g.context, removal, setField(removal.body, "id", anis.id));
  await replay(g.context, resetReq, setField(resetReq.body, "id", anis.id));
  check("forging either on their own account: refused", str(anis) === a0);
  await replay(s.context, removal, setField(removal.body, "id", anis.id));
  check("secrétariat forging the gérant's removal: refused", str(anis) === a0);

  // --- Own password ---------------------------------------------------------------------------------
  const k = m.page;
  await go(k, "/planning");
  await k.getByRole("link", { name: "Mon mot de passe" }).click();
  await k.waitForURL("**/mot-de-passe"); await k.waitForTimeout(300);
  const change = async (c, nw, cf = nw) => { await fill(k, { currentPassword: c, newPassword: nw, confirmPassword: cf }); await press(k, "Changer le mot de passe"); };
  await press(k, "Changer le mot de passe");
  check("empty password form", (await invalid(k)) === "currentPassword,newPassword", await invalid(k));
  await change("demo1234", "court7c"); check("too short", (await invalid(k)) === "newPassword");
  await change("demo1234", "demo1234"); check("same as before", (await invalid(k)) === "newPassword");
  await change("demo1234", "volant-rouge-9", "volant-rouge-8"); check("confirmation differs", (await invalid(k)) === "confirmPassword");
  await change("mauvais", "volant-rouge-9"); check("wrong current password", (await invalid(k)) === "currentPassword" && user(karim.email).password_hash === karim.password_hash);
  const elsewhere = await signIn("moniteur", karim.email, "demo1234");
  const pwReq = await capture(k, () => change("demo1234", "volant-rouge-9"));
  check("password changed", (await main(k)).includes("Mot de passe changé"));
  await go(k, "/planning"); await go(elsewhere.page, "/planning");
  check("stays signed in here, signed out elsewhere", path(k) === "/planning" && path(elsewhere.page).startsWith("/login"));
  check("old password refused, new one works", !(await signIn("moniteur", karim.email, "demo1234")).ok && (await signIn("moniteur", karim.email, "volant-rouge-9")).ok);
  await go(k, "/mot-de-passe");
  for (let i = 0; i < 5; i++) await change("mauvais", "autre-chose-1");
  await change("volant-rouge-9", "autre-chose-1");
  check("five wrong tries: blocked for a while", (await main(k)).includes("Trop de tentatives"));
  const e = await loginAs(browser, "etudiant", "thomas.martin@anis.local");
  await go(e.page, "/mot-de-passe");
  check("student: no page and no button", path(e.page) === "/etudiant" && (await e.page.getByRole("link", { name: "Mon mot de passe" }).count()) === 0);
  const th = user("thomas.martin@anis.local").password_hash;
  await replay(e.context, pwReq);
  check("student forging the change: refused", user("thomas.martin@anis.local").password_hash === th);

  // --- Layout ------------------------------------------------------------------------------------------
  for (const [pg, paths] of [[q, ["/moniteurs", "/moniteurs/equipe", `/moniteurs/equipe/${karim.id}`, "/vehicules", `/vehicules/${clio.id}`]], [k, ["/planning", "/mot-de-passe"]]]) {
    for (const width of [360, 320]) {
      await pg.setViewportSize({ width, height: 780 });
      for (const x of paths) {
        await go(pg, x);
        const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check(`${width} px ${x.replace(/\d+$/, "[id]")}: no sideways scroll`, over <= 0, over > 0 ? `${over}px` : "");
      }
    }
  }
  // The browser reports the 404 pages opened on purpose.
  const errs = [g, s, m, e, na].flatMap((x) => x.errors).filter((x) => !/404/.test(x));
  check("no console errors", errs.length === 0, errs.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
