import { execFile } from "node:child_process";
import { createDecipheriv, createECDH, hkdfSync, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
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

const f = flows({ page: () => page });
f.basis();

test("werkt offline en houdt de gegevens vast", async () => {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await ctx.setOffline(true); await page.goto("/#/activiteiten"); await page.reload();
  await expect(page.getByTestId("rij")).toHaveCount(3); await ctx.setOffline(false);
});

test("terugknop en scrollstand", async () => {
  await page.goto("/#/coach"); await page.goto("/#/activiteiten"); await page.getByTestId("rij").first().click(); await expect(page).toHaveURL(/verslag|activiteiten\/0/);
  await page.goBack(); await expect(page.getByTestId("heatmap")).toBeVisible(); await page.goBack(); await expect(page.getByRole("heading", { name: "Coach" })).toBeVisible();
});

test("bewaren in een privé-repo, en een openbare wordt geweigerd", async () => {
  secret = false; await link(page); await expect(page.getByText(/repo is openbaar/)).toBeVisible();
  secret = true; await link(page); await expect(page.getByText("Gekoppeld", { exact: true })).toBeVisible();
  expect(count("activities")).toBeGreaterThanOrEqual(5); expect(count("workouts")).toBe(0); expect(JSON.stringify(saved())).not.toContain(TOKEN);
});

test("een tweede persoon in dezelfde repo houdt alles in een eigen map", async ({ browser }) => {
  const c = await browser.newContext(); await services(c); const p = await c.newPage(), main = repo.get("data/movara.json")!.content, had = [...repo.keys()].filter((k) => !k.startsWith("personen/")).length, file = "personen/anna/data/movara.json";
  repo.set("personen/anna/inbox/weegschaal.json", { sha: "a1", content: Buffer.from(JSON.stringify({ at: new Date().toISOString(), weights: [{ at: `${iso(5)}T06:00:00Z`, day: iso(5), kg: 61.3, fat: 24.1 }] })).toString("base64") });
  await p.goto("/#/instellingen/gegevens"); await p.getByLabel("Repo").fill("ik/movara-data/anna"); await p.getByLabel("Sleutel").fill(TOKEN); await p.getByRole("button", { name: "Koppelen" }).click(); await expect(p.getByText("Gekoppeld", { exact: true })).toBeVisible();
  await expect.poll(() => repo.has(file)).toBe(true); const hers = Buffer.from(repo.get(file)!.content, "base64").toString(); expect(hers).toContain("61.3"); expect(hers).not.toContain("activities/");
  expect(repo.get("data/movara.json")!.content).toBe(main); expect([...repo.keys()].filter((k) => !k.startsWith("personen/")).length).toBe(had);
  // Een eigen map heeft eigen geheimen.
  await p.goto("/#/instellingen/integraties"); await expect(p.getByText("1 dag met een meting")).toBeVisible(); for (const name of ["GARMIN_PERSONAL_API_KEY_2", "COMMIT_EMAIL_2", "COMMIT_PASSWORD_2"]) await expect(p.getByText(name)).toBeVisible();
  // Delen ze de weegschaal, dan houdt elke app alleen de eigen metingen, ook als de hulpapp aan de ander gekoppeld is. Wat hier verkeerd binnenkwam gaat weg.
  const put = (name: string, sha: string, v: unknown) => repo.set(`personen/anna/inbox/${name}`, { sha, content: Buffer.from(JSON.stringify(v)).toString("base64") });
  put("weegschaal-delen.json", "d1", { me: 52, others: [{ folder: "", kg: 61 }] });
  put("weegschaal.json", "a2", { at: new Date().toISOString(), weights: [{ at: `${iso(5)}T06:00:00Z`, day: iso(5), kg: 61.3, fat: 24.1 }, { at: `${iso(4)}T06:00:00Z`, day: iso(4), kg: 52.4, fat: 25 }] });
  await save(p); const after = Buffer.from(repo.get(file)!.content, "base64").toString(); expect(after).toContain("52.4"); expect(after).not.toContain("61.3");
  await c.close(); for (const k of [...repo.keys()]) if (k.startsWith("personen/")) repo.delete(k);
});

test("de weegschaal komt binnen uit de hulpapp, elke dag één keer", async () => {
  const at = (n: number, t: string) => ({ at: `${iso(n)}T${t}:00Z`, day: iso(n) }), put = (sha: string, weights: unknown[]) => repo.set("inbox/weegschaal.json", { sha, content: Buffer.from(JSON.stringify({ at: new Date().toISOString(), weights })).toString("base64") }), before = count("body_weights");
  const list = [{ ...at(21, "06:00"), kg: 88.4, fat: 21.3 }, { ...at(21, "18:00"), kg: 89.9, fat: 21.9 }, { ...at(20, "06:00"), kg: 88.1 }];
  put("w1", list); await save(page); expect(count("body_weights")).toBe(before + 2); expect(JSON.stringify(saved())).toContain("88.4"); expect(JSON.stringify(saved())).not.toContain("89.9");
  await page.goto("/#/instellingen/integraties"); await expect(page.getByText("2 dagen met een meting")).toBeVisible();
  put("w2", [...list, { ...at(19, "06:00"), kg: 88.2, fat: 21.2 }]); await save(page); expect(count("body_weights")).toBe(before + 3);
  await page.goto("/#/instellingen/integraties"); await expect(page.getByText("1 dag met een meting")).toBeVisible(); await expect(page.getByRole("button", { name: "Opnieuw koppelen" })).toBeVisible();
  // Een nieuwere hulpapp leest meer: dat komt bij de dagen die er al waren, zonder het gewicht te veranderen.
  put("w3", [...list, { ...at(19, "06:00"), kg: 88.2, fat: 21.2, lean: 69.5, bone: 3.6, water: 48.7, bmr: 1871 }]); await save(page); expect(count("body_weights")).toBe(before + 3); expect(JSON.stringify(saved())).toContain("1871");
  await page.goto("/#/analyse?deel=gewicht"); await expect(page.getByText("Laatste metingen")).toBeVisible(); await expect(page.getByText("1.871")).toHaveCount(0);
  // Per ongeluk gewist staat met één tik weer terug, met alles wat de weegschaal mat.
  const trash = page.getByRole("button", { name: "Meting verwijderen" }), rows = await trash.count(); await trash.first().click(); await expect(page.getByText("Meting verwijderd")).toBeVisible(); await expect(page.getByText("88,2 kg", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Ongedaan maken" }).click(); await expect(page.getByText("Meting staat terug")).toBeVisible(); await expect(trash).toHaveCount(rows); await save(page); expect(count("body_weights")).toBe(before + 3); expect(JSON.stringify(saved())).toContain("1871"); await page.goto("/#/analyse?deel=gewicht");
  // Dezelfde grafiek toont ook je spier of je vet.
  const line = page.getByTestId("verloop"); await expect(line.getByRole("radio")).toHaveText(["Gewicht", "Spier", "Vet"]); await line.getByRole("radio", { name: "Spier" }).click(); await expect(line.getByRole("heading")).toHaveText("Spier"); await expect(line).toContainText("65,9 kg");
  await line.getByRole("radio", { name: "Vet" }).click(); await line.getByRole("button", { name: "Toon als tabel" }).click(); await expect(line.getByRole("table")).toContainText("21,3%");
  // Een doel voor spier staat bij Doelen, en daarna bij Lichaam.
  await expect(page.getByTestId("lichaamsdoel")).toHaveCount(0); await page.goto("/#/instellingen/doelen"); await page.getByRole("button", { name: /^Spier/ }).click(); const sheet = page.getByRole("dialog"); await expect(sheet).toContainText("Nu 65,9 kg");
  await sheet.getByLabel("Doel voor spier").fill("5"); await sheet.getByRole("button", { name: "Opslaan" }).click(); await expect(page.getByText("Kies een spiermassa tussen 20 en 120 kg.").first()).toBeVisible();
  await sheet.getByLabel("Doel voor spier").fill("67"); await sheet.getByRole("button", { name: "Opslaan" }).click(); await expect(sheet).toHaveCount(0); await expect(page.getByRole("button", { name: /^Spier/ })).toContainText("67 kg");
  await page.goto("/#/analyse"); await expect(page.getByTestId("onderdeel").filter({ hasText: "Lichaam" })).toContainText("66,5 kg"); await page.goto("/#/analyse?deel=gewicht"); await expect(page.getByTestId("lichaamsdoel")).not.toContainText("67 kg"); await page.getByTestId("lichaamsdoel").click(); await expect(page.getByTestId("stappen").first().getByRole("listitem")).toHaveCount(2); await expect(page.getByTestId("stappen").first()).toContainText(/einddoel\s*67 kg/); await page.getByRole("main").getByRole("link", { name: "Lichaam", exact: true }).click(); await expect(page.getByTestId("lichaamsdoel")).toBeVisible();
  await page.goto("/#/instellingen/doelen"); await page.getByRole("button", { name: /^Spier/ }).click(); await page.getByRole("dialog").getByLabel("Doel voor spier").fill(""); await page.getByRole("dialog").getByRole("button", { name: "Opslaan" }).click(); await expect(page.getByRole("button", { name: /^Spier/ })).toContainText("Geen doel");
});

test("bevindingen van de coach komen uit de repo", async () => {
  const note = (key: string, title: string) => ({ key, title, tone: "attention", topic: "Kracht", measure: "Sets per week", bars: [{ label: "Zomer", n: 30, value: "30" }, { label: "Nu", n: 15, value: "15" }], observation: "Je deed de helft.", step: `Doe twee sets ${key}.`, now: `Kort ${key}` }), put = (sha: string, items: unknown[], long?: unknown) => repo.set("inbox/coach.json", { sha, content: Buffer.from(JSON.stringify({ on: iso(1), items, long })).toString("base64") });
  const bar = page.getByTestId("coach-balk"), tip = page.getByTestId("tip"), more = page.getByTestId("uitleg"), shown = async () => tip.evaluateAll((els) => els.findIndex((e) => Math.abs(e.getBoundingClientRect().left - e.parentElement!.getBoundingClientRect().left) < 2));
  put("c1", [note("a", "Minder sets dan in de zomer"), note("b", "Nog iets")]); await save(page); await page.goto("/#/"); await expect(tip).toHaveCount(2); await expect(tip.first()).toContainText(/Kort [ab]/);
  // De balk staat boven het menu en laat de laatste kaart vrij.
  const at = (await bar.boundingBox())!, menu = (await page.getByRole("navigation", { name: "Hoofdmenu" }).last().boundingBox())!; expect(at.y + at.height).toBeLessThanOrEqual(menu.y);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); const last = (await page.getByRole("main").locator(".bg-card:not(.tegenkleur)").last().boundingBox())!; expect(last.y + last.height).toBeLessThanOrEqual(at.y);
  // Opzij vegen met een vinger geeft de volgende tip, zonder iets te openen.
  const touch = await page.context().newCDPSession(page), y = at.y + 20; await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 330, y }] }); for (const x of [280, 200, 120, 60]) { await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] }); await page.waitForTimeout(16); } await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await expect.poll(shown).toBe(1); await expect(more).toHaveCount(0);
  // Een tik toont de uitleg van die tip. De terugknop, nog een tik en ernaast tikken klappen hem in, en je blijft op Home.
  const key = /Kort (\w)/.exec(await tip.nth(1).innerText())![1]; await tip.nth(1).click(); await expect(more).toContainText(`Doe twee sets ${key}.`); expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(page.viewportSize()!.height / 2 + 1);
  await page.goBack(); await expect(more).toHaveCount(0); await expect(bar).toBeVisible(); await tip.nth(1).click(); await expect(more).toBeVisible(); await tip.nth(1).click(); await expect(more).toHaveCount(0); await tip.nth(1).click(); await expect(more).toBeVisible(); await page.mouse.click(200, 60); await expect(more).toHaveCount(0); await expect(bar).toBeVisible(); await expect(page).toHaveURL(/#\/$/);
  // De lange termijn staat los daarvan, achter Analyse.
  put("c1b", [note("a", "Minder sets dan in de zomer")], { on: iso(3), items: [note("l", "Sterker dan een half jaar geleden")] }); await save(page); await page.goto("/#/analyse"); await expect(page.getByTestId("coach")).toContainText("1 punt"); await page.getByTestId("coach").click(); await expect(page.getByTestId("opvallend")).toHaveCount(1); await expect(page.getByText("Sterker dan een half jaar geleden")).toBeVisible();
  // Een nieuwe reeks vervangt de vorige.
  put("c2", [note("c", "Iets nieuws")]); await save(page); await page.goto("/#/"); await expect(tip).toHaveCount(1); await expect(tip).toContainText("Kort c"); await expect(tip).toContainText("Iets nieuws");
});

