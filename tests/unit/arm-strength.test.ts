import { AIMS } from "@/lib/domain/aims";
import { expect, it } from "vitest";
import { strengthGroups, strengthRows } from "@/lib/domain/arm-strength";
import { cardioMinutes, cardioWeeks, fitnessRuns } from "@/lib/domain/fitness";
import { reply } from "@/lib/domain/focus";
import type { CoachData } from "@/lib/domain/insights";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";

const today = "2026-12-28", pct = (n: number) => `${Math.round(n * 100)}%`;
const lift = (slug: string, m: MuscleId, date: string, weightKg: number) => ({ activityId: date, workoutId: date, exerciseId: slug, exerciseSlug: slug, exerciseName: slug, date, primary: [m], secondary: [], bodyweight: false, sets: [{ weightKg, reps: 10, rir: null, isWarmup: false }] }) as unknown as LiftSession;
const test = (slug: string, date: string, kg: number) => ({ exerciseId: slug, exerciseSlug: slug, exerciseName: slug, date, kg });
const data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const row = [test("row", "2026-09-20", 100), test("row", "2026-12-20", 110)], words = (d: CoachData) => strengthRows(d).arms.map((a) => [a.name, !a.trend ? "Nog niet" : a.trend.change === null ? "Nieuw" : pct(a.trend.change)]);

it("zet armen en schouders voorop, ook als er nog weinig te zien is", () => {
  expect(strengthRows(data({}))).toEqual({ arms: [], machines: [] });
  const first = data({ tests: row, lifts: [lift("press", "shoulders", today, 20)] });
  expect(words(first)).toEqual([["press", "Nieuw"], ["Dumbbell curl", "Nog niet"], ["Overhead triceps extension", "Nog niet"]]); expect(strengthRows(first).machines.map((m) => m.slug)).toEqual(["row"]);
  expect(reply("sterker", first)!.text).toBe("1 van 1 apparaten sterker dan drie maanden geleden. Je armen en schouders volg je pas net.");
});
it("toont het verschil na twee weken, uit je sets of uit een krachtmeting", () => {
  expect(words(data({ lifts: [lift("press", "shoulders", "2026-12-20", 20), lift("press", "shoulders", today, 25)] }))[0]).toEqual(["press", "Nieuw"]);
  const d = data({ tests: [...row, test("curl", "2026-09-20", 40), test("curl", "2026-12-20", 44)], lifts: [lift("press", "shoulders", "2026-12-10", 20), lift("press", "shoulders", today, 25), lift("curl", "biceps", "2026-12-20", 30)] }), r = strengthRows(d);
  expect(words(d)).toEqual([["press", "25%"], ["curl", "10%"], ["Overhead triceps extension", "Nog niet"]]); expect(r.arms.map((a) => a.fromSets)).toEqual([true, false, true]); expect(r.machines.map((m) => m.slug)).toEqual(["row"]);
  expect(reply("sterker", d)!.text).toBe("3 van 3 oefeningen sterker dan eerst.");
});
it("telt cardio per week en wacht met VO2 max op genoeg goede loops", () => {
  const act = (category: ActivityRow["category"], date: string, min: number, o: Partial<ActivityRow> = {}) => ({ category, date, durationS: min * 60, ...o }) as ActivityRow;
  const rows = [act("ride", today, 20), act("run", "2026-12-22", 40), act("strength", today, 60), act("run", "2026-12-21", 30)];
  expect(cardioWeeks(rows, today, 2)).toEqual([{ from: "2026-12-15", to: "2026-12-21", minutes: 30 }, { from: "2026-12-22", to: today, minutes: 60 }]); expect(cardioMinutes(rows, today)).toBe(23);
  const runs = ["2026-11-01", "2026-11-15", "2026-12-01", "2026-12-20"].map((d) => act("run", d, 40, { vo2max: 46 }));
  expect(fitnessRuns(runs, today)).toEqual({ count: 4, enough: true }); expect(fitnessRuns([...runs.slice(1), { ...runs[0], gpsOff: true }], today)).toEqual({ count: 3, enough: false });
});
it("verdeelt alles in sterker, gelijk en minder sterk", () => {
  const two = (slug: string, now: number) => [test(slug, "2026-09-20", 100), test(slug, "2026-12-20", now)], g = strengthGroups(strengthRows(data({ tests: [...row, ...two("leg", 105), ...two("abs", 102), ...two("chest", 93)], lifts: [lift("press", "shoulders", today, 20)] })));
  expect([g.better, g.same, g.less].map((l) => l.map((x) => x.t.slug))).toEqual([["row", "leg"], ["abs"], ["chest"]]); expect(g.total).toBe(4); expect(g.fresh).toEqual(["press"]);
});
