// Fuel log: fill-ups, consumption, odometer warnings, cancellation, Charges, instructor access.
import { BASE, check, clean, day, db, isAction, launch, loginAs, replayHeaders } from "./lib.mjs";

const V = Object.fromEntries(db.prepare("SELECT id, serie, name FROM vehicles").all().map((v) => [v.serie, v]));
const logs = () => db.prepare("SELECT * FROM fuel_logs ORDER BY id").all();
const year = day(0).slice(0, 4);

const browser = await launch();
try {
  const go = (p, path) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const answered = (p, click) => Promise.all([p.waitForResponse((r) => isAction(r.request()), { timeout: 30000 }).then((r) => r.finished()), click()]);
  const settle = async (p) => { await p.waitForLoadState("networkidle"); await p.waitForTimeout(250); };
  const s = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const { page } = s;
  const tile = async (label) => { await go(g.page, "/gerant"); return clean(await g.page.locator("p", { hasText: new RegExp(`^${label}$`) }).first().locator("xpath=../..").innerText()); };
  const dinars = (t) => Number(t.match(/([\d ]+) DT/)[1].replace(/ /g, ""));
  const chargesBefore = dinars(await tile("Charges"));

  check("fuel types: cars Essence, heavy vehicles Gasoil", db.prepare("SELECT GROUP_CONCAT(serie || carburant) x FROM (SELECT * FROM vehicles ORDER BY serie)").get().x === "224gasoil,231gasoil,238gasoil,247essence,249essence,252essence,261essence");

  const fill = async (p, v) => { for (const [k, x] of Object.entries(v)) k === "vehId" ? await p.selectOption("#vehId", String(x)) : await p.fill(`#${k}`, x); };
  const open = async (p = page) => { await p.locator("main").getByRole("button", { name: "Ajouter un plein", exact: true }).first().click(); await p.locator("#fuelModal[open]").waitFor(); };
  const submit = async (p = page) => { await answered(p, () => p.locator("#fuelModal form > div button[type=submit]").click()); await settle(p); };
  const add = async (v, p = page) => { if (!(await p.locator("#fuelModal[open]").count())) await open(p); await fill(p, v); await submit(p); };
  const warning = (p = page) => p.locator("#fuelCheck[open]");
  const confirm = async (p = page) => { await answered(p, () => warning(p).locator("button[type=submit]").click()); await settle(p); };
  const back = async (p = page) => { await warning(p).locator("button", { hasText: "Annuler" }).click(); };
  const card = async (name) => clean(await page.locator("section", { has: page.getByRole("heading", { name, exact: true }) }).first().innerText());
  const journal = async () => clean(await page.locator("section", { has: page.getByRole("heading", { name: "Journal de carburant" }) }).innerText());

  // --- Validation ---------------------------------------------------------------------
  await go(page, "/vehicules");
  check("nothing recorded: no invented kilometres", (await card(V["261"].name)).includes("Kilométrage — Moyenne —"), (await card(V["261"].name)).slice(-160));
  await open();
  await submit();
  const invalid = () => page.locator('#fuelModal [aria-invalid="true"]').evaluateAll((e) => e.map((x) => x.id).join(","));
  check("empty form: vehicle, km, litres and amount asked", (await invalid()) === "vehId,km,litres,montant", await invalid());
  const good = { vehId: V["261"].id, km: "48 000", date: day(-20), litres: "30", montant: "75" };
  await fill(page, good);
  check("first reading announced", clean(await page.locator("#fuelModal").innerText()).includes("Kilométrage au compteur"));
  for (const [f, bad] of [["km", "48.000"], ["km", "0"], ["litres", "1.500"], ["litres", "0"], ["litres", "1200"], ["montant", "abc"], ["date", day(1)]]) {
    await fill(page, { [f]: bad });
    await submit();
    check(`${f} "${bad}" refused`, (await invalid()) === f && logs().length === 0, clean(await page.locator(`#${f}-error`).innerText().catch(() => "?")));
    await fill(page, { [f]: good[f] });
  }

  // --- Consumption ------------------------------------------------------------------------
  await submit();
  check("first fill-up saved: kilometres known, no consumption yet", logs().length === 1 && (await card(V["261"].name)).includes("Kilométrage 48 000 km Moyenne —"), (await card(V["261"].name)).slice(-120));
  await page.locator("section", { has: page.getByRole("heading", { name: V["261"].name, exact: true }) }).first().getByRole("button", { name: /^Ajouter un plein pour/ }).click();
  await page.locator("#fuelModal[open]").waitFor();
  check("opened from a card: vehicle chosen, last reading shown", (await page.inputValue("#vehId")) === String(V["261"].id) && clean(await page.locator("#km-hint").innerText()).includes("48 000 km"));
  await add({ km: "48500", date: day(-10), litres: "30,5", montant: "76,250" });
  check("30,5 L over 500 km = 6,1 L/100 km", (await card(V["261"].name)).includes("48 500 km Moyenne 6,1 L/100 km") && (await journal()).includes("6,1 L/100 km"), (await card(V["261"].name)).slice(-120));
  await add({ vehId: V["261"].id, km: "48200", date: day(-15), litres: "12", montant: "30" });
  let t = await journal();
  check("older receipt entered later: slots in by date (6 and 10,2; average 8,5)", logs().length === 3 && t.includes("6 L/100 km") && t.includes("10,2 L/100 km") && (await card(V["261"].name)).includes("48 500 km Moyenne 8,5 L/100 km"), t);

  // --- Warnings ------------------------------------------------------------------------------
  await add({ vehId: V["261"].id, km: "4880", date: day(-2), litres: "20", montant: "50" });
  check("fewer kilometres: warned, nothing saved", clean(await warning().innerText()).includes("Relevé précédent : 48 500 km") && logs().length === 3, clean(await warning().innerText()));
  await back();
  check("going back keeps what was typed", (await page.inputValue("#km")) === "4880");
  await submit();
  await confirm();
  t = await journal();
  check("allowed anyway: saved without consumption", logs().length === 4 && /Renault Clio 5 \d\d\/\d\d\/\d{4} · 20 L · 4 880 km/.test(t), t.slice(0, 200));
  await add({ vehId: V["261"].id, km: "48900", date: day(-1), litres: "24", montant: "60" });
  check("next real reading: jump of 44 020 km flagged", clean(await warning().innerText()).includes("Distance : 44 020 km") && logs().length === 4);
  await back();
  await page.locator("#fuelModal button", { hasText: "Annuler" }).first().click();
  await page.waitForFunction(() => !document.querySelector("#fuelModal"));

  // --- Cancellation ------------------------------------------------------------------------------
  await page.getByRole("button", { name: /^Annuler le plein : Renault Clio 5.*50,00/ }).click();
  await answered(page, () => page.locator("#cancelFuelModal button[type=submit]").click());
  await settle(page);
  check("cancelling needs a reason", logs().every((x) => !x.cancelled_at) && (await page.locator("#reason-error").count()) === 1);
  await page.fill("#reason", "Erreur de kilométrage");
  await answered(page, () => page.locator("#cancelFuelModal button[type=submit]").click());
  await page.waitForFunction(() => !document.querySelector("#cancelFuelModal"));
  await settle(page);
  check("cancelled: kept with its reason, kilometres back to 48 500", logs()[3].cancel_reason === "Erreur de kilométrage" && (await journal()).includes("Motif : Erreur de kilométrage") && (await card(V["261"].name)).includes("48 500 km Moyenne 8,5"));
  await add({ vehId: V["261"].id, km: "48900", date: day(-1), litres: "24", montant: "60" });
  check("the right reading now saves without a warning (6 L/100 km)", logs().length === 5 && (await journal()).includes("6 L/100 km"));
  await add({ vehId: V["261"].id, km: "48900", date: day(-1), litres: "24", montant: "60" });
  check("same receipt entered twice: warned", clean(await warning().innerText()).includes("semble déjà enregistré") && logs().length === 5);
  await back();
  await fill(page, { date: day(-18), km: "48300" });
  await submit();
  check("older entry above the following reading: warned", clean(await warning().innerText()).includes("Relevé suivant : 48 200 km") && logs().length === 5, clean(await warning().innerText()));
  await back();
  await page.locator("#fuelModal button", { hasText: "Annuler" }).first().click();

  // --- Charges --------------------------------------------------------------------------------------
  const cost = 75 + 76.25 + 30 + 60;
  let charges = dinars(await tile("Charges"));
  check(`Charges up by this year's fuel (${cost})`, Math.abs(charges - chargesBefore - cost) <= 1, `${chargesBefore} → ${charges}`);
  await go(page, "/vehicules");
  await add({ vehId: V["231"].id, km: "90000", date: `${year - 1}-12-31`, litres: "200", montant: "400" });
  check("last year's fuel isn't in Charges", logs().length === 6 && dinars(await tile("Charges")) === charges);
  check("total in the log's header", (await journal()).includes("241,25 DT depuis janvier"), (await journal()).slice(0, 80));

  // --- Instructor -------------------------------------------------------------------------------------
  const m = await loginAs(browser, "moniteur", "karim.belhadj@anis.local");
  await m.page.getByRole("link", { name: "Carburant" }).first().click();
  await m.page.waitForURL("**/carburant");
  await settle(m.page);
  t = clean(await m.page.locator("main").innerText());
  check("instructor: own list only, empty at first", t.includes("Aucun plein enregistré") && !t.includes("241,25") && !t.includes("Clio"), t);
  await add({ vehId: V["249"].id, km: "31000", litres: "28", montant: "70" }, m.page);
  t = clean(await m.page.locator("main").innerText());
  check("instructor records a fill-up, dated today", logs().length === 7 && logs()[6].filled_on === day(0) && logs()[6].recorded_by === db.prepare("SELECT id FROM users WHERE email='karim.belhadj@anis.local'").get().id && t.includes("Peugeot 208"));
  check("instructor can't cancel", (await m.page.locator('button[title="Annuler le plein"]').count()) === 0);
  await go(page, "/vehicules");
  check("office sees it, with who recorded it", /Peugeot 208 \d\d\/\d\d\/\d{4} · 28 L · 31 000 km · Karim Belhadj/.test(await journal()));
  const j = await loginAs(browser, "moniteur", "jean.perrin@anis.local");
  await go(j.page, "/carburant");
  check("another instructor doesn't see it", clean(await j.page.locator("main").innerText()).includes("Aucun plein enregistré"));
  await go(m.page, "/vehicules");
  check("instructor still can't open /vehicules", !m.page.url().endsWith("/vehicules"), m.page.url());
  const e = await loginAs(browser, "etudiant", "thomas.martin@anis.local");
  await go(e.page, "/carburant");
  check("student can't open /carburant", !e.page.url().endsWith("/carburant"), e.page.url());

  // Replays: the same requests with other sessions.
  await open();
  await fill(page, { vehId: V["252"].id, km: "20000", litres: "25", montant: "62" });
  let cap = page.waitForRequest(isAction);
  await submit();
  let req = await cap;
  let headers = await replayHeaders(req);
  const n = logs().length;
  await e.context.request.post(`${BASE}/vehicules`, { headers, data: req.postDataBuffer(), maxRedirects: 0 });
  check("fill-up sent by a student: refused", logs().length === n);
  const target = logs().find((x) => x.recorded_by !== null && x.km === 31000);
  await page.getByRole("button", { name: /^Annuler le plein : Kia Rio/ }).click();
  await page.fill("#reason", "Test");
  cap = page.waitForRequest(isAction);
  await answered(page, () => page.locator("#cancelFuelModal button[type=submit]").click());
  req = await cap;
  headers = await replayHeaders(req);
  const rio = logs().at(-1).id;
  const forged = Buffer.from(req.postDataBuffer().toString("latin1").replace(`\r\n\r\n${rio}\r\n`, `\r\n\r\n${target.id}\r\n`), "latin1");
  const status = () => db.prepare("SELECT cancelled_at FROM fuel_logs WHERE id=?").get(target.id).cancelled_at;
  await m.context.request.post(`${BASE}/vehicules`, { headers, data: forged, maxRedirects: 0 });
  check("cancellation sent by the instructor: refused", status() === null);
  await g.context.request.post(`${BASE}/vehicules`, { headers, data: forged, maxRedirects: 0 });
  check("same cancellation sent by the gérant: accepted", status() !== null);

  // --- Layout ---------------------------------------------------------------------------------------------
  for (const [p, path] of [[page, "/vehicules"], [m.page, "/carburant"], [g.page, "/gerant"]]) {
    await p.setViewportSize({ width: 360, height: 780 });
    await go(p, path);
    check(`phone width ${path}: no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
  }
  const errs = [...s.errors, ...g.errors, ...m.errors, ...j.errors, ...e.errors];
  check("no console errors", errs.length === 0, errs.slice(0, 4).join(" | "));
} finally {
  await browser.close();
}