test("punten van Claude staan in het verslag van die dag", async () => {
  const point = (key: string, kind: string) => ({ key, kind, title: `Punt ${key}`, text: `Uitleg ${key}.` }), put = (sha: string, reports: unknown) => repo.set("inbox/coach.json", { sha, content: Buffer.from(JSON.stringify({ on: iso(0), items: [], reports })).toString("base64") }), day = String(Object.entries(saved().docs as Record<string, { row: { local_date: string } }>).filter(([k]) => k.startsWith("activities/")).map(([, v]) => v.row.local_date).sort().at(-1));
  put("v1", { [day]: [point("a", "record"), point("b", "worse")], "2020-01-01": [point("c", "better")] }); await save(page); await page.goto("/#/"); await page.goto(`/#/verslag?dag=${day}`);
  const points = page.getByTestId("verslagpunt"); await expect(points).toHaveCount(2); await expect(points.first().getByRole("img", { name: "Record" })).toBeVisible(); await expect(page.getByText("Uitleg a.")).toBeHidden(); await points.first().getByRole("heading").click(); await expect(page.getByText("Uitleg a.")).toBeVisible();
  // Ze horen niet bij de bevindingen van de coach.
  await page.goto("/#/coach"); await expect(page.getByText("Punt a")).toHaveCount(0);
});

