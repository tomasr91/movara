import { expect, test, type Page } from "@playwright/test";

/** De app van de tweede persoon, op /twee/: gelijk aan Movara, zonder voeding en met eigen doelen. */
const errors: string[] = [], FOOD = /voeding|eiwit|kcal|maaltijd/i;
const PAGES = ["/", "/analyse", "/analyse?deel=gewicht", "/analyse?deel=kracht", "/analyse?deel=cardio", "/analyse?deel=loopdoel", "/analyse?deel=voeding", "/hardlopen", "/hardlopen/training", "/sportschool", "/sportschool/training", "/activiteiten", "/activiteiten/nieuw", "/coach", "/week", "/verslag", "/instellingen", "/instellingen/doelen", "/instellingen/integraties", "/instellingen/gegevens"];
const go = (p: Page, to: string) => p.goto(`/twee/#${to}`), nav = (p: Page) => p.getByRole("navigation").filter({ hasText: "Activiteiten" }).first();
async function open(p: Page) { p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); }); await go(p, "/"); await expect(p.getByText("Begin met je eerste gegevens")).toBeVisible({ timeout: 30_000 }); }
async function all(p: Page) {
  for (const to of PAGES) { await go(p, to); await expect(p.getByRole("heading").first()).toBeVisible(); await expect(p.getByText("Pagina niet gevonden")).toHaveCount(0); const t = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText })); expect(t.over, to).toBeLessThanOrEqual(0); expect(t.text, to).not.toMatch(FOOD); }
}
test.afterEach(() => { expect(errors.splice(0)).toEqual([]); });

test("leeg: zelfde app, eigen doelen staan klaar en elke pagina opent", async ({ page }) => {
  await open(page); await expect(page).toHaveTitle(/Movara/); await expect(page.getByText("Afgelopen 7 dagen")).toBeVisible();
  const m = await (await page.request.get("/twee/manifest.webmanifest")).json(); expect(m.name).toBe("Movara 2"); expect(m.short_name).toBe("Movara 2"); expect(m.id).not.toBe((await (await page.request.get("/manifest.webmanifest")).json()).id); for (const i of m.icons) expect((await page.request.get(`/twee/${i.src}`)).ok()).toBe(true);
  await all(page); await go(page, "/instellingen/doelen"); await expect(page.getByRole("button", { name: /^Hoofddoel/ })).toContainText("Vet verliezen"); await expect(page.getByRole("button", { name: /^Loopdoel/ })).toContainText("10 km op 9 km/u"); await expect(page.getByRole("button", { name: /^Herhalingen per set/ })).toContainText("Hooguit 15"); await go(page, "/instellingen/gegevens");
  // Zonder eigen map zouden twee mensen door elkaar lopen.
  await page.getByLabel("Repo").fill("ik/movara-data"); await page.getByLabel("Sleutel").fill("github_pat_verzonnen"); await page.getByRole("button", { name: "Koppelen" }).click(); await expect(page.getByText(/Zet achter de repo je eigen map/).first()).toBeVisible();
});
test("het loopdoel is aan te passen", async ({ page }) => {
  await open(page); await go(page, "/instellingen/doelen"); await page.getByRole("button", { name: /^Loopdoel/ }).click(); const sheet = page.getByRole("dialog"); await expect(sheet).toContainText("6:40 per kilometer, in totaal 1:06:40");
  await sheet.getByLabel("Snelheid").fill("10"); await sheet.getByRole("button", { name: "Opslaan" }).click(); await expect(sheet).toHaveCount(0); await expect(page.getByRole("button", { name: /^Loopdoel/ })).toContainText("10 km op 10 km/u");
  await page.getByRole("button", { name: /^Loopdoel/ }).click(); await page.getByRole("button", { name: "Geen loopdoel" }).click(); await expect(page.getByRole("button", { name: /^Loopdoel/ })).toContainText("Geen doel");
});
test("een gewicht is als doel te kiezen, in Movara niet", async ({ page }) => {
  await open(page); await go(page, "/instellingen/doelen"); const row = page.getByRole("button", { name: /^Gewicht/ }); await expect(row).toContainText("Geen doel"); await row.click(); const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Doel voor gewicht").fill("70,5"); await sheet.getByRole("button", { name: "Opslaan" }).click(); await expect(sheet).toHaveCount(0); await expect(row).toContainText("70,5 kg");
  await page.goto("/#/instellingen/doelen"); await expect(page.getByRole("button", { name: /^Spier/ })).toBeVisible({ timeout: 30_000 }); await expect(page.getByRole("button", { name: /^Gewicht/ })).toHaveCount(0);
});
test("met demo-gegevens: dezelfde onderdelen als Movara, min voeding", async ({ page }) => {
  await open(page); await page.getByRole("button", { name: /demo/i }).click(); await expect(page.getByText("Demo-gegevens.")).toBeVisible({ timeout: 30_000 }); await expect(page.getByRole("navigation", { name: "Waar op letten" }).getByRole("link")).toHaveText([/Gym/, /Hardlopen/, /Deze week/]); await expect(page.getByTestId("gewichtsdoel")).toContainText(/kg, gemiddeld over 7 dagen.*Doel/s); const tabs = await nav(page).innerText();
  await go(page, "/analyse"); await expect(page.getByTestId("onderdeel")).toHaveCount(3); await expect(page.getByTestId("loopdoel")).toContainText(/10 km op 9 km\/u.*vol te houden.*Verste loop.*Verwachte snelheid op 10 km.*doel 9/s); await page.getByTestId("loopdoel").click(); await expect(page.getByRole("heading", { name: "Hoe ver je komt" })).toBeVisible(); await all(page);
  // Zonder nadruk op armen en schouders is het rondje genoeg.
  await go(page, "/sportschool"); await expect(page.getByTestId("samenvatting")).toContainText("Alle apparaten"); await expect(page.getByText(/ussendoor of erna/)).toHaveCount(0);
  await go(page, "/sportschool/training"); await expect(page.getByTestId("losse-sets")).toBeVisible(); await expect(page.getByTestId("extra")).toHaveCount(0); await expect(page.getByTestId("thuis")).toHaveCount(0);
 
  await page.goto("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible({ timeout: 30_000 }); await page.goto("/#/analyse"); await expect(page.getByTestId("onderdeel")).toHaveCount(4); await expect(page.getByTestId("loopdoel")).toHaveCount(0); await page.goto("/#/"); await expect(page.getByTestId("eiwit")).toBeVisible(); await expect(page.getByTestId("gewichtsdoel")).toHaveCount(0); expect(await nav(page).innerText()).toBe(tabs);
});
