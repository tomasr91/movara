import { AIMS } from "@/lib/domain/aims";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";
import { fromInbox, newReports, stillBusy } from "@/lib/domain/inbox";
import type { CoachData } from "@/lib/domain/insights";
import { reportPush, trainingReport } from "@/lib/domain/report";
import { reportView } from "@/lib/domain/report-view";
import { followed } from "@/lib/domain/sport-tip";
import type { ActivityRow, LiftSession } from "@/lib/domain/types";
import { bewijs, versleutel } from "../../data-repo/webpush.mjs";

const today = "2026-12-28";
const lift = (slug: string, date: string, weightKg: number, reps: number[]) => ({ activityId: date, workoutId: date, exerciseId: slug, exerciseSlug: slug, exerciseName: `${slug} (machine)`, date, primary: ["back"], secondary: [], bodyweight: false, incrementKg: 2.5, repMin: null, repMax: null, sets: reps.map((r) => ({ weightKg, reps: r, rir: null, isWarmup: false })) }) as unknown as LiftSession;
const run = (date: string, o: Partial<ActivityRow> = {}) => ({ id: date, category: "run", date, startedAt: `${date}T10:00:00Z`, durationS: 2400, distanceM: 6000, avgHr: 150, typeName: "Hardlopen", ...o }) as ActivityRow;
const data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const steady = ["2026-12-04", "2026-12-11", "2026-12-18"].map((d) => lift("Press", d, 63, [12]));

describe("een tip opvolgen", () => {
  it("zegt dat het gelukt is, maar alleen als je de tip echt opvolgde", () => {
    const d = data({ lifts: [...steady, lift("Press", "2026-12-26", 66, [10])] });
    expect(followed(d, "2026-12-26")).toContainEqual({ key: "won:heavier", title: "Goed bezig, je ging op de press van 63 kg naar 66 kg", why: 'Dat was de tip "Zet de press wat zwaarder".', step: "Het advies voor je volgende keer houdt hier al rekening mee.", href: "/verslag?dag=2026-12-26" });
    expect(followed(data({ lifts: [...steady, lift("Press", "2026-12-26", 63, [12])] }), "2026-12-26").some((t) => t.key === "won:heavier")).toBe(false);
  });
  it("prijst nooit dat je vaker of ineens veel meer liep", () => {
    const back = data({ activities: ["2026-12-20", "2026-12-23", "2026-12-26"].map((x) => run(x)) }), r = trainingReport(back, "2026-12-26")!;
    expect(r.won).toEqual([]); expect(r.runFrom).toBe("2026-12-29"); expect(reportPush(r).body).toMatch(/Volgende keer: loop .*, vanaf dinsdag\.$/);
    const base = ["2026-11-26", "2026-12-03", "2026-12-10", "2026-12-17"].map((d) => run(d, { distanceM: 4000 }));
    expect(followed(data({ activities: [...base, run("2026-12-24", { distanceM: 12_000 })] }), "2026-12-24").some((t) => /run_longer/.test(t.key))).toBe(false);
  });
});

describe("verslag", () => {
  it("vergelijkt met de vorige keer en noemt waar je op let", () => {
    const r = trainingReport(data({ lifts: [...steady, lift("Press", "2026-12-26", 66, [12])], activities: [run("2026-12-20"), run("2026-12-26", { durationS: 2280, vo2max: 46 })] }), "2026-12-26")!;
    expect(r).toMatchObject({ title: "Je krachttraining en cardio", parts: ["strength", "cardio"] }); expect(r.next.map((t) => t.key)).toEqual(["add:shoulders", "run_blocks"]);
    expect(r.results[0]).toMatchObject({ value: "1 oefening, 1 set", notes: ["Press: 12 keer 66 kg, vorige keer 12 keer 63 kg"] });
    expect(r.results[1].notes).toEqual(["6:20 per kilometer, vorige keer 6:40 per kilometer", "Hartslag gemiddeld 150", "VO2 max 46"]);
    expect(reportPush(r, "cardio").title).toBe("Verslag van zaterdag: hardlopen");
  });
  it("zegt nooit dat je vaker moet gaan", () => {
    expect(trainingReport(data({ activities: [run("2026-12-26")] }), "2026-12-26")!.next.map((t) => t.key)).toEqual(["run_blocks"]);
  });
  it("kijkt niet vooruit, en slaat een korte warming-up over", () => {
    expect(trainingReport(data({ lifts: [...steady, lift("Press", "2026-12-26", 80, [12])] }), "2026-12-18")!.results[0].notes).toEqual(["Nergens zwaarder dan de vorige keer"]);
    expect(trainingReport(data({ activities: [run("2026-12-26", { durationS: 600 })] }), "2026-12-26")).toBeNull();
  });
});