test("Garmin uit de repo komt binnen, één keer", async () => {
  const raw = { at: new Date().toISOString(), activities: [{ activityId: 77, activityName: "Garminloop", startTimeGMT: `${iso(9)} 07:00:00`, duration: 1800, distance: 5000, activityType: { typeKey: "running" } }] };
  repo.set("inbox/garmin.json", { sha: "g1", content: Buffer.from(JSON.stringify(raw)).toString("base64") });
  // Wanneer er voor het laatst gekeken is, met de oudste van de twee bronnen.
  const stamp = (sha: string, garmin: Date) => repo.set("inbox/laatst.json", { sha, content: Buffer.from(JSON.stringify({ garmin: garmin.toISOString(), commit: new Date().toISOString() })).toString("base64") });
  stamp("l1", new Date(Date.now() - 3 * 86_400_000)); await save(page); await page.goto("/#/"); await expect(page.getByTestId("ververst")).toHaveAccessibleName(/, niet vandaag$/);
  stamp("l2", new Date()); await save(page); await page.goto("/#/"); await expect(page.getByTestId("ververst")).toHaveAccessibleName(/, vandaag$/);
  await page.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(page.getByText("Garminloop")).toHaveCount(1);
  await page.goto("/#/instellingen/integraties"); await expect(page.getByText(/1 nieuw, 0 bijgewerkt/)).toBeVisible();
  // VO2 max en kilometers die later binnenkomen, komen bij de activiteit die er al staat.
  const more = { ...raw, activities: [{ ...raw.activities[0], vO2MaxValue: 46, averageHR: 144, hrTimeInZone_2: 300, hrTimeInZone_3: 1140, hrTimeInZone_4: 360 }], zones: [{ sport: "DEFAULT", zone3Floor: 135 }], details: { 77: { vo2: 45.8, beats: { from: 130, seconds: Array(30).fill(60) }, splits: [360, 360, 362, 365, 366].map((seconds) => ({ km: 1, seconds })) } } };
  repo.set("inbox/garmin.json", { sha: "g2", content: Buffer.from(JSON.stringify(more)).toString("base64") }); await save(page);
  // Eén loop is te weinig voor een VO2 max: dan staan er minuten per week. Na vier loops komt de lijn terug.
  await page.goto("/#/analyse?deel=cardio"); await expect(page.getByRole("heading", { name: "Cardio per week" })).toBeVisible(); await expect(page.getByTestId("vo2-wacht").getByRole("img", { name: "1 van 4 loops" })).toBeVisible();
  const older = [30, 37, 44].map((n) => ({ activityId: 100 + n, activityName: `Loop ${n}`, startTimeGMT: `${iso(n)} 07:00:00`, duration: 1800, distance: 5000, vO2MaxValue: 46, activityType: { typeKey: "running" } }));
  repo.set("inbox/garmin.json", { sha: "g2b", content: Buffer.from(JSON.stringify({ ...more, activities: [...more.activities, ...older] })).toString("base64") }); await save(page);
  await page.goto("/#/analyse?deel=cardio"); await expect(page.getByTestId("vo2-wacht")).toHaveCount(0); await expect(page.getByRole("heading", { name: "VO2 max" })).toBeVisible(); await expect(page.getByText("45,8").first()).toBeVisible();
  await page.goto("/#/instellingen/doelen"); await expect(page.getByRole("button", { name: /^Cardio per week/ })).toBeVisible(); await expect(page.getByText("VO2 max")).toHaveCount(0);
  await page.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(page.getByText("Garminloop")).toHaveCount(1);
  // Je eigen grens voor rustig lopen gaat voor op die van Garmin, ook in het verslag.
  const easy = async (n: string) => { await page.goto("/#/hardlopen/training"); await page.getByRole("button", { name: /^Rustig, onder/ }).click(); await page.getByRole("dialog").getByLabel("Rustig onder").fill(n); await page.getByRole("dialog").getByRole("button", { name: "Opslaan" }).click(); await expect(page.getByRole("button", { name: `Rustig, onder ${n}. Grens aanpassen` })).toBeVisible(); };
  await page.goto(`/#/verslag?dag=${iso(9)}`); await expect(page.getByRole("img", { name: /^Rustig 5 min/ })).toBeVisible(); await easy("145"); await page.goto(`/#/verslag?dag=${iso(9)}`); await expect(page.getByRole("img", { name: /^Rustig 15 min/ })).toBeVisible();
  await page.goto("/#/hardlopen/training"); await page.getByRole("button", { name: /^Rustig, onder 145/ }).click(); await page.getByRole("button", { name: "Zones van Garmin volgen" }).click(); await expect(page.getByRole("button", { name: /^Rustig, onder 135/ })).toBeVisible();
  // Bij het openen vraagt de app de repo om nieuwe gegevens, maar niet elke keer opnieuw.
  await expect.poll(() => repo.has("ophalen/verzoek.json")).toBe(true); const asked = repo.get("ophalen/verzoek.json")!.sha;
  await page.reload(); await save(page); expect(repo.get("ophalen/verzoek.json")!.sha).toBe(asked);
});

