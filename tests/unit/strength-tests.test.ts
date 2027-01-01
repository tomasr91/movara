import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import { parseTest } from "@/lib/domain/commit-parse";
import { addDays } from "@/lib/domain/dates";
import { analyse, metric, type CoachData } from "@/lib/domain/insights";
import { effort, strengthTrends, type StrengthTest } from "@/lib/domain/strength-tests";
import type { LiftSession } from "@/lib/domain/types";

const today = "2026-12-26";
const test = (id: string, ago: number, kg: number): StrengthTest => ({ exerciseId: id, exerciseSlug: id, exerciseName: id, date: addDays(today, -ago), kg });
const lift = (ago: number, sets: number, weightKg: number, reps: number): LiftSession => ({ workoutId: `w${ago}`, activityId: `a${ago}`, date: addDays(today, -ago), exerciseId: "rug", exerciseSlug: "rug", exerciseName: "rug", bodyweight: false, compound: true, incrementKg: 1, primary: ["back"], secondary: [], repMin: null, repMax: null, targetRir: null, sets: Array.from({ length: sets }, () => ({ weightKg, reps, rir: null, isWarmup: false })) });

describe("krachtmetingen", () => {
  it("vergelijkt met drie maanden geleden, of met de eerste meting", () => {
    const [a, b] = strengthTrends([test("been", 200, 80), test("been", 95, 100), test("been", 40, 104), test("been", 5, 110), test("borst", 50, 70), test("borst", 5, 70)], today);
    expect(a).toMatchObject({ id: "been", now: 110, from: { value: 100 }, stalledWeeks: null }); expect(a.change).toBeCloseTo(0.1);
    expect(b).toMatchObject({ id: "borst", from: { value: 70 }, change: 0 });
  });
  it("geeft geen verschil bij te weinig tijd ertussen, en laat oude apparaten weg", () => {
    expect(strengthTrends([test("been", 20, 80), test("been", 5, 90)], today)[0]).toMatchObject({ from: null, change: null });
    expect(strengthTrends([test("been", 200, 80), test("been", 90, 90)], today)).toEqual([]);
  });
  it("noemt stilstand pas na acht weken en twee metingen zonder verbetering, en vergeet pieken van een half jaar terug", () => {
    const weeks = (xs: [number, number][]) => strengthTrends(xs.map(([ago, kg]) => test("rug", ago, kg)), today)[0].stalledWeeks;
    expect(weeks([[126, 129], [90, 128], [40, 126], [7, 125]])).toBe(18);
    expect(weeks([[126, 129], [7, 125]])).toBeNull();
    expect(weeks([[50, 129], [30, 128], [7, 125]])).toBeNull();
    expect(weeks([[280, 200], [126, 100], [40, 105], [7, 106]])).toBeNull();
  });
  it("de coach volgt de meting en niet de gewichten, die met de methode van EGYM meeveranderen", () => {
    const lifts = [...[150, 143, 136, 129, 127, 82, 75].map((d) => lift(d, 2, 54, 12)), ...[24, 18, 8, 7].map((d) => lift(d, 1, 91, 10))];
    const d: CoachData = { today, goal: "muscle", aims: AIMS, activities: [], lifts, tests: [test("rug", 200, 112), test("rug", 126, 129), test("rug", 40, 126), test("rug", 7, 125)], protein: [], proteinGoal: 150, weights: [], recovery: [] };
    expect(effort(lifts, "rug", today)).toEqual({ sessions: 4, sets: 1 });
    const found = analyse(d), i = found.find((x) => x.key === "teststall:rug")!;
    expect(found.some((x) => /^(stall|improving):/.test(x.key))).toBe(false);
    expect(i.title).toBe("rug staat 18 weken stil"); expect(i.nextStep).toContain("twee sets"); expect(i.cause).toContain("gemiddeld 2 sets per keer, nu 1");
    expect(metric(d, i.metric!)).toMatchObject({ value: 125, unit: "kg" });
    expect(analyse({ ...d, tests: [] }).some((x) => x.key === "improving:rug")).toBe(true);
  });
  it("leest een meting van EGYM", () => {
    const m = { createdAt: "2026-12-19T12:34:57Z", timezone: "Europe/Amsterdam", strength: { value: 125, createdAt: "1970-01-01T00:00:00Z" }, source: "fitness_machine", exercise: { label: "EGYM Back Extension" } };
    expect(parseTest(m)).toMatchObject({ kg: 125, machine: { slug: "commit-back-extension" } });
    expect(parseTest({ ...m, source: "manual" })).toBeNull(); expect(parseTest({ ...m, strength: {} })).toBeNull(); expect(parseTest({ ...m, createdAt: "1970-01-01T00:00:00Z" })).toBeNull();
  });
});
