import { describe, expect, it } from "vitest";
import { dayItems } from "@/lib/domain/activity-stats";
import type { ActivityRow } from "@/lib/domain/types";

const act = (category: ActivityRow["category"], date: string, o: Partial<ActivityRow> = {}) => ({ id: category + date + (o.startedAt ?? ""), category, date, startedAt: `${date}T10:00:00Z`, durationS: 1800, distanceM: null, avgHr: null, setCount: null, ...o }) as ActivityRow;

describe("één regel per gymbezoek", () => {
  it("neemt kracht, fietsen erna en eigen sets samen", () => {
    const d = "2026-12-28", rows = [act("strength", d, { setCount: 11 }), act("ride", d, { startedAt: `${d}T10:32:00Z`, durationS: 1200 }), act("strength", d, { startedAt: `${d}T20:00:00Z`, setCount: 2, loose: true }), act("run", d, { startedAt: `${d}T19:00:00Z` })];
    expect(dayItems(rows)).toMatchObject([{ kind: "gym", sets: 13, cardio: [{ category: "ride" }] }, { kind: "one", row: { category: "run" } }]);
    expect(dayItems([rows[2]])).toMatchObject([{ kind: "one", row: { loose: true } }]);
  });
});
