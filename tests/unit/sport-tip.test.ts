import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import type { CoachData } from "@/lib/domain/insights";
import { tipsFor } from "@/lib/domain/sport-tip";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";

const today = "2026-12-28";
const lift = (slug: string, date: string, weightKg: number, reps: number[], o: Partial<LiftSession> = {}) => ({ activityId: date, workoutId: date, exerciseId: slug, exerciseSlug: slug, exerciseName: `${slug} (machine)`, date, primary: ["back"], secondary: [], bodyweight: false, incrementKg: 2.5, repMin: null, repMax: null, sets: reps.map((r) => ({ weightKg, reps: r, rir: null, isWarmup: false })), ...o }) as LiftSession;
const act = (category: ActivityRow["category"], date: string, min: number, kmh = 0) => ({ id: category + date, category, date, startedAt: `${date}T10:00:00Z`, durationS: min * 60, distanceM: kmh ? (kmh / 3.6) * min * 60 : null, avgHr: null }) as ActivityRow;
const data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const sportTips = (d: CoachData) => [...tipsFor(d, "strength"), ...tipsFor(d, "run")];
const find = (o: Partial<CoachData>, key: string) => sportTips(data(o)).find((t) => t.key === key);

describe("sporttips over kracht", () => {
  it("zegt lichter als je op één oefening duidelijk minder herhalingen haalt dan op de rest", () => {
    const lifts = [lift("row", today, 60, [10]), lift("press", today, 47, [10]), lift("ab", today, 67, [10]), lift("Lat pulldown", today, 81, [6]), lift("Leg curl", today, 68, [7])];
    expect(sportTips(data({ lifts }))[0]).toMatchObject({ title: "Zet de lat pulldown en leg curl iets lichter", why: "Je haalde 6 herhalingen op de lat pulldown en 7 herhalingen op de leg curl, op je andere oefeningen die dag ongeveer 10.", step: "Probeer 73 kg in plaats van 81 kg en 63 kg in plaats van 68 kg, zodat je de hele set netjes afmaakt." });
  });
  it("zegt zwaarder na drie keer alles gehaald, maar niet als het bijna niet meer ging", () => {
    const h = ["2026-12-10", "2026-12-17", "2026-12-24"], at = (reps: number, rir: number | null = null) => h.map((d) => ({ ...lift("Press", d, 42, [reps]), sets: [{ weightKg: 42, reps, rir, isWarmup: false }] }));
    expect(find({ lifts: at(12) }, "heavier")).toMatchObject({ title: "Zet de press wat zwaarder", step: "Probeer 44 kg op de press. Een paar herhalingen minder is dan prima." });
    expect(find({ lifts: at(8) }, "heavier")).toBeUndefined(); expect(find({ lifts: at(12, 0) }, "heavier")).toBeUndefined(); expect(find({ lifts: at(12).slice(1) }, "heavier")).toBeUndefined();
    expect(find({ lifts: h.map((d) => lift("Press", d, 42.5, [12])) }, "heavier")?.step).toContain("45 kg");
    // EGYM telt per kilo. Dat blijkt uit een ouder gewicht dat niet op de stap past: van 15 kg ga je dan naar 16, niet naar 20.
    const five = { incrementKg: 5 }, press = h.map((d) => lift("Press", d, 15, [12], five));
    expect(find({ lifts: press }, "heavier")?.step).toContain("20 kg"); expect(find({ lifts: [lift("Press", "2026-09-01", 18, [12], five), ...press] }, "heavier")?.step).toContain("16 kg");
  });
  it("wijst terug naar een gewicht dat eerder lukte", () => {
    expect(find({ lifts: [lift("Leg press", "2026-12-02", 150, [12]), lift("Leg press", "2026-12-19", 123, [10])] }, "back_up")).toMatchObject({ title: "Er kan meer op de leg press", step: expect.stringContaining("137 kg") });
  });
  it("raadt een tweede set aan waar de krachtmeting niet stijgt", () => {
    const t = (date: string, kg: number) => ({ exerciseId: "Press", exerciseSlug: "Press", exerciseName: "Press", date, kg }), tests = [t("2026-09-25", 85), t("2026-12-19", 79)];
    expect(find({ tests, lifts: [lift("Press", "2026-12-19", 47, [10])] }, "second_set")?.why).toContain("van 85 kg naar 79 kg"); expect(find({ tests, lifts: [lift("Press", "2026-12-19", 47, [10, 10])] }, "second_set")).toBeUndefined();
  });
  it("noemt een spiergroep zonder eigen oefening", () => {
    const m: MuscleId[] = ["back", "chest", "quads", "hamstrings"];
    expect(find({ lifts: ["2026-12-10", "2026-12-17", "2026-12-24"].map((d) => lift("x", d, 40, [9], { primary: m })) }, "add:shoulders")?.title).toBe("Doe er een oefening voor je schouders bij");
    // Zonder nadruk op armen en schouders is het hulpwerk in het rondje genoeg.
    expect(find({ aims: { ...AIMS, focus: [] }, lifts: ["2026-12-10", "2026-12-17", "2026-12-24"].map((d) => lift("x", d, 40, [9], { primary: m })) }, "add:shoulders")).toBeUndefined();
  });
});
describe("sporttips over cardio", () => {
  const days = ["2026-11-25", "2026-12-02", "2026-12-08", "2026-12-19"];
  it("zegt korte blokken na de kracht bij fietsen, met genoeg minuten voor het weekdoel", () => {
    const activities = days.map((d, i) => act("ride", d, [10, 14, 9, 23][i], 21));
    expect(find({ activities }, "ride_harder")).toMatchObject({ why: expect.stringContaining("Je laatste 4 ritten duurden gemiddeld 14 minuten."), step: expect.stringContaining("zes keer één minuut 2 tot 4 standen zwaarder") });
    expect(find({ activities }, "run_start")?.title).toBe("Ga eens hardlopen in plaats van fietsen"); expect(find({ activities: activities.slice(2) }, "ride_harder")).toBeUndefined();
  });
  it("zegt langer, rustiger en harder bij hardlopen", () => {
    const keys = sportTips(data({ activities: days.map((d) => act("run", d, 30, 10)) })).map((t) => t.key); expect(keys.sort()).toEqual(["run_easier", "run_harder", "run_longer"]);
  });
});
describe("sporttips over herstel, opbouw en lichaam", () => {
  const lifts = [lift("Row", "2026-12-26", 60, [9])], days = (from: number, n: number, value: number, fat: number | null) => Array.from({ length: n }, (_, i) => ({ date: `2026-${from}-${String(4 + i * 2).padStart(2, "0")}`, value, fat }));
  it("zet ineens veel hardlopen vooraan", () => {
    const base = ["2026-11-26", "2026-12-03", "2026-12-10", "2026-12-17"].map((d) => act("run", d, 30, 10)), all = sportTips(data({ activities: [...base, act("run", "2026-12-24", 60, 10), act("run", "2026-12-27", 40, 10)] }));
    expect(all[0]).toMatchObject({ key: "run_less" }); expect(all.some((t) => t.key === "run_longer")).toBe(false); expect(find({ activities: base }, "run_less")).toBeUndefined();
  });
  it("vergelijkt vetpercentage alleen over weken", () => {
    const old = days(11, 6, 80, 18), now = [15, 18, 21, 24, 27].map((d) => ({ date: `2026-12-${d}`, value: 81.2, fat: 18.3 }));
    expect(find({ lifts, weights: [...old, ...now] }, "lean_gain")?.why).toContain("1,2 kg"); expect(find({ lifts, weights: [...old, ...now.map((x) => ({ ...x, fat: 20 }))] }, "fat_gain")).toBeDefined();
    const thin = sportTips(data({ lifts, weights: now })).map((t) => t.key); expect(thin).not.toContain("lean_gain"); expect(find({ weights: [...old, ...now] }, "lean_gain")).toBeUndefined();
  });
  it("volgt een doel voor spier en vet, ook als je gewicht daalt", () => {
    const aims = { ...AIMS, body: { weight: null, muscle: 66, fat: 15 } }, old = days(11, 6, 80, 18).map((w) => ({ ...w, muscle: 64 })), now = (fat: number, muscle: number | null) => [15, 18, 21, 24, 27].map((d) => ({ date: `2026-12-${d}`, value: 79.4, fat, muscle }));
    expect(find({ lifts, aims, weights: [...old, ...now(17, 64.8)] }, "lean_gain")?.why).toBe("Je vetpercentage daalde mogelijk 1 punt en je kreeg er 0,8 kg spier bij.");
    expect(find({ lifts, aims, weights: [...old, ...now(17, 63)] }, "too_fast")?.why).toContain("1 kg");
    expect(find({ lifts, aims, weights: [...old, ...now(19.2, 64)] }, "fat_gain")?.why).toContain("minder vet");
    for (const key of ["lean_gain", "too_fast", "fat_gain"]) { expect(find({ lifts, aims, weights: [...old, ...now(18, 64)] }, key)).toBeUndefined(); expect(find({ lifts, aims, weights: [...old, ...now(17, null)] }, key)).toBeUndefined(); }
  });
  it("noemt stilstand en een scheve verdeling", () => {
    const t = (date: string, kg: number) => ({ exerciseId: "Row", exerciseSlug: "Row", exerciseName: "Row", date, kg });
    const tests = [t("2026-08-23", 129), t("2026-09-25", 128), t("2026-10-09", 127), t("2026-12-19", 125)];
    expect(find({ lifts: [lift("Row", "2026-12-26", 60, [10, 10])], tests }, "stuck")).toMatchObject({ title: "Doe de row zwaarder, met 6 tot 8 herhalingen", step: expect.stringContaining("62,5 kg") });
    expect(find({ lifts: [lift("Row", "2026-12-26", 60, [9, 9])], tests }, "stuck")).toBeUndefined();
    expect(find({ lifts: [lift("Row", "2026-12-26", 60, [10, 10])], tests: [t("2026-08-23", 129), t("2026-09-25", 128), t("2026-10-09", 127), t("2026-12-19", 125)] }, "stuck")?.why).toContain("weken stil");
    const all: MuscleId[] = ["quads", "hamstrings", "abs", "lower_back", "calves"], w = ["2026-12-10", "2026-12-17", "2026-12-24"].flatMap((d) => [lift("leg", d, 40, [9], { primary: all }), lift("press", d, 40, [9, 9, 9], { primary: ["chest", "shoulders", "triceps"] }), lift("row", d, 40, [9], { primary: ["back", "biceps"] })]);
    expect(find({ lifts: w }, "pull")?.why).toBe("Je deed de laatste vier weken 9 sets duwen en 3 sets trekken.");
  });
});