describe("verslag in beeld", () => {
  const before = "2026-12-19", names = ["commit-seated-row", "chest-press-machine", "leg-press", "lat-pulldown"], old = names.map((s) => lift(s, before, 60, [10]));
  it("zet elk apparaat in de vaste volgorde, met wat er veranderde", () => {
    const s = reportView(data({ lifts: [...old, lift("commit-seated-row", today, 60, [10]), lift("chest-press-machine", today, 62, [10]), lift("leg-press", today, 55, [10]), lift("lat-pulldown", today, 60, [12]), lift("commit-back-extension", today, 80, [10])] }), today)!.strength!;
    expect(s.rows.map((r) => [r.slug, r.trend, r.delta])).toEqual([["chest-press-machine", "up", "+2 kg"], ["commit-seated-row", "same", null], ["leg-press", "down", "−5 kg"], ["lat-pulldown", "up", "+2 keer"], ["commit-back-extension", "new", null]]);
    expect(s).toMatchObject({ verdict: "Sterker dan vorige keer", up: 2, same: 1, down: 1, sets: 5 });
  });
  it("noemt meer gewicht met veel minder herhalingen geen vooruitgang", () => {
    expect(reportView(data({ lifts: [...old, lift("chest-press-machine", today, 62, [6])] }), today)!.strength).toMatchObject({ verdict: "Iets minder dan vorige keer", rows: [{ trend: "down" }] });
    expect(reportView(data({ lifts: [lift("chest-press-machine", today, 62, [6])] }), today)!.strength).toMatchObject({ verdict: "Je eerste keer", up: 0, down: 0 });
  });
  it("geeft hooguit drie dingen voor de volgende keer", () => {
    const next = reportView(data({ lifts: ["2026-12-05", "2026-12-12", before, today].flatMap((d) => names.map((s) => lift(s, d, 60, [12]))) }), today)!.next;
    expect(next).toHaveLength(3); expect(next[0]).toMatchObject({ move: "heavier", was: "was 60 kg" });
  });
  it("raadt geen extra set aan die je net al deed", () => {
    const tests = [["2026-11-20", 100], ["2026-12-26", 80]].map(([date, kg]) => ({ exerciseId: "chest-press-machine", exerciseSlug: "chest-press-machine", exerciseName: "chest-press-machine", date, kg })) as CoachData["tests"];
    const next = (sets: number[]) => reportView(data({ tests, lifts: [...["2026-12-05", "2026-12-12", before].map((d) => lift("chest-press-machine", d, 60, [8])), lift("chest-press-machine", today, 60, sets)] }), today)!.next.map((x) => x.move);
    expect(next([8])).toContain("more_sets"); expect(next([8, 8])).not.toContain("more_sets");
  });
  it("laat van een loop de zwaarte en het tempo zien", () => {
    const splits = [420, 400, 380, 400].map((seconds, i) => ({ km: i < 3 ? 1 : 0.4, seconds })), c = reportView(data({ activities: [run("2026-12-20"), run("2026-12-26", { durationS: 2280, vo2max: 46, hrZones: { seconds: [200, 1600, 300, 100, 0] }, splits })] }), "2026-12-26")!.cardio[0];
    expect(c.verdict).toBe("Rustige loop"); expect(c.effort.map((e) => e.seconds)).toEqual([1800, 300, 100]); expect(c.splits).toHaveLength(3);
    expect(c.stats).toContainEqual({ label: "Per kilometer", value: "6:20", delta: "0:20 sneller", better: true });
  });
  it("zwijgt over afstand en tempo als de gps niet klopte", () => {
    const c = reportView(data({ activities: [run("2026-12-20"), run("2026-12-26", { gpsOff: true, splits: [1, 2, 3].map(() => ({ km: 1, seconds: 400 })) })] }), "2026-12-26")!.cardio[0];
    expect(c).toMatchObject({ gpsOff: true, splits: [], stats: [{ label: "Hartslag" }] });
  });
});

