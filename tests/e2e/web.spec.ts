import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { flows, iso } from "./flows";

test.describe.configure({ mode: "serial" });
let ctx: BrowserContext, page: Page;
const errors: string[] = [], TOKEN = "github_pat_verzonnen_voor_de_test";
const watch = (p: Page) => { p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|\[ai\]/.test(m.text())) errors.push(m.text()); }); return p; };

/** Nagebootste privé-repo, gedeeld door de toestellen in deze test. */
const repo = new Map<string, { sha: string; content: string }>();
let commits = 0, secret = true;
async function services(c: BrowserContext) {
  await c.route("https://api.github.com/**", async (r) => {
    const q = r.request(), path = new URL(q.url()).pathname.replace("/repos/ik/movara-data", ""), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, json: body });
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    if (q.headers().authorization !== `Bearer ${TOKEN}`) return json(401, {});
    if (!path) return json(200, { private: secret });
    if (path.startsWith("/git/blobs/")) return json(200, { content: [...repo.values()].find((f) => f.sha === path.slice(11))!.content });
    const name = decodeURIComponent(path.replace("/contents/", "")), f = repo.get(name), body = q.postDataJSON() as { sha?: string; content: string } | null;
    if (q.method() === "PUT") { if (f?.sha !== body!.sha) return json(409, {}); const sha = `sha${++commits}`; repo.set(name, { sha, content: body!.content }); return json(200, { content: { sha } }); }
    if (q.method() === "DELETE") { repo.delete(name); return json(200, {}); }
    if (f) return json(200, f.content.length > 1_300_000 ? { sha: f.sha, encoding: "none", content: "" } : { sha: f.sha, encoding: "base64", content: f.content });
    const dir = [...repo].filter(([k]) => k.startsWith(`${name}/`)).map(([k, v]) => ({ name: k.slice(name.length + 1), sha: v.sha }));
    return dir.length ? json(200, dir) : json(404, {});
  });
  await c.route("https://api.anthropic.com/**", async (r) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    const u = new URL(r.request().url()), a = await fetch(`http://localhost:3299${u.pathname}${u.search}`, { method: "POST", headers: { "content-type": "application/json" }, body: r.request().postData() });
    await r.fulfill({ status: a.status, headers: { ...cors, "content-type": a.headers.get("content-type")! }, body: await a.text() });
  });
}
const saved = () => JSON.parse(Buffer.from(repo.get("data/movara.json")!.content, "base64").toString()) as { docs: Record<string, { row: Record<string, unknown> }> };
const count = (t: string) => Object.keys(saved().docs).filter((k) => k.startsWith(`${t}/`)).length;
async function link(p: Page) {
  await p.goto("/#/instellingen/gegevens"); await p.getByLabel("Repo").fill("ik/movara-data"); await p.getByLabel("Sleutel").fill(TOKEN); await p.getByRole("button", { name: "Koppelen" }).click();
}
const save = async (p: Page) => { await p.goto("/#/instellingen/gegevens"); await p.getByRole("button", { name: "Nu bewaren" }).click(); await expect(p.getByText("Bewaard", { exact: true }).last()).toBeVisible(); await p.reload(); await expect(p.getByText("Gekoppeld", { exact: true })).toBeVisible(); };

test.beforeAll(async ({ browser }) => { ctx = await browser.newContext(); await services(ctx); page = watch(await ctx.newPage()); });
test.afterAll(async () => { await ctx.close(); expect(errors).toEqual([]); });

test("opent zonder login en is installeerbaar", async () => {
  await page.goto("/"); await expect(page.getByText("Begin met je eerste gegevens")).toBeVisible({ timeout: 30_000 });
  const m = await (await page.request.get("/manifest.webmanifest")).json(); expect(m.display).toBe("standalone");
  await page.evaluate(() => navigator.serviceWorker.ready);
});

const f = flows({ page: () => page, prefix: "/#" });
f.basis();

test("werkt offline en houdt de gegevens vast", async () => {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await ctx.setOffline(true); await page.goto("/#/activiteiten"); await page.reload();
  await expect(page.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])')).toHaveCount(3); await ctx.setOffline(false);
});

test("terugknop en scrollstand", async () => {
  await page.goto("/#/coach"); await page.goto("/#/activiteiten"); await page.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])').first().click(); await expect(page).toHaveURL(/activiteiten\/0/);
  await page.goBack(); await expect(page.getByTestId("heatmap")).toBeVisible(); await page.goBack(); await expect(page.getByRole("heading", { name: "Coach" })).toBeVisible();
});

test("bewaren in een privé-repo, en een openbare wordt geweigerd", async () => {
  secret = false; await link(page); await expect(page.getByText(/repo is openbaar/)).toBeVisible();
  secret = true; await link(page); await expect(page.getByText("Gekoppeld", { exact: true })).toBeVisible();
  expect(count("activities")).toBeGreaterThanOrEqual(5); expect(count("workouts")).toBe(0); expect(JSON.stringify(saved())).not.toContain(TOKEN);
});