test("vóór je training staan de tips voor die training en wat je gaat doen", async () => {
  const tip = (title: string) => ({ key: title, title, text: "Dat zie je terug in je vorige keer." }), put = (sha: string, after: string) => repo.set("inbox/coach.json", { sha, content: Buffer.from(JSON.stringify({ on: iso(0), items: [], next: { run: { after, tips: [tip("Begin langzamer")] } } })).toString("base64") });
  await page.goto("/#/hardlopen"); await expect(page.getByTestId("samenvatting")).toContainText("Duur"); await expect(page.getByTestId("vooraf-tip")).toHaveCount(0);
  put("n1", "2020-01-01"); await save(page); await page.goto("/#/"); await page.goto("/#/hardlopen"); await expect(page.getByTestId("vooraf-tip")).toHaveCount(0);
  put("n2", iso(0)); await save(page); await page.goto("/#/"); await page.goto("/#/hardlopen"); await expect(page.getByTestId("vooraf-tip")).toHaveText(/Begin langzamer/);
  await page.getByRole("link", { name: "Start training" }).click(); await expect(page).toHaveURL(/hardlopen\/training$/); await expect(page.getByTestId("loop")).toBeVisible();
  // Ook als je al begonnen was, komt eerst het scherm ervoor. Het wordt nooit overgeslagen.
  await page.goto("/#/"); await page.getByRole("link", { name: /^Hardlopen/ }).click(); await expect(page.getByTestId("samenvatting")).toBeVisible(); await expect(page.getByTestId("loop")).toHaveCount(0); await page.getByRole("link", { name: "Start training" }).click(); await expect(page.getByTestId("loop")).toBeVisible(); await page.getByRole("link", { name: "Vooraf" }).click(); await expect(page.getByTestId("samenvatting")).toBeVisible();
});

