// Student access: lost password, adding a login later, and who may do it.
import { BASE, check, clean, db, isAction, launch, loginAs, replayHeaders } from "./lib.mjs";

const user = (id) => db.prepare("SELECT * FROM users WHERE id = ?").get(id);
const lea = db.prepare("SELECT id FROM users WHERE email = 'lea.bernard@anis.local'").get().id;
const jean = db.prepare("SELECT id FROM users WHERE email = 'jean.perrin@anis.local'").get().id;
// A student registered without an e-mail, as the app saves them.
const none = Number(db.prepare("INSERT INTO users (email, password_hash, role, first_name, last_name) VALUES ('test@sans-acces.invalid', 'none', 'eleve', 'Amine', 'Chaabane')").run().lastInsertRowid);
db.prepare("INSERT INTO student_profiles (user_id, license, registered_at) VALUES (?, 'B', ?)").run(none, new Date().toISOString());
const tag = String(Date.now()).slice(-6);

const browser = await launch();
try {
  const go = (p, path) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const answered = (p, click) => Promise.all([p.waitForResponse((r) => isAction(r.request()), { timeout: 30000 }).then((r) => r.finished()), click()]);
  const signIn = async (email, password) => {
    const context = await browser.newContext();
    const p = await context.newPage();
    await go(p, "/login/etudiant");
    await p.fill('input[name="email"]', email);
    await p.fill('input[name="password"]', password);
    await answered(p, () => p.click('button[type="submit"]'));
    await p.waitForTimeout(800);
    return { p, ok: new URL(p.url()).pathname === "/etudiant", text: clean(await p.locator("body").innerText()) };
  };

  const s = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const { page } = s;
  const submit = async () => { await answered(page, () => page.locator("main form button[type=submit]").click()); await page.waitForLoadState("networkidle"); await page.waitForTimeout(250); };
  const shown = async () => clean(await page.locator("dd.font-mono").innerText());

  // --- Lost password ------------------------------------------------------------------
  const device = await signIn("lea.bernard@anis.local", "demo1234");
  check("before: the student is signed in on a device", device.ok);
  let last;
  for (let i = 0; i < 6; i++) last = await signIn("lea.bernard@anis.local", `oops${i}`);
  check("after too many wrong tries: locked out for 15 minutes", !last.ok && last.text.includes("Trop de tentatives"));

  await go(page, `/etudiants/${lea}`);
  await page.getByRole("link", { name: "Nouveau mot de passe" }).click();
  await page.waitForURL(`**/etudiants/${lea}/acces`);
  check("form filled with the current e-mail", (await page.inputValue("#email")) === "lea.bernard@anis.local");
  const before = user(lea);
  for (const bad of ["", "lea@", "gerant@anis.local"]) {
    await page.fill("#email", bad);
    await submit();
    check(`e-mail "${bad}" refused, password unchanged`, (await page.locator("#email-error").count()) === 1 && user(lea).password_hash === before.password_hash, clean(await page.locator("#email-error").innerText()));
  }
  await page.fill("#email", "lea.bernard@anis.local");
  await submit();
  const p1 = await shown();
  check("new password shown", /^[a-z2-9]{5}-[a-z2-9]{5}$/.test(p1) && user(lea).password_hash !== before.password_hash && !user(lea).password_hash.includes(p1));
  await page.reload({ waitUntil: "networkidle" });
  check("not shown again after a refresh", !(await page.content()).includes(p1));
  await go(device.p, "/etudiant");
  check("the device that was signed in is signed out", new URL(device.p.url()).pathname.startsWith("/login"), device.p.url());
  check("new password works at once, lockout lifted", (await signIn("lea.bernard@anis.local", p1)).ok);
  check("old password refused", !(await signIn("lea.bernard@anis.local", "demo1234")).ok);
  const after = user(lea);
  check("nothing else changed on the account", ["id", "role", "first_name", "last_name", "phone", "active", "created_at", "email"].every((k) => after[k] === before[k]));

  // --- Login added later ------------------------------------------------------------------
  await go(page, `/etudiants/${none}`);
  await page.getByRole("link", { name: "Créer un accès" }).click();
  await page.waitForURL(`**/etudiants/${none}/acces`);
  check("no login yet: field empty, internal address hidden", (await page.inputValue("#email")) === "" && !(await page.content()).includes("sans-acces"));
  await page.fill("#email", `Plus.Tard.${tag}@Example.com`);
  await submit();
  const p2 = await shown();
  check("access created, the student signs in", (await signIn(`plus.tard.${tag}@example.com`, p2)).ok);
  await page.getByRole("link", { name: "Ouvrir le dossier" }).click();
  await page.waitForURL(`**/etudiants/${none}`);
  await page.waitForLoadState("networkidle");
  check("dossier now shows the e-mail", clean(await page.locator("main").innerText()).includes(`plus.tard.${tag}@example.com`));

  // --- Who, and for whom ---------------------------------------------------------------------
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const m = await loginAs(browser, "moniteur", "karim.belhadj@anis.local");
  const e = await loginAs(browser, "etudiant", "thomas.martin@anis.local");
  await go(m.page, `/etudiants/${lea}/acces`);
  check("instructor can't open the page", !m.page.url().endsWith("/acces"), m.page.url());
  await go(e.page, `/etudiants/${lea}/acces`);
  check("student can't open the page", !e.page.url().endsWith("/acces"), e.page.url());
  check("no such page for an instructor's account", (await g.context.request.get(`${BASE}/etudiants/${jean}/acces`)).status() === 404);

  await go(page, `/etudiants/${none}/acces`);
  const captured = page.waitForRequest(isAction);
  await submit();
  const req = await captured;
  const headers = await replayHeaders(req);
  const body = req.postDataBuffer().toString("latin1");
  const replay = async (ctx, data) => { await ctx.request.post(`${BASE}/etudiants/${none}/acces`, { headers, data: Buffer.from(data, "latin1"), maxRedirects: 0 }); };
  for (const [who, ctx, changes] of [["gérant", g.context, true], ["instructor", m.context, false], ["student", e.context, false]]) {
    const h = user(none).password_hash;
    await replay(ctx, body);
    check(`same request sent by ${who}: ${changes ? "accepted" : "refused"}`, (user(none).password_hash !== h) === changes);
  }
  const forged = body.replace(new RegExp(`(name="[^"]*id"\\r\\n\\r\\n)${none}\\r\\n`), `$1${jean}\r\n`).replace(`plus.tard.${tag}@example.com`, `pirate.${tag}@example.com`);
  const j = user(jean);
  await replay(s.context, forged);
  check("request altered to target an instructor's account: refused", forged !== body && forged.includes(`\r\n\r\n${jean}\r\n`) && JSON.stringify(user(jean)) === JSON.stringify(j));

  await go(page, `/etudiants/${lea}/acces`);
  await page.setViewportSize({ width: 360, height: 780 });
  for (const path of [`/etudiants/${lea}`, `/etudiants/${lea}/acces`]) {
    await go(page, path);
    check(`phone width ${path}: no sideways scroll`, (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
  }
  const errs = [...s.errors, ...g.errors, ...m.errors, ...e.errors];
  check("no console errors", errs.length === 0, errs.slice(0, 4).join(" | "));
} finally {
  await browser.close();
}
