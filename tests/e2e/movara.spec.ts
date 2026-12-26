import { expect, test, type Page } from "@playwright/test";
import { flows, iso } from "./flows";
import { PASSWORD, TOKEN } from "../../playwright.config";

// De tests bouwen op elkaar voort, zoals een gebruiker zijn historie opbouwt.
test.describe.configure({ mode: "serial" });
let page: Page;
const errors: string[] = [];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterAll(async () => { await page.close(); expect(errors).toEqual([]); });

const f = flows({ page: () => page, prefix: "", inDemo: async () => expect((await (await page.request.get("/api/export")).json()).demo).toBe(true) });

test("dicht zonder wachtwoord, open met wachtwoord", async () => {
  await page.goto("/activiteiten"); await expect(page).toHaveURL(/login/);
  expect((await page.request.get("/api/export")).status()).not.toBe(200);
  await page.getByLabel("Wachtwoord").fill("verkeerd"); await page.getByRole("button", { name: "Inloggen" }).click();
  await expect(page.locator("form [role=alert]")).toBeVisible();
  await page.getByLabel("Wachtwoord").fill(PASSWORD); await page.getByRole("button", { name: "Inloggen" }).click();
  await expect(page).toHaveURL(/\/activiteiten$/);
});

f.basis();

test("import herkent dubbelen en weigert een verkeerd token", async () => {
  const post = (t: string, data: object) => page.request.post("/api/import", { headers: { authorization: `Bearer ${t}` }, data });
  expect((await post("fout", {})).status()).toBe(401);
  const run = (id: string, start: string) => ({ source: "apple_health", activities: [{ id, sport: "running", start, duration_s: 1800, distance_m: 5000 }], weights: [{ date: iso(5), kg: 81 }] }), at = `${iso(5)}T07:00:00Z`;
  expect((await post(TOKEN, run("a1", at))).ok()).toBe(true); expect((await post(TOKEN, run("a1", at))).ok()).toBe(true);
  await page.goto(`/activiteiten?dag=${iso(5)}`); await expect(page.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])')).toHaveCount(1);
  expect((await post(TOKEN, { activities: [{ id: "x", sport: "running", start: "gisteren", duration_s: 1 }] })).status()).toBe(422);
});

test("garmin synchroniseren tegen de nagebootste server", async () => {
  await page.goto("/instellingen/integraties"); await page.getByRole("button", { name: "Synchroniseren" }).click();
  await expect(page.getByText("Gekoppeld")).toBeVisible(); await page.goto(`/activiteiten?dag=${iso(3)}`); await expect(page.getByText("Garminloop")).toBeVisible();
  expect((await page.request.get("/api/cron", { headers: { authorization: "Bearer fout" } })).status()).toBe(401);
  expect((await page.request.get("/api/cron", { headers: { authorization: `Bearer ${TOKEN}` } })).ok()).toBe(true);
});

test("export bevat eigen gegevens", async () => {
  const j = await (await page.request.get("/api/export")).json(); expect(j.demo).toBe(false); expect(j.activities.length).toBeGreaterThanOrEqual(6); expect(j.workouts).toEqual([]);
  for (const k of ["activiteiten", "sets", "voeding", "gewicht"]) expect(await (await page.request.get(`/api/export?soort=${k}`)).text()).toContain(";");
});

f.coach();

test("uitloggen", async () => { await page.goto("/instellingen"); await page.getByRole("button", { name: "Uitloggen" }).click(); await expect(page).toHaveURL(/login/); await page.goto("/"); await expect(page).toHaveURL(/login/); });