test("Garmin uit de repo komt binnen, één keer", async () => {
  const raw = { at: new Date().toISOString(), activities: [{ activityId: 77, activityName: "Garminloop", startTimeGMT: `${iso(9)} 07:00:00`, duration: 1800, distance: 5000, activityType: { typeKey: "running" } }], nights: [{ calendarDate: iso(1), values: { sleepTimeSeconds: 27000 } }] };
  repo.set("inbox/garmin.json", { sha: "g1", content: Buffer.from(JSON.stringify(raw)).toString("base64") });
  await save(page); await save(page); await page.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(page.getByText("Garminloop")).toHaveCount(1);
  await page.goto("/#/instellingen/integraties"); await expect(page.getByText(/1 nieuw, 0 bijgewerkt/)).toBeVisible();
});

test("tweede toestel krijgt alles, en wijzigingen aan twee kanten blijven behouden", async ({ browser }) => {
  test.setTimeout(90_000);
  const c2 = await browser.newContext(); await services(c2); const two = watch(await c2.newPage());
  await two.goto("/"); await expect(two.getByText("Begin met je eerste gegevens")).toBeVisible({ timeout: 30_000 });
  await link(two); await expect(two.getByText("Gekoppeld", { exact: true })).toBeVisible({ timeout: 20_000 });
  await two.goto("/#/activiteiten"); await expect(two.locator('main a[href*="/activiteiten/"][href*="-"]:not([href*="nieuw"])')).toHaveCount(3); await two.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(two.getByText("Garminloop")).toBeVisible();
  await two.goto("/#/lichaam"); await expect(two.getByText("80,5").first()).toBeVisible();
  // Toestel twee voegt een gewicht toe en gooit een activiteit weg, toestel een voegt eiwit toe.
  await two.getByRole("button", { name: /Gewicht/ }).first().click(); await two.getByRole("dialog").getByLabel("Datum").fill(iso(3)); await two.getByRole("dialog").getByLabel("Gewicht").fill("82"); await two.getByRole("dialog").getByRole("button", { name: "Opslaan" }).click(); await expect(two.getByRole("dialog")).toHaveCount(0);
  await two.goto(`/#/activiteiten?dag=${iso(9)}`); await two.getByText("Garminloop").click(); await two.getByRole("button", { name: /verwijderen/i }).click(); await expect(two).toHaveURL(/activiteiten$/);
  await page.goto("/#/"); await page.getByRole("button", { name: "Iets anders" }).click(); await page.getByRole("dialog").getByText("Los eiwit", { exact: true }).click(); await page.getByRole("dialog").getByLabel("Eiwit").fill("11"); await page.getByRole("dialog").getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
  await save(two); await save(page); await save(two);
  expect(count("body_weights")).toBe(2); expect(count("meal_entries")).toBe(3);
  await page.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(page.getByTestId("heatmap")).toBeVisible(); await expect(page.getByText("Garminloop")).toHaveCount(0);
  await two.goto("/#/"); await expect(two.locator("main").getByText(/^76/).first()).toBeVisible();
  const before = commits; await save(page); await save(two); expect(commits).toBe(before);
  await c2.close();
});