describe("verslag uit de opgehaalde bestanden", () => {
  const garmin = { activities: [{ activityId: 7, startTimeGMT: "2026-12-26 10:20:00", duration: 3200, distance: 7500, activityType: { typeKey: "running" } }, { activityId: 8, startTimeGMT: "2026-12-26 07:20:00", duration: 1500, distance: 9400, activityType: { typeKey: "e_bike_fitness" } }] };
  const set = { reps: { value: 10 }, weight: { value: 60, unit: "kg" } }, commit = { workouts: [{ code: "a", timezone: "Europe/Amsterdam", completedAt: "2026-12-27T12:00:00Z", exercises: [{ name: "EGYM Leg Press", completedAt: "2026-12-27T12:00:00Z", attributes: { sets_of_reps_and_weight_or_duration_and_weight: [set, set] } }] }] };
  const d = fromInbox(garmin, commit, "Europe/Amsterdam", new Date("2026-12-28T09:00:00Z"));
  it("meldt elk deel van een dag één keer", () => {
    const all = newReports(d, {}, "2026-12-25"); expect(all.map((m) => [m.date, m.parts])).toEqual([["2026-12-26", ["cardio"]], ["2026-12-27", ["strength"]]]);
    expect(all[1]).toMatchObject({ title: "Verslag van zondag: kracht", url: "#/verslag?dag=2026-12-27" }); expect(all[1].body).toContain("1 oefening, 2 sets.");
    expect(newReports(d, { "2026-12-26": ["cardio"], "2026-12-27": ["strength"] }, "2026-12-25")).toEqual([]); expect(newReports(d, {}, "2026-12-28")).toEqual([]);
  });
  it("wacht zolang er nog iets bij kan komen, ook als een tweede set de tijd van de eerste houdt", () => {
    const w = (at: string, created: string) => ({ workouts: [{ completedAt: at, createdAt: at, exercises: [{ completedAt: at, createdAt: created }] }] }), m = 60_000, now = Date.parse("2026-12-28T12:10:00Z");
    expect(stillBusy(w("2026-12-28T11:39:00Z", "2026-12-28T11:39:06Z"), now)).toBe(0); expect(stillBusy(w("2026-12-28T11:39:00Z", "2026-12-28T12:05:00Z"), now)).toBe(20 * m);
    expect(stillBusy(null, now)).toBe(0); expect(stillBusy(w("2026-12-30T11:39:00Z", "2026-12-30T11:39:00Z"), now)).toBe(0);
  });
  it("data-repo/verslag.mjs hoort bij deze regels (npm run build:verslag)", async () => {
    const root = path.resolve(import.meta.dirname, "../.."), r = await build({ entryPoints: [`${root}/src/lib/domain/inbox.ts`], absWorkingDir: root, bundle: true, format: "esm", platform: "node", target: "node22", alias: { "@": "./src" }, charset: "utf8", write: false });
    expect(readFileSync(`${root}/data-repo/verslag.mjs`, "utf8") === r.outputFiles[0].text).toBe(true);
  });
});

describe("webpush", () => {
  it("versleutelt zoals het voorbeeld in RFC 8291", () => {
    const b = (t: string) => Buffer.from(t, "base64url");
    const out = versleutel("When I grow up, I want to be a watermelon", { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, { salt: b("DGv6ra1nlYgDCS1FRnbzlw"), sleutel: b("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw") });
    expect(out.toString("base64url")).toBe("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  });
  it("tekent met de sleutel van het toestel", () => {
    const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" }), h = bewijs("https://push.example/abc", privateKey.export({ format: "jwk" })), [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h)!, [a, c, sig] = jwt.split(".");
    expect(verify("sha256", Buffer.from(`${a}.${c}`), { key: createPublicKey(publicKey.export({ format: "pem", type: "spki" })), dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url"))).toBe(true);
    expect(JSON.parse(Buffer.from(c, "base64url").toString()).aud).toBe("https://push.example"); expect(Buffer.from(k, "base64url")).toHaveLength(65);
  });
});
