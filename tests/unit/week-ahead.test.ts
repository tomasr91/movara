import { expect, it } from "vitest";
import { AIMS } from "@/lib/domain/aims";
import { addDays } from "@/lib/domain/dates";
import type { CoachData } from "@/lib/domain/insights";
import { nextUp } from "@/lib/domain/next-up";
import type { ActivityRow } from "@/lib/domain/types";
import { coachWeek } from "@/lib/domain/week-ahead";

const today = "2026-12-28";
const act = (n: number, category: ActivityRow["category"], min = 40, hour = 10) => { const date = addDays(today, -n); return { id: `${category}${n}`, date, startedAt: `${date}T${hour}:00:00Z`, category, durationS: min * 60, distanceM: null, source: "garmin" } as ActivityRow; };
const data = (activities: ActivityRow[], aims = AIMS): CoachData => ({ today, goal: "muscle", aims, activities, lifts: [], tests: [], protein: [], proteinGoal: 0, weights: [], recovery: [] }) as CoachData;
const plan = (x: ReturnType<typeof coachWeek>) => x.ahead.map((a) => a.key?.[0] ?? "-").join("");

it("zet zeven dagen terug naast zeven vooruit, zonder dag dubbel", () => {
  const open = coachWeek(data([act(2, "strength"), act(4, "run"), act(3, "walk")]), { strength: 2, cardio: 2 });
  expect([open.back[0].date, open.back[6].date, open.ahead[0].date, open.ahead[6].date]).toEqual(["2026-12-21", "2026-12-27", today, "2027-01-03"]);
  expect(open.back.map((b) => b.place)).toEqual([null, null, null, "cardio", null, "gym", null]);
  const done = coachWeek(data([act(0, "strength"), act(0, "run", 40, 18), act(1, "ride", 5)]), { strength: 2, cardio: 2 });
  expect(done.back.at(-1)).toEqual({ date: today, place: "gymCardio" }); expect(done.back[5].place).toBeNull(); expect(done.ahead[0].date).toBe("2026-12-29");
});
it("volgt je weekdoel en de rust van Home, Gym en Hardlopen", () => {
  const d = data([act(3, "strength"), act(5, "run"), act(12, "run"), act(19, "run")]), goal = { strength: 2, cardio: 2 }, w = coachWeek(d, goal);
  expect(w.ahead[0].key).toBe(nextUp(d, goal).key); expect(plan(w).replace(/-/g, "")).toHaveLength(3); expect(plan(w)).not.toMatch(/gg|rr/);
  // Drie loops in een week na een lange pauze: pas na twee dagen rust weer lopen.
  const sudden = coachWeek(data([act(1, "run"), act(4, "run"), act(7, "run")]), goal); expect(sudden.ahead.find((a) => a.key === "run")!.date >= "2026-12-30").toBe(true); expect(sudden.ahead[0].key).toBe("gym");
  // Met een loopdoel is elke cardio een loop, en één keer gym blijft één keer.
  const race = coachWeek(data([act(2, "strength"), act(3, "run"), act(10, "run"), act(13, "run")], { ...AIMS, race: { km: 10, pace: 400 } }), { strength: 1, cardio: 2 });
  expect(race.ahead.filter((a) => a.key === "run")).toHaveLength(2); expect(race.ahead.filter((a) => a.key === "gym")).toHaveLength(1);
});