test("één venster tegelijk", async () => {
  const other = watch(await ctx.newPage()); await other.goto("/#/activiteiten"); await expect(other.getByTestId("heatmap")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Movara staat ergens anders open")).toBeVisible(); await other.close();
  await page.getByRole("button", { name: "Hier verdergaan" }).click(); await page.goto("/#/activiteiten"); await expect(page.getByTestId("heatmap")).toBeVisible({ timeout: 15_000 });
});

test("COMMIT uit de repo wordt een training met sets, en alleen een vollediger versie vervangt hem", async () => {
  const at = `${iso(12)}T17:40:00Z`, set = (reps: number, kg: number) => ({ reps: { value: reps }, weight: { value: kg, unit: "kg" } });
  const tested = (days: number, kg: number) => ({ createdAt: `${iso(days)}T17:50:00Z`, timezone: "Europe/Amsterdam", source: "fitness_machine", strength: { value: kg }, exercise: { label: "EGYM Chest Press" } });
  const put = (sha: string, chest: unknown[]) => repo.set("inbox/commit.json", { sha, content: Buffer.from(JSON.stringify({ at: new Date().toISOString(), strength: [tested(100, 70), tested(50, 74), tested(12, 77)], workouts: [{ code: "w1", completedAt: at, timezone: "Europe/Amsterdam", exercises: [["EGYM Chest Press", chest], ["EGYM Abdominal Crunch", [set(15, 35)]]].map(([name, sets]) => ({ name, completedAt: at, source: { code: "fitness_machine" }, attributes: { sets_of_reps_and_weight_or_duration_and_weight: sets } })) }] })).toString("base64") });
  const open = async () => { await page.goto(`/#/activiteiten?dag=${iso(12)}`); await expect(page.getByText("COMMIT-training")).toHaveCount(1); await page.getByText("COMMIT-training").click(); await expect(page.getByText("Bron: COMMIT")).toBeVisible(); };
  put("c1", [set(10, 42.5)]); await save(page); await open(); await expect(page.getByText("Chest press (machine)").first()).toBeVisible(); await expect(page.getByText("Abdominal crunch (machine)").first()).toBeVisible(); await expect(page.locator("main")).toContainText("42,5");
  put("c2", [set(10, 42.5), set(9, 47.5)]); await save(page); await open(); await expect(page.locator("main")).toContainText("47,5");
  put("c3", []); await save(page); await open(); await expect(page.locator("main")).toContainText("47,5");
  await page.goto("/#/instellingen/integraties"); await expect(page.getByText(/0 nieuw, 0 bijgewerkt, 0 mogelijk dubbel, 3 krachtmetingen$/)).toBeVisible();
  expect(count("workouts")).toBe(1);
  // Zelf een set verbeteren blijft kunnen, en een nieuwe ophaalronde laat dat staan.
  await open(); await page.getByRole("link", { name: "Sets aanpassen" }).click(); await page.getByLabel("Set 1, gewicht").first().fill("52,5"); await page.getByRole("button", { name: "Klaar" }).click(); await expect(page.locator("main")).toContainText("52,5");
  put("c4", [set(10, 42.5), set(9, 47.5), set(8, 47.5)]); await save(page); await open(); await expect(page.locator("main")).toContainText("52,5");
  await page.goto("/#/analyse"); await page.getByRole("radio", { name: "Kracht" }).click(); await expect(page.getByRole("listitem").filter({ hasText: "Borst" })).toContainText("2 sets");
  const press = page.getByRole("button", { name: /Chest press/ }); await expect(press).toContainText("77 kg"); await expect(press).toContainText("+10%");
  await press.click(); await page.getByRole("button", { name: "Toon als tabel" }).click(); await expect(page.getByRole("table")).toContainText("74 kg");
});

test("back-upbestand, en eerder gemaakte foto's blijven bewaard", async ({ browser }) => {
  test.setTimeout(60_000);
  await page.goto("/#/lichaam"); await expect(page.getByRole("button", { name: "Maten", exact: true })).toBeVisible(); await expect(page.locator("main").getByText(/foto/i)).toHaveCount(0);
  await save(page);
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Downloaden" }).click()]), dump = JSON.parse((await import("node:fs")).readFileSync(await d.path(), "utf8"));
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Sets" }).click()]); expect(csv.suggestedFilename()).toMatch(/sets.*\.csv$/);
  // Foto's hebben geen scherm meer, maar wat er al stond gaat mee in de back-up en de repo.
  const id = "7d0c2f0e-5b1a-4c55-9a53-0a4a6f7b1c22", own = (Object.values(dump.docs) as { row: { profile_id?: string } }[]).find((x) => x.row.profile_id)!.row.profile_id;
  dump.docs[`progress_photos/${id}`] = { row: { id, profile_id: own, local_date: "2026-01-05", pose: "front", mime: "image/jpeg", created_at: "2026-01-05T08:00:00Z" } }; dump.photos = { [id]: "\\xffd8ffd9" };
  const buffer = Buffer.from(JSON.stringify(dump)), put = (p: Page) => p.getByLabel("Back-upbestand").setInputFiles({ name: "b.json", mimeType: "application/json", buffer });
  await put(page); await expect(page.getByText(/1 onderdelen teruggezet/)).toBeVisible({ timeout: 20_000 }); await save(page); expect([...repo.keys()].filter((k) => k.startsWith("fotos/"))).toHaveLength(1);
  const c = await browser.newContext(), p = watch(await c.newPage()); await p.goto("/#/instellingen/gegevens"); await put(p); await expect(p.getByText(/onderdelen teruggezet/)).toBeVisible({ timeout: 20_000 }); await c.close();
});

test("AI-sleutel blijft op het toestel", async () => {
  await page.goto("/#/coach/chat"); await expect(page.getByText(/Voeg bij Instellingen, Integraties/)).toBeVisible();
  await page.goto("/#/instellingen/integraties"); await page.getByLabel("Sleutel").fill("sk-ant-test"); await page.getByRole("button", { name: "Bewaren" }).click(); await expect(page.getByText("Ingesteld", { exact: true })).toBeVisible();
});

f.coach();

test("wissen gaat ook door naar de repo", async () => { await save(page); expect(count("activities")).toBe(0); expect(count("user_profiles")).toBe(1); expect([...repo.keys()].filter((k) => k.startsWith("fotos/"))).toHaveLength(0); });
