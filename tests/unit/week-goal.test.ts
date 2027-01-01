import { describe, expect, it } from "vitest";
import type { ActivityRow } from "@/lib/domain/types";
import { proteinTrend } from "@/lib/domain/protein-trend";
import { gymVisits, lastWeek, perWeek } from "@/lib/domain/week-goal";

const today = "2026-12-27"; // Een zondag.
const act = (category: ActivityRow["category"], date: string, minutes: number, more: Partial<ActivityRow> = {}) => ({ id: `${category}${date}`, category, date, icon: category, durationS: minutes * 60, distanceM: null, avgHr: null, ...more }) as ActivityRow;

describe("weekdoel", () => {
  it("telt dagen, en kort infietsen niet als cardio", () => {
    expect(lastWeek([act("strength", today, 60), act("strength", today, 30), act("ride", today, 9), act("ride", "2026-12-21", 15), act("strength", "2026-12-20", 60)], today)).toEqual({ strength: 1, cardio: 1 });
  });
  it("rekent het gemiddelde per week over vier weken", () => { expect(perWeek([act("strength", today, 60), act("strength", "2026-12-01", 60), act("strength", "2026-11-29", 60), act("run", "2026-12-20", 30)], today)).toEqual({ strength: 0.5, cardio: 0.25 }); });
  it("zet per week hoe vaak je naar de gym ging, zonder losse sets", () => {
    const v = gymVisits([act("strength", "2026-12-20", 60), act("strength", "2026-12-16", 60), act("strength", "2026-12-16", 20), act("strength", "2026-12-07", 60), act("strength", today, 5, { loose: true }), act("run", today, 30)], 2, today);
    expect(v.weeks.map((w) => w.times)).toEqual([0, 0, 0, 0, 0, 1, 2, 0]); expect(v.weeks.at(-1)).toMatchObject({ from: "2026-12-21", to: today }); expect(v).toMatchObject({ last: "2026-12-20", perWeek: 0.75, goal: 2 }); expect(gymVisits([], 2, today).last).toBeNull();
  });
});
describe("eiwit op Analyse", () => {
  const day = (date: string, grams: number[], dinner = true) => ({ date, goal: 100, dinner, items: grams.map((protein) => ({ name: "iets", foodId: null, protein })) });
  it("telt alleen dagen die af zijn in het gemiddelde, en vandaag nog niet", () => {
    const t = proteinTrend([day(today, [200, 20]), day("2026-12-26", [60, 45]), day("2026-12-25", [40, 35]), day("2026-12-24", [10], false), day("2026-12-19", [300, 1])], today, 100);
    expect(t.days).toHaveLength(7); expect(t.days.at(-1)).toMatchObject({ date: "2026-12-26", grams: 110, full: true }); expect(t.days.at(-3)!.full).toBe(false); expect(t.perDay).toBe(95); expect(t.met).toBe(1);
    expect(proteinTrend([], today, 100)).toMatchObject({ perDay: null, met: 0 });
  });
});
