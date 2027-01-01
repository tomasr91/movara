import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import { dayItems } from "@/lib/domain/activity-stats";
import { reply } from "@/lib/domain/focus";
import type { CoachData } from "@/lib/domain/insights";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";

const today = "2026-12-28", NAME: Partial<Record<MuscleId, string>> = { shoulders: "Shoulder press", chest: "Chest press (machine)", back: "Seated row (machine)", biceps: "Dumbbell curl", triceps: "Triceps pushdown", quads: "Leg press (machine)" };
const lift = (m: MuscleId, date: string, sets: number) => ({ activityId: date, workoutId: date, exerciseId: m, exerciseSlug: m, exerciseName: NAME[m], date, primary: [m], secondary: [], sets: Array(sets).fill({ weightKg: 20, reps: 10, rir: null, isWarmup: false }) }) as unknown as LiftSession;
const act = (category: ActivityRow["category"], date: string, o: Partial<ActivityRow> = {}) => ({ id: category + date + (o.startedAt ?? ""), category, date, startedAt: `${date}T10:00:00Z`, durationS: 1800, distanceM: null, avgHr: null, setCount: null, ...o }) as ActivityRow;
const data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const days = ["2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26"], most = (["chest", "back", "biceps", "triceps", "quads"] as const).flatMap((m) => days.map((x) => lift(m, x, 4)));
const trained = { activities: days.map((x) => act("strength", x)), lifts: [...most, lift("shoulders", days[3], 4)] };
const still = [["2026-08-23", 129], ["2026-09-25", 128], ["2026-10-20", 127], ["2026-12-19", 125]].map(([date, kg]) => ({ exerciseId: "row", exerciseSlug: "row", exerciseName: "Seated row", date: date as string, kg: kg as number }));

describe("vragen", () => {
  it("antwoordt met een oordeel en één zin", () => {
    expect(reply("genoeg", data(trained))).toMatchObject({ verdict: "Bijna", text: expect.stringContaining("Over 4 weken het minst: schouders.") });
    expect(reply("genoeg", data({ ...trained, aims: { ...AIMS, focus: [] } }))).toEqual({ verdict: "Nog niet", text: "Je ging de laatste 4 weken gemiddeld 1 keer per week naar de gym. Je doel is 2." });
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
