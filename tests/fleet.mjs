// Vehicle documents: insurance and visite technique states, forms, menu badge, Charges.
import { BASE, check, clean, day, db, launch, loginAs } from "./lib.mjs";

const veh = Object.fromEntries(db.prepare("SELECT id, serie, name FROM vehicles").all().map((v) => [v.serie, v]));

const browser = await launch();
try {
  const { page, errors } = await loginAs(browser, "gerant", "gerant@anis.local");
  const card = (serie) => page.locator("section", { has: page.locator("h2", { hasText: veh[serie].name }) }).first();
  const panel = (serie, title) => card(serie).locator(`section[aria-label="${title}"]`);
  const badge = async () => {
    const el = page.locator('nav[aria-label="Navigation principale"]').first().locator('a[href="/vehicules"] span[title]');
    return (await el.count()) ? { n: clean(await el.locator("span").first().innerText()), label: await el.getAttribute("title"), cls: await el.getAttribute("class") } : null;
  };

  // --- Nothing recorded -------------------------------------------------------------
  await page.goto(`${BASE}/vehicules`, { waitUntil: "networkidle" });
  const panels = await page.locator('section[aria-label="Assurance"]').allInnerTexts();
  check("nothing recorded: 7 vehicles, all insurances 'Non renseignée'", panels.length === 7 && panels.every((t) => t.includes("Non renseignée") && !t.includes("Valide") && !t.includes("jour")), `${panels.length} cards`);
  const visites = await page.locator('section[aria-label="Visite Technique"]').allInnerTexts();
  check("nothing recorded: all visites 'Non renseignée'", visites.length === 7 && visites.every((t) => t.includes("Non renseignée")));
  check("nothing recorded: no compliance badge", (await badge()) === null);
  await page.goto(`${BASE}/gerant`, { waitUntil: "networkidle" });
  const kpi = async () => clean(await page.locator("div", { has: page.locator("p", { hasText: /^Charges$/ }) }).last().locator("xpath=..").innerText());
  check("nothing recorded: charges KPI = pay only, 243.5 → 244 DT", (await kpi()).includes("244 DT"), await kpi());
  await page.goto(`${BASE}/vehicules`, { waitUntil: "networkidle" });

  // --- Modal behaviour ------------------------------------------------------
  const dialog = page.locator("dialog[open]");
  const openAssurance = async (serie) => { await panel(serie, "Assurance").locator("button").click(); await dialog.waitFor(); };
  await openAssurance("261");
  check("modal names the vehicle", (await dialog.innerText()).includes("261 TU 4821"));
  check("modal opens empty when nothing is recorded", (await dialog.locator("input:not([type=hidden])").evaluateAll((els) => els.map((e) => e.value).join(""))) === "");
  await dialog.locator('button[type="submit"]').click();
  await dialog.locator('[role="alert"]').waitFor();
  check("empty form: 5 field errors, nothing saved", (await dialog.locator('[aria-invalid="true"]').count()) === 5 && db.prepare("SELECT assurance_compagnie c FROM vehicles WHERE id=?").get(veh["261"].id).c === null);
  await page.fill("#compagnie", "STAR");
  await page.fill("#numeroPolice", "P-1");
  await page.fill("#dateDebut", day(0));
  await page.fill("#dateExpiration", day(-1));
  await page.fill("#montantAnnuel", "abc");
  await dialog.locator('button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelectorAll('dialog[open] [aria-invalid="true"]').length === 2);
  check("bad date order and bad amount are refused, typed values kept", (await page.inputValue("#compagnie")) === "STAR");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  await openAssurance("261");
  check("reopened modal is clean after Escape", (await page.inputValue("#compagnie")) === "" && (await dialog.locator('[role="alert"]').count()) === 0);
  await page.keyboard.press("Escape");

  // --- The states -----------------------------------------------------------
  const setAssurance = async (serie, { compagnie = "STAR", police, debut = day(-200), exp, montant }) => {
    await openAssurance(serie);
    await page.fill("#compagnie", compagnie);
    await page.fill("#numeroPolice", police);
    await page.fill("#dateDebut", debut);
    await page.fill("#dateExpiration", exp);
    await page.fill("#montantAnnuel", montant);
    await dialog.locator('button[type="submit"]').click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await page.waitForTimeout(300);
  };
  const cases = [
    ["261", { police: "STAR-261", exp: day(31), montant: "950" }, "Valide", "31 jours restants"],
    ["249", { compagnie: "GAT", police: "GAT-249", exp: day(30), montant: "1 100,500" }, "À renouveler", "30 jours restants"],
    ["252", { compagnie: "COMAR", police: "COM-252", exp: day(0), montant: "870.25" }, "À renouveler", "Expire aujourd'hui · 0 jour restant"],
    ["247", { compagnie: "AMI", police: "AMI-247", exp: day(-1), montant: "700" }, "Expirée", "Expirée depuis 1 jour"],
  ];
  for (const [serie, data, status, days] of cases) {
    await setAssurance(serie, data);
    const t = clean(await panel(serie, "Assurance").innerText());
    check(`insurance ${data.exp} → ${status}`, t.includes(status) && t.includes(days) && t.includes(data.police) && t.includes(data.compagnie ?? "STAR"), t);
  }
  const missing = clean(await panel("238", "Assurance").innerText());
  check("insurance missing → Non renseignée", missing.includes("Non renseignée") && !missing.includes("Valide"), missing);
  let b = await badge();
  check("badge counts 3 insurances (30 days, today, expired), red", b?.n === "3" && b.cls.includes("bg-red-600"), JSON.stringify(b?.label));

  // Visite Technique joins the same count.
  await panel("261", "Visite Technique").locator("button").click();
  await dialog.waitFor();
  await page.fill("#derniereVisite", day(1));
  await page.fill("#prochaineVisite", day(10));
  await dialog.locator('button[type="submit"]').click();
  await dialog.locator('[role="alert"]').waitFor();
  check("a visite dated in the future is refused", (await dialog.innerText()).includes("futur"));
  await page.fill("#derniereVisite", day(-355));
  await dialog.locator('button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  await page.waitForTimeout(300);
  const vt = clean(await panel("261", "Visite Technique").innerText());
  check("visite in 10 days → À renouveler", vt.includes("À renouveler") && vt.includes("10 jours restants"), vt);
  b = await badge();
  check("badge counts both documents: 4", b?.n === "4", b?.label);
  check("confirmation message shown", await page.locator('p[role="status"]', { hasText: "Visite technique enregistrée" }).isVisible());

  await page.goto(`${BASE}/gerant`, { waitUntil: "networkidle" });
  check("charges KPI = 950 + 1100.5 + 870.25 + 700 + pay 243.5 = 3 864 DT", (await kpi()).includes("3 864 DT"), await kpi());

  // Renewal: prefilled, then replaced.
  await page.goto(`${BASE}/vehicules`, { waitUntil: "networkidle" });
  await openAssurance("247");
  check("renewal modal is prefilled", (await page.inputValue("#compagnie")) === "AMI" && (await page.inputValue("#numeroPolice")) === "AMI-247" && (await page.inputValue("#montantAnnuel")) === "700");
  await page.keyboard.press("Escape");
  await setAssurance("247", { compagnie: "AMI", police: "AMI-247-B", debut: day(0), exp: day(365), montant: "720" });
  const renewed = clean(await panel("247", "Assurance").innerText());
  check("renewed insurance → Valide", renewed.includes("Valide") && renewed.includes("365 jours restants"), renewed);
  b = await badge();
  check("badge drops to 3 and turns amber", b?.n === "3" && b.cls.includes("bg-amber-400"), b?.label);

  // --- Mobile + other roles -------------------------------------------------
  const mob = await loginAs(browser, "secretariat", "secretariat@anis.local", { width: 375, height: 812 });
  await mob.page.goto(`${BASE}/vehicules`, { waitUntil: "networkidle" });
  const overflow = await mob.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("secrétariat can open it; no horizontal overflow at 375px", overflow <= 0 && (await mob.page.locator("h1").innerText()) === "Véhicules", `overflow ${overflow}`);
  await mob.page.locator('section[aria-label="Assurance"] button').first().click();
  await mob.page.waitForTimeout(300);
  for (const [espace, email] of [["moniteur", "karim.belhadj@anis.local"], ["etudiant", "thomas.martin@anis.local"]]) {
    const s = await loginAs(browser, espace, email);
    await s.page.goto(`${BASE}/vehicules`, { waitUntil: "networkidle" });
    check(`${espace} cannot open /vehicules`, !s.page.url().includes("/vehicules"), s.page.url());
  }
  check("no console errors", errors.length === 0 && mob.errors.length === 0, [...errors, ...mob.errors].join(" | ").slice(0, 400));
} finally {
  await browser.close();
}