test("tweede toestel krijgt alles, en wijzigingen aan twee kanten blijven behouden", async ({ browser }) => {
  test.setTimeout(90_000);
  const c2 = await browser.newContext(); await services(c2); const two = watch(await c2.newPage());
  await two.goto("/"); await expect(two.getByText("Begin met je eerste gegevens")).toBeVisible({ timeout: 30_000 });
  await link(two); await expect(two.getByText("Gekoppeld", { exact: true })).toBeVisible({ timeout: 20_000 });
  await two.goto("/#/activiteiten"); await expect(two.getByTestId("rij")).toHaveCount(3); await two.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(two.getByText("Garminloop")).toBeVisible();
  await two.goto("/#/lichaam"); await expect(two.getByText("88,2").first()).toBeVisible();
  // Toestel twee past een doel aan en gooit een activiteit weg, toestel een voegt eiwit toe.
  await two.goto("/#/instellingen/doelen"); await two.getByRole("button", { name: /^Herhalingen per set/ }).click(); await two.getByRole("dialog").getByLabel("Hooguit").fill("8"); await two.getByRole("dialog").getByRole("button", { name: "Opslaan" }).click(); await expect(two.getByRole("dialog")).toHaveCount(0);
  await two.goto(`/#/activiteiten?dag=${iso(9)}`); await two.getByText("Garminloop").click(); await two.getByText("Details en aanpassen").click(); await two.getByText("Garminloop").click(); await two.getByRole("button", { name: /verwijderen/i }).click(); await expect(two).toHaveURL(/activiteiten$/);
  await page.goto("/#/"); await page.getByRole("button", { name: "Gram eiwit" }).click(); await page.getByRole("dialog").getByLabel("Eiwit").fill("11"); await page.getByRole("dialog").getByRole("button", { name: "Toevoegen", exact: true }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
  await save(two); await save(page); await save(two);
  expect(count("body_weights")).toBe(3); await page.goto("/#/instellingen/doelen"); await expect(page.getByRole("button", { name: /^Herhalingen per set/ })).toContainText("Hooguit 8"); expect(count("meal_entries")).toBe(3);
  await page.goto(`/#/activiteiten?dag=${iso(9)}`); await expect(page.getByTestId("heatmap")).toBeVisible(); await expect(page.getByText("Garminloop")).toHaveCount(0);
  await two.goto("/#/"); await expect(two.locator("main").getByText(/^81/).first()).toBeVisible();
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
  const open = async () => { await page.goto(`/#/activiteiten?dag=${iso(12)}`); await expect(page.getByTestId("rij")).toHaveCount(1); await expect(page.getByTestId("rij")).toContainText("Gym"); await page.getByTestId("rij").click(); await page.getByText("Details en aanpassen").click(); await page.getByText("COMMIT-training").click(); await expect(page.getByText("Bron: COMMIT")).toBeVisible(); };
  put("c1", [set(10, 42.5)]); await save(page); await open(); await expect(page.getByText("Chest press (machine)").first()).toBeVisible(); await expect(page.getByText("Abdominal crunch (machine)").first()).toBeVisible(); await expect(page.locator("main")).toContainText("42,5");
  put("c2", [set(10, 42.5), set(9, 47.5)]); await save(page); await open(); await expect(page.locator("main")).toContainText("47,5");
  put("c3", []); await save(page); await open(); await expect(page.locator("main")).toContainText("47,5");
  await page.goto("/#/instellingen/integraties"); await expect(page.getByText(/0 nieuw, 0 bijgewerkt, 0 mogelijk dubbel, 3 krachtmetingen$/)).toBeVisible();
  expect(count("workouts")).toBe(1);
  // Zelf een set verbeteren blijft kunnen, en een nieuwe ophaalronde laat dat staan.
  await open(); await page.getByRole("link", { name: "Sets aanpassen" }).click(); await page.getByLabel("Set 1, gewicht").first().fill("52,5"); await page.getByRole("button", { name: "Klaar" }).click(); await expect(page.locator("main")).toContainText("52,5");
  put("c4", [set(10, 42.5), set(9, 47.5), set(8, 47.5)]); await save(page); await open(); await expect(page.locator("main")).toContainText("52,5");
  await page.goto("/#/analyse"); await expect(page.getByTestId("onderdeel").filter({ hasText: "Kracht" })).toContainText(/keer gym per week, gemiddeld over 4 weken/); await expect(page.getByRole("img", { name: /^Keer gym per week, van oud naar nieuw/ })).toBeVisible();
  await page.goto("/#/analyse?deel=kracht"); await expect(page.getByTestId("gymweken")).toContainText("Ga je vaak genoeg?");
  const sheet = page.getByRole("dialog"), press = page.getByRole("button", { name: /Chest press/ }); await expect(press).toContainText("+10%");
  await press.click(); await sheet.getByRole("button", { name: "Toon als tabel" }).click(); await expect(page.getByRole("table")).toContainText("74 kg"); await expect(page.getByRole("table")).toContainText("77 kg");
});

test("COMMIT geeft een training die doorloopt een nieuwe code, en die vervangt de kortere versie", async () => {
  const time = (t: string) => `${iso(13)}T${t}:00Z`, set = { reps: { value: 10 }, weight: { value: 47, unit: "kg" } }, source = { code: "fitness_machine" };
  const lift = (code: string, name: string, t: string, n: number, reps = 10) => ({ code, name, completedAt: time(t), source, attributes: { sets_of_reps_and_weight_or_duration_and_weight: Array(n).fill({ ...set, reps: { value: reps } }) } }), bike = { code: "e3", name: "Bike Ergometer", completedAt: time("12:00"), source, attributes: { duration: { value: 1200, unit: "sec" } } };
  const put = (sha: string, code: string, t: string, exercises: unknown[]) => repo.set("inbox/commit.json", { sha, content: Buffer.from(JSON.stringify({ at: new Date().toISOString(), workouts: [{ code, completedAt: time(t), timezone: "Europe/Amsterdam", exercises }] })).toString("base64") }), before = count("workouts");
  put("n1", "e2", "11:39", [lift("e1", "EGYM Chest Press", "11:26", 1), lift("e2", "EGYM Leg Press", "11:39", 1)]); await save(page); expect(count("workouts")).toBe(before + 1);
  put("n2", "e3", "12:00", [lift("e1", "EGYM Chest Press", "11:26", 2), lift("e2", "EGYM Leg Press", "11:39", 1), lift("e4", "EGYM Leg Extension", "11:42", 1), lift("e5", "EGYM Leg Curl", "11:45", 1, 5), bike]); await save(page); expect(count("workouts")).toBe(before + 1);
  await page.goto(`/#/verslag?dag=${iso(13)}`); await expect(page.getByText("5 sets op 4 apparaten")).toBeVisible(); await expect(page.getByText("20 min", { exact: true }).first()).toBeVisible();
  // Te zwaar op één apparaat: de volgende keer lichter, met de uitleg achter een tik.
  await page.getByTestId("volgende").first().click(); await expect(page.getByRole("dialog").locator("p").first()).toBeVisible(); await page.getByRole("button", { name: "Sluiten" }).click();
});

test("back-upbestand, en eerder gemaakte foto's blijven bewaard", async ({ browser }) => {
  test.setTimeout(60_000);
  await page.goto("/#/lichaam"); await expect(page.getByText("88,2").first()).toBeVisible(); await expect(page.locator("main").getByText(/foto/i)).toHaveCount(0);
  await save(page);
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByText("Geavanceerd").click().then(() => page.getByRole("button", { name: "Downloaden" }).click())]), dump = JSON.parse((await import("node:fs")).readFileSync(await d.path(), "utf8"));
  for (const [knop, naam] of [["Activiteiten", "activiteiten"], ["Sets", "sets"], ["Voeding", "voeding"], ["Gewicht", "gewicht"]]) {
    const [csv] = await Promise.all([page.waitForEvent("download"), page.getByRole("main").getByRole("button", { name: knop, exact: true }).click()]);
    expect(csv.suggestedFilename()).toMatch(new RegExp(`${naam}.*\\.csv$`)); expect((await import("node:fs")).readFileSync(await csv.path(), "utf8")).toContain(";");
  }
  // Foto's hebben geen scherm meer, maar wat er al stond gaat mee in de back-up en de repo.
  const id = "7d0c2f0e-5b1a-4c55-9a53-0a4a6f7b1c22", own = (Object.values(dump.docs) as { row: { profile_id?: string } }[]).find((x) => x.row.profile_id)!.row.profile_id;
  dump.docs[`progress_photos/${id}`] = { row: { id, profile_id: own, local_date: "2026-01-05", pose: "front", mime: "image/jpeg", created_at: "2026-01-05T08:00:00Z" } }; dump.photos = { [id]: "\\xffd8ffd9" };
  const buffer = Buffer.from(JSON.stringify(dump)), put = (p: Page) => p.getByLabel("Back-upbestand").setInputFiles({ name: "b.json", mimeType: "application/json", buffer });
  await put(page); await expect(page.getByText(/1 onderdelen teruggezet/)).toBeVisible({ timeout: 20_000 }); await save(page); expect([...repo.keys()].filter((k) => k.startsWith("fotos/"))).toHaveLength(1);
  const c = await browser.newContext(), p = watch(await c.newPage()); await p.goto("/#/instellingen/gegevens"); await put(p); await expect(p.getByText(/onderdelen teruggezet/)).toBeVisible({ timeout: 20_000 }); await c.close();
});

