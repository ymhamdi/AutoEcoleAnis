// Payments: recording, receipts, overpayment, cancellation, totals everywhere, access. Expects a database without numbered payments.
import { BASE, check, clean, day, db, launch, loginAs, uid } from "./lib.mjs";

const S = { mehdi: uid("mehdi.gharbi"), thomas: uid("thomas.martin"), lea: uid("lea.bernard"), hatem: uid("hatem.jlassi"), sami: uid("sami.ferchichi"), youssef: uid("youssef.jebali") };
const year = day(0).slice(0, 4);
const balance = (id) => db.prepare("SELECT COALESCE(SUM(amount_millimes),0) b FROM payments WHERE student_id=? AND cancelled_at IS NULL").get(id).b / 1000;
const count = () => db.prepare("SELECT COUNT(*) n FROM payments").get().n;
const last = () => db.prepare("SELECT * FROM payments ORDER BY id DESC LIMIT 1").get();

const browser = await launch();
try {
  const { page, context, errors } = await loginAs(browser, "secretariat", "secretariat@anis.local");
  const g = await loginAs(browser, "gerant", "gerant@anis.local");
  const tile = async (p, label) => clean(await p.locator("p", { hasText: new RegExp(`^${label}$`) }).first().locator("xpath=../..").innerText());
  const form = page.locator("#quickPaymentModal[open]");
  const receipt = page.locator("#receiptModal[open]");
  const warn = page.locator("#overpaid[open]");
  const go = (path, p = page) => p.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  const fill = async ({ student, montant, date, mode }) => {
    if (student) await page.selectOption("#studentId", String(student));
    if (montant !== undefined) await page.fill("#montant", montant);
    if (date) await page.fill("#date", date);
    if (mode) await page.selectOption("#mode", mode);
  };
  const submit = async () => {
    await form.locator("button", { hasText: /^Enregistrer$/ }).click();
    await page.waitForFunction(() => !document.querySelector("#quickPaymentModal button[type=submit]:disabled") && (document.querySelector("#receiptModal[open]") || document.querySelector("#overpaid[open]") || document.querySelector("#quickPaymentModal [role=alert]")), null, { timeout: 30000 });
    await page.waitForTimeout(150);
  };
  const open = async () => { await page.getByRole("button", { name: "Enregistrer un paiement" }).click(); await form.waitFor(); };
  const closeReceipt = async () => { await receipt.locator("button", { hasText: "Fermer" }).click(); await page.waitForFunction(() => !document.querySelector("#receiptModal")); };

  // --- Old data -----------------------------------------------------------------
  await go("/gerant", g.page);
  const owedBefore = await tile(g.page, "Reste à encaisser");
  const monthBefore = await tile(g.page, "Encaissé ce mois");
  await go("/paiements");
  const owed = -Object.values(db.prepare("SELECT SUM(amount_millimes) b FROM payments GROUP BY student_id HAVING b < 0").all()).reduce((s, r) => s + r.b, 0) / 1000;
  const owedText = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(owed).replace(/\s/g, " ");
  check("same 'Reste à encaisser' on both pages and in the database", (await tile(page, "Reste à encaisser")).includes(`${owedText} DT`) && owedBefore.includes(`${owedText} DT`), owedBefore);
  await page.getByRole("button", { name: /^Reçu :/ }).first().click();
  await receipt.waitFor();
  check("a payment from before: receipt without an invented number", (await receipt.innerText()).includes("Sans numéro"));
  await closeReceipt();

  // --- Validation ------------------------------------------------------------------
  let n = count();
  await open();
  await submit();
  check("empty form refused: student and amount", (await form.locator('[aria-invalid="true"]').count()) === 2);
  for (const bad of ["abc", "0", "-50", "1.500", "12,3456"]) {
    await fill({ student: S.mehdi, montant: bad });
    await submit();
    check(`amount "${bad}" refused`, (await page.locator("#montant-error").count()) === 1 && (await receipt.count()) === 0, clean(await page.locator("#montant-error").innerText()));
  }
  await fill({ montant: "300", date: day(1) });
  await submit();
  check("future date refused", (await page.locator("#date-error").innerText()).includes("futur"));
  check("nothing saved so far", count() === n);

  // --- Normal payment ----------------------------------------------------------------
  const before = balance(S.mehdi);
  await fill({ montant: "300", date: day(0) });
  await submit();
  let t = clean(await receipt.innerText());
  check("payment saved, receipt opens", count() === n + 1 && t.includes(`N° ${year}-0001`) && t.includes("Mehdi Gharbi") && t.includes("300,00 DT") && t.includes("Espèces"), t);
  check("receipt: remaining after this payment", t.includes(`Reste à payer ${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2 }).format(-before - 300).replace(/\s/g, " ")} DT`));
  check("balance moved by exactly 300", balance(S.mehdi) === before + 300);
  await page.emulateMedia({ media: "print" });
  const visible = await page.evaluate(() => [...document.body.children].filter((e) => getComputedStyle(e).display !== "none" && e.tagName !== "SCRIPT").map((e) => e.id || e.tagName));
  check("printing shows only the receipt", visible.length === 1 && visible[0] === "receiptModal", visible.join(","));
  await page.emulateMedia({ media: null });
  await closeReceipt();
  check("confirmation message", (await page.locator('main p[role="status"]').first().innerText()).includes("Mehdi Gharbi"));
  await go("/gerant", g.page);
  const euros = (s) => Number(/([\d ]+) DT/.exec(s)[1].replace(/ /g, ""));
  check("gérant: month +300, remaining -300", euros(await tile(g.page, "Encaissé ce mois")) === euros(monthBefore) + 300 && euros(await tile(g.page, "Reste à encaisser")) === euros(owedBefore) - 300);

  // --- Overpayment ---------------------------------------------------------------------
  n = count();
  const owes = -balance(S.thomas);
  await open();
  await fill({ student: S.thomas, montant: "3000", mode: "cheque" });
  check("form shows what the student owes", (await page.locator("#studentId-hint").innerText()).includes("30,00"), await page.locator("#studentId-hint").innerText());
  await submit();
  check("overpayment: warning, nothing saved", (await warn.count()) === 1 && count() === n, clean(await warn.innerText()));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("Escape closes only the warning, the form stays", (await warn.count()) === 0 && (await form.count()) === 1 && (await page.inputValue("#montant")) === "3000");
  await page.focus("#montant");
  await page.keyboard.press("Enter");
  await warn.waitFor();
  check("Enter in the amount asks again instead of confirming", count() === n);
  await warn.locator("button", { hasText: "Annuler" }).click();
  await fill({ montant: String(owes) });
  await submit();
  check("exact remaining amount: no warning", (await receipt.count()) === 1 && balance(S.thomas) === 0 && last().mode === "cheque" && last().receipt_number === `${year}-0002`);
  await closeReceipt();
  await open();
  await fill({ student: S.thomas, montant: "10,505" });
  await submit();
  await warn.locator("button", { hasText: "Enregistrer quand même" }).click();
  await receipt.waitFor();
  t = clean(await receipt.innerText());
  check("confirmed overpayment: credit shown, exact to the millime", t.includes("Avoir 10,505 DT") && t.includes("Reste à payer 0,00 DT") && last().amount_millimes === 10505, t);
  await closeReceipt();
  const creditId = last().id;

  // --- Cancellation ----------------------------------------------------------------------
  const stale = await context.newPage();
  await stale.goto(`${BASE}/paiements`, { waitUntil: "networkidle" });
  const cancelModal = page.locator("#cancelPaymentModal[open]");
  await page.getByRole("button", { name: /^Annuler le paiement : 10,505/ }).click();
  await cancelModal.waitFor();
  await cancelModal.locator("button", { hasText: "Annuler le paiement" }).click();
  await cancelModal.locator("#reason-error").waitFor();
  check("cancelling requires a reason", (await cancelModal.locator("#reason-error").innerText()).includes("motif"));
  await page.fill("#reason", "Erreur de montant");
  await cancelModal.locator("button", { hasText: "Annuler le paiement" }).click();
  await page.waitForFunction(() => !document.querySelector("#cancelPaymentModal"));
  await page.waitForTimeout(300);
  const row = db.prepare("SELECT * FROM payments WHERE id=?").get(creditId);
  check("cancelled: kept on record with who, when and why", row.cancelled_at && row.cancel_reason === "Erreur de montant" && row.cancelled_by === uid("secretariat") && row.receipt_number === `${year}-0003`);
  check("cancelled payment no longer counts", balance(S.thomas) === 0);
  const li = page.locator("li", { hasText: `reçu ${year}-0003` });
  check("shown as Annulé with its reason, no more buttons", clean(await li.innerText()).includes("Annulé") && clean(await li.innerText()).includes("Erreur de montant") && (await li.locator("button").count()) === 0, clean(await li.innerText()));
  await stale.getByRole("button", { name: /^Annuler le paiement : 10,505/ }).click();
  await stale.fill("#reason", "Encore");
  await stale.locator("#cancelPaymentModal button", { hasText: "Annuler le paiement" }).click();
  await stale.locator("#reason-error").waitFor();
  check("cancelling twice from an old tab is refused", (await stale.locator("#reason-error").innerText()).includes("déjà annulé") && db.prepare("SELECT cancel_reason r FROM payments WHERE id=?").get(creditId).r === "Erreur de montant");

  await stale.close();

  // --- From the dossier, backdated ----------------------------------------------------------
  await go("/gerant", g.page);
  const month0 = euros(await tile(g.page, "Encaissé ce mois"));
  await go(`/etudiants/${S.lea}`);
  await page.getByRole("button", { name: "Encaisser" }).click();
  await form.waitFor();
  check("dossier: student already chosen", (await page.inputValue("#studentId")) === String(S.lea));
  await fill({ montant: "50", date: day(-40), mode: "virement" });
  await submit();
  check("number after a cancelled one is not reused", last().receipt_number === `${year}-0004`, last().receipt_number);
  await closeReceipt();
  await go("/gerant", g.page);
  check("backdated payment doesn't count in this month", euros(await tile(g.page, "Encaissé ce mois")) === month0);
  const fin = clean(await page.locator("section", { has: page.locator("h2", { hasText: "Finances" }) }).innerText());
  check("dossier updated", /Reste à payer 150 ?DT/.test(fin) && fin.includes(`reçu ${year}-0004`), fin.slice(0, 160));

  // --- Two people at once ---------------------------------------------------------------------
  n = count();
  const both = [[page, S.hatem], [g.page, S.sami]];
  for (const [p, s] of both) {
    await go("/paiements", p);
    await p.getByRole("button", { name: "Enregistrer un paiement" }).click();
    await p.selectOption("#studentId", String(s));
    await p.fill("#montant", "20");
  }
  await Promise.all(both.map(([p]) => p.locator("#quickPaymentModal button", { hasText: /^Enregistrer$/ }).click()));
  await Promise.all(both.map(([p]) => p.locator("#receiptModal[open]").waitFor()));
  const nums = db.prepare("SELECT receipt_number r FROM payments ORDER BY id DESC LIMIT 2").all().map((r) => r.r).sort();
  check("two simultaneous payments get different numbers", count() === n + 2 && nums.join() === `${year}-0005,${year}-0006`, nums.join());
  await closeReceipt();

  // --- Access ------------------------------------------------------------------------------------
  let captured = null;
  page.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) captured = { url: r.url(), headers: r.headers(), data: r.postDataBuffer() }; });
  await open();
  await fill({ student: S.youssef, montant: "5" });
  await submit();
  await closeReceipt();
  n = count();
  const replay = async (ctx) => { const headers = Object.fromEntries(Object.entries(captured.headers).filter(([k]) => k !== "cookie" && !k.includes("request-id"))); return ctx.request.post(captured.url, { headers, data: captured.data, maxRedirects: 0 }); };
  await replay(context);
  check("control: the replayed request works for the secrétariat", count() === n + 1);
  for (const [espace, email] of [["moniteur", "karim.belhadj@anis.local"], ["etudiant", "thomas.martin@anis.local"]]) {
    const s = await loginAs(browser, espace, email);
    await go("/paiements", s.page);
    check(`${espace} can't open /paiements`, !s.page.url().includes("/paiements"), s.page.url());
    n = count();
    const r = await replay(s.context);
    check(`${espace} can't record a payment by direct request`, count() === n, `HTTP ${r.status()}`);
    if (espace === "moniteur") {
      await go(`/etudiants/${S.lea}`, s.page);
      const body = await s.page.locator("main").innerText();
      check("moniteur sees no finances in a dossier", !/finances|encaisser|reçu/i.test(body));
    } else {
      const body = clean(await s.page.locator("main").innerText());
      check("student dashboard ignores the cancelled payment", !body.includes("10,505") && body.includes("Solde 0,00 DT"));
    }
  }

  // --- Search, mobile, other views -------------------------------------------------------------------
  await go(`/paiements?q=${year}-0004`);
  check("search by receipt number", (await page.locator("li", { hasText: "Léa Bernard" }).count()) === 1 && (await page.locator("section", { hasText: "Paiements reçus" }).locator("li").count()) === 1);
  await go("/paiements?q=lea");
  check("search without accents finds Léa", (await page.locator("main li", { hasText: "Léa Bernard" }).count()) >= 2);
  const mob = await loginAs(browser, "gerant", "gerant@anis.local", { width: 375, height: 812 });
  for (const p of ["/paiements", `/etudiants/${S.lea}`]) {
    await go(p, mob.page);
    check(`no horizontal overflow at 375px: ${p}`, (await mob.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
  }
  await go("/paiements", mob.page);
  await mob.page.evaluate(() => document.querySelector("main li").closest("section").scrollIntoView());
  check("no console errors", errors.length + g.errors.length + mob.errors.length === 0, [...errors, ...g.errors, ...mob.errors].join(" | ").slice(0, 400));
} finally {
  await browser.close();
}
