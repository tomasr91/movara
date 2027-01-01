import { expect, test, type Page } from "@playwright/test";

/** De tweede app, op /tempo/. Deelt de bouwstenen met Movara; hier staat wat anders is. */
const errors: string[] = [], FOOD = /voeding|eiwit|kcal|maaltijd/i;
const PAGES = ["/", "/analyse", "/analyse?deel=10km", "/analyse?deel=gewicht", "/analyse?deel=kracht", "/analyse?deel=cardio", "/hardlopen", "/hardlopen/training", "/sportschool", "/sportschool/training", "/activiteiten", "/activiteiten/nieuw", "/coach", "/verslag", "/instellingen", "/instellingen/doelen", "/instellingen/integraties", "/instellingen/gegevens"];
const go = (p: Page, to: string) => p.goto(`/tempo/#${to}`);
async function open(p: Page) { p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); }); await go(p, "/"); await expect(p.getByTestId("loopdoel")).toBeVisible({ timeout: 30_000 }); }
async function all(p: Page) {
  for (const to of PAGES) { await go(p, to); await expect(p.getByRole("heading").first()).toBeVisible(); await expect(p.getByText("Pagina niet gevonden")).toHaveCount(0); const t = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText })); expect(t.over, to).toBeLessThanOrEqual(0); expect(t.text, to).not.toMatch(FOOD); }
}
test.afterEach(() => { expect(errors.splice(0)).toEqual([]); });

test("leeg: eigen naam, doelen staan klaar en elke pagina opent", async ({ page }) => {
  await open(page); await expect(page).toHaveTitle(/Tempo/); await expect(page.getByTestId("loopdoel")).toContainText("10 km op 9 km/u"); await expect(page.getByTestId("loopdoel")).toContainText("eerste loop");
  const m = await (await page.request.get("/tempo/manifest.webmanifest")).json(); expect(m.short_name).toBe("Tempo"); for (const i of m.icons) expect((await page.request.get(`/tempo/${i.src}`)).ok()).toBe(true);
  await all(page); await go(page, "/instellingen/doelen"); await expect(page.getByRole("button", { name: /^Hoofddoel/ })).toContainText("Vet verliezen"); await go(page, "/instellingen/gegevens");
  // Zonder eigen map zouden twee mensen door elkaar lopen.
  await page.getByLabel("Repo").fill("ik/movara-data"); await page.getByLabel("Sleutel").fill("github_pat_verzonnen"); await page.getByRole("button", { name: "Koppelen" }).click(); await expect(page.getByText(/Zet achter de repo je eigen map/).first()).toBeVisible();
});
test("het loopdoel is aan te passen", async ({ page }) => {
  await open(page); await go(page, "/instellingen/doelen"); await page.getByRole("button", { name: /^Loopdoel/ }).click(); const sheet = page.getByRole("dialog"); await expect(sheet).toContainText("6:40 per kilometer, in totaal 1:06:40");
  await sheet.getByLabel("Snelheid").fill("10"); await sheet.getByRole("button", { name: "Opslaan" }).click(); await expect(sheet).toHaveCount(0); await expect(page.getByRole("button", { name: /^Loopdoel/ })).toContainText("10 km op 10 km/u"); await go(page, "/"); await expect(page.getByTestId("loopdoel")).toContainText("10 km op 10 km/u");
  await go(page, "/instellingen/doelen"); await page.getByRole("button", { name: /^Loopdoel/ }).click(); await page.getByRole("button", { name: "Geen loopdoel" }).click(); await expect(page.getByRole("button", { name: /^Loopdoel/ })).toContainText("Geen doel"); await go(page, "/"); await expect(page.getByText("Zo komen je resultaten binnen")).toBeVisible(); await expect(page.getByTestId("loopdoel")).toHaveCount(0);
});
test("met voorbeeldgegevens: resultaten en tips, los van Movara", async ({ page }) => {
  await open(page); await page.getByRole("button", { name: "Bekijk met voorbeeldgegevens" }).click(); await expect(page.getByTestId("gewicht")).toContainText("kg", { timeout: 30_000 }); await expect(page.getByText("Demo-gegevens.")).toBeVisible(); await expect(page.getByTestId("loopdoel")).toContainText("je doel is 1:06:40");
  const tip = page.getByTestId("tip"); expect(await tip.count()).toBeGreaterThan(0); expect(await tip.count()).toBeLessThanOrEqual(3); await tip.first().getByRole("heading").click(); await expect(tip.first().locator("p").first()).toBeVisible();
  await all(page); await go(page, "/"); await page.getByTestId("laatste").click(); await expect(page).toHaveURL(/verslag/); await page.goto("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible({ timeout: 30_000 });
});
