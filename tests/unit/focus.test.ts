import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import { dayItems } from "@/lib/domain/activity-stats";
import { focusChoices, focusValue, reply, result, track } from "@/lib/domain/focus";
import type { CoachData } from "@/lib/domain/insights";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";

const today = "2026-12-28", NAME: Partial<Record<MuscleId, string>> = { shoulders: "Shoulder press", chest: "Chest press (machine)", back: "Seated row (machine)", biceps: "Dumbbell curl", triceps: "Triceps pushdown", quads: "Leg press (machine)" };
const lift = (m: MuscleId, date: string, sets: number) => ({ activityId: date, workoutId: date, exerciseId: m, exerciseSlug: m, exerciseName: NAME[m], date, primary: [m], secondary: [], sets: Array(sets).fill({ weightKg: 20, reps: 10, rir: null, isWarmup: false }) }) as unknown as LiftSession;
const act = (category: ActivityRow["category"], date: string, o: Partial<ActivityRow> = {}) => ({ id: category + date + (o.startedAt ?? ""), category, date, startedAt: `${date}T10:00:00Z`, durationS: 1800, distanceM: null, avgHr: null, setCount: null, ...o }) as ActivityRow;
const data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const days = ["2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26"], most = (["chest", "back", "biceps", "triceps", "quads"] as const).flatMap((m) => days.map((x) => lift(m, x, 4)));
const trained = { activities: days.map((x) => act("strength", x)), lifts: [...most, lift("shoulders", days[3], 4)] };
const still = [["2026-08-23", 129], ["2026-09-25", 128], ["2026-10-20", 127], ["2026-12-19", 125]].map(([date, kg]) => ({ exerciseId: "row", exerciseSlug: "row", exerciseName: "Seated row", date: date as string, kg: kg as number }));
const chosen = (metric: string, baseline: number, startedOn = "2026-12-15", evaluateOn = "2027-01-05") => ({ title: "Schouders", metric, baseline, startedOn, evaluateOn });
const to47 = { ...AIMS, vo2max: 47 };

describe("kiezen waar je aan werkt", () => {
  it("raadt de spier aan die het verst achterblijft", () => {
    expect(focusChoices(data(trained))).toMatchObject([{ metric: "sets:shoulders", title: "Schouders", value: 1, sub: "van 4 sets per week", level: 0.25 }]);
  });
  it("noemt ook een apparaat dat stilstaat en je conditie", () => {
    const runs = ["2026-11-20", "2026-12-04", "2026-12-11", "2026-12-20"].map((x) => act("run", x, { vo2max: 45.8 })), all = focusChoices(data({ ...trained, activities: [...trained.activities, ...runs], tests: still, aims: to47 }));
    expect(all.map((c) => [c.metric, c.sub])).toEqual([["sets:shoulders", "van 4 sets per week"], ["test:row", "kg, je beste was 129"], ["vo2max", "VO2 max, doel 47"]]);
    expect(focusChoices(data({ activities: runs, aims: { ...AIMS, vo2max: 45 } }))).toEqual([]);
    // Met te weinig loops zegt VO2 max niets, dan gaat het om je minuten: 90 in vier weken is gemiddeld 23.
    const few = data({ activities: runs.slice(1), aims: to47 }), min = focusChoices(few); expect(min).toMatchObject([{ metric: "cardio_min", value: 23, sub: "van 60 min cardio per week" }]);
    expect(track(few, chosen("cardio_min", 23, "2026-12-15"))).toMatchObject({ status: "Deze week 0 van 60 min", columns: [{ value: 23 }, { value: 30 }, { value: 0 }, { value: null }] });
    expect(focusValue({ ...few, today: "2027-01-05" }, chosen("cardio_min", 23))).toBe(10);
  });
  it("laat een apparaat dat je net zwaarder zette met rust", () => {
    const row = (date: string, weightKg: number) => ({ ...lift("lower_back", date, 1), exerciseId: "row", exerciseSlug: "row", exerciseName: "Seated row", incrementKg: 1, repMax: 10, sets: [{ weightKg, reps: 10, rir: null, isWarmup: false }] }) as unknown as LiftSession, keys = (lifts: LiftSession[]) => focusChoices(data({ lifts, tests: still })).map((c) => c.metric);
    expect(keys([row(days[1], 104), row(days[2], 104), row(days[3], 104)])).toContain("test:row"); expect(keys([row(days[1], 90), row(days[2], 104), row(days[3], 104)])).not.toContain("test:row");
  });
  it("kiest niets zonder gegevens", () => expect(focusChoices(data({ aims: to47 }))).toEqual([]));
});
describe("volgen", () => {
  const d = data({ ...trained, lifts: [...most, lift("shoulders", "2026-12-16", 2), lift("shoulders", "2026-12-23", 3), lift("shoulders", "2026-12-26", 1)] }), c = chosen("sets:shoulders", 0.9);
  it("telt sets per week vanaf je begin", () => {
    expect(track(d, c)).toMatchObject({ left: 8, step: "Shoulder press, 2x per training", status: "Deze week 4 van 4 sets", columns: [{ label: "Start", value: 0.9 }, { value: 2, busy: false }, { value: 4, busy: true }, { label: "Week 3", value: null }] });
  });
  it("beoordeelt het gemiddelde over de drie weken", () => {
    expect(focusValue({ ...d, today: "2027-01-05" }, c)).toBe(2);
    expect(result("Schouders", "sets:shoulders", 0.9, 2)).toBe("Schouders ging van 0,9 naar 2 sets per week"); expect(result("Conditie", "vo2max", 45, null)).toContain("niet te beoordelen");
  });
  it("volgt een meting met een lijn, en iets onbekends niet", () => {
    expect(track(data({ tests: still }), chosen("test:row", 125))).toMatchObject({ target: 129, status: "Nu 125, je beste was 129 kg" });
    expect(track(d, chosen("protein_avg", 100))).toBeNull();
  });
});
describe("vragen", () => {
  it("antwoordt met een oordeel en één zin", () => {
    expect(reply("genoeg", data(trained))).toMatchObject({ verdict: "Bijna", text: expect.stringContaining("Het minst: schouders.") });
    expect(reply("sterker", data({ tests: still }))).toMatchObject({ verdict: expect.any(String) });
  });
  it("laat een vraag weg zonder gegevens", () => { for (const q of ["genoeg", "sterker"] as const) expect(reply(q, data({}))).toBeNull(); });
});
describe("één regel per gymbezoek", () => {
  it("neemt kracht, fietsen erna en eigen sets samen", () => {
    const d = "2026-12-28", rows = [act("strength", d, { setCount: 11 }), act("ride", d, { startedAt: `${d}T10:32:00Z`, durationS: 1200 }), act("strength", d, { startedAt: `${d}T20:00:00Z`, setCount: 2, loose: true }), act("run", d, { startedAt: `${d}T19:00:00Z` })];
    expect(dayItems(rows)).toMatchObject([{ kind: "gym", sets: 13, cardio: [{ category: "ride" }] }, { kind: "one", row: { category: "run" } }]);
    expect(dayItems([rows[2]])).toMatchObject([{ kind: "one", row: { loose: true } }]);
  });
});