test("AI-sleutel blijft op het toestel", async () => {
  await page.goto("/#/coach/chat"); await expect(page.getByText(/Voeg bij Instellingen, Koppelingen/)).toBeVisible();
  await page.goto("/#/instellingen/integraties"); await page.getByText("Geavanceerd").click(); await page.getByLabel("Sleutel").fill("sk-ant-test"); await page.getByRole("button", { name: "Bewaren" }).click(); await expect(page.getByText("Ingesteld", { exact: true })).toBeVisible();
});

f.coach();

test("wissen gaat ook door naar de repo", async () => { await save(page); expect(count("activities")).toBe(0); expect(count("user_profiles")).toBe(1); expect([...repo.keys()].filter((k) => k.startsWith("fotos/"))).toHaveLength(0); });

test("melding met verslag: aanzetten, versturen vanuit de repo, tonen en openen", async () => {
  // De meldingsdienst van de browser is nagebootst. De rest is echt: aanmelden, verslag maken, versleutelen, service worker en pagina.
  const phone = createECDH("prime256v1"); phone.generateKeys();
  const auth = randomBytes(16), got: Buffer[] = []; let code = 201;
  const push = createServer((q, r) => { const b: Buffer[] = []; q.on("data", (x: Buffer) => b.push(x)).on("end", () => { if (code === 201) got.push(Buffer.concat(b)); r.writeHead(code).end(); }); }); await new Promise<void>((ok) => push.listen(0, ok));
  const endpoint = `http://localhost:${(push.address() as { port: number }).port}/toestel`;
  const read = (b: Buffer) => { const key = b.subarray(21, 86), hk = (a: Buffer, salt: Buffer, info: Buffer | string, n: number) => Buffer.from(hkdfSync("sha256", a, salt, info, n)), ikm = hk(phone.computeSecret(key), auth, Buffer.concat([Buffer.from("WebPush: info\0"), phone.getPublicKey(), key]), 32), salt = b.subarray(0, 16); const d = createDecipheriv("aes-128-gcm", hk(ikm, salt, "Content-Encoding: aes128gcm\0", 16), hk(ikm, salt, "Content-Encoding: nonce\0", 12)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(86, -16)), d.final()]).subarray(0, -1).toString(); };
  await ctx.grantPermissions(["notifications"], { origin: "http://localhost:3201" });
  await page.goto("/#/instellingen/integraties");
  await page.evaluate(({ endpoint, p, a }) => { const raw = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer; let sub: object | null = null; PushManager.prototype.getSubscription = async () => sub as never; PushManager.prototype.subscribe = async () => (sub = { endpoint, getKey: (k: string) => raw(k === "auth" ? a : p), unsubscribe: async () => { sub = null; return true; } }) as never; }, { endpoint, p: phone.getPublicKey("base64"), a: auth.toString("base64") });
  await page.getByRole("switch", { name: "Verslag na een training" }).click(); await expect.poll(() => repo.has("meldingen/toestel.json")).toBe(true); await expect(page.getByText(/krijg je een eerste melding/)).toBeVisible();

  const dir = mkdtempSync(path.join(tmpdir(), "movara-")), text = (f: string) => Buffer.from(repo.get(f)!.content, "base64").toString(); for (const d of ["inbox", "meldingen"]) mkdirSync(path.join(dir, d));
  writeFileSync(path.join(dir, "meldingen/toestel.json"), text("meldingen/toestel.json"));
  const send = async () => (await promisify(execFile)("node", [path.resolve("data-repo/melden.mjs")], { cwd: dir, env: { ...process.env, MELD_TEST: "1" } })).stdout;
  expect(await send()).toContain("1 melding verstuurd"); expect(JSON.parse(read(got[0])).title).toBe("Meldingen staan aan"); expect(await send()).toContain("0 meldingen");
  const inbox = JSON.stringify({ at: new Date().toISOString(), activities: [{ activityId: 91, activityName: "Meldloop", startTimeGMT: `${iso(1)} 08:00:00`, duration: 2400, distance: 6000, averageHR: 150, activityType: { typeKey: "running" } }] });
  writeFileSync(path.join(dir, "inbox/garmin.json"), inbox); repo.set("inbox/garmin.json", { sha: "g9", content: Buffer.from(inbox).toString("base64") });
  // Net nog een set gedaan: dan komt er nog niets over vandaag.
  const now = new Date().toISOString(); writeFileSync(path.join(dir, "inbox/commit.json"), JSON.stringify({ workouts: [{ code: "b", completedAt: now, createdAt: now, exercises: [{ code: "b", name: "EGYM Leg Press", completedAt: now, createdAt: now, attributes: { sets_of_reps_and_weight_or_duration_and_weight: [{ reps: { value: 10 }, weight: { value: 60, unit: "kg" } }] } }] }] }));
  // Je telefoon krijgt een nieuw adres: het verslag komt dan gewoon, zonder bericht dat meldingen aan staan, en wat er al gemeld is komt niet nog eens.
  const moved = (id: string) => writeFileSync(path.join(dir, "meldingen/toestel.json"), JSON.stringify({ ...JSON.parse(text("meldingen/toestel.json")), id, nieuw: false })); moved("nieuw-adres");
  code = 500; expect(await send()).toContain("0 meldingen"); code = 201; expect(await send()).toContain("1 melding verstuurd"); const again = await send(); expect(again).toContain("0 meldingen"); expect(again).toContain("Mogelijk nog aan het trainen"); moved("nog-een-adres"); expect(await send()).toContain("0 meldingen"); rmSync(path.join(dir, "inbox/commit.json"));
  const message = read(got[1]); expect(JSON.parse(message)).toMatchObject({ title: expect.stringContaining("hardlopen"), body: expect.stringContaining("6 km in 40 min."), url: `#/verslag?dag=${iso(1)}` });

  const cdp = await ctx.newCDPSession(page), id = new Promise<string>((ok) => cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => { const r = e.registrations.find((x) => !x.isDeleted); if (r) ok(r.registrationId); })); await cdp.send("ServiceWorker.enable");
  await cdp.send("ServiceWorker.deliverPushMessage", { origin: "http://localhost:3201", registrationId: await id, data: message });
  const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => `${n.title} ${n.body}`)); await expect.poll(async () => (await shown()).join()).toContain("6 km in 40 min.");
  // Wat de service worker bij een tik naar een open venster stuurt.
  await save(page); await page.evaluate((open) => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { open } })), JSON.parse(message).url as string);
  await expect(page.getByRole("heading", { name: "Je loop" })).toBeVisible(); await expect(page.getByText("6:40", { exact: true })).toBeVisible();
  await expect(page.getByTestId("volgende")).toHaveCount(0); await expect(page.getByTestId("volgende-loop")).toContainText("Je volgende loop");
  await page.getByTestId("loop-doel").click(); await expect(page.getByRole("dialog")).toContainText("minuten cardio"); await page.keyboard.press("Escape");

  await page.goto("/#/instellingen/integraties"); await page.getByRole("switch", { name: "Verslag na een training" }).click(); await expect.poll(() => repo.has("meldingen/toestel.json")).toBe(false); push.close();
});
