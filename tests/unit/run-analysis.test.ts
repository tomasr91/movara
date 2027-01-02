import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import type { CoachData } from "@/lib/domain/insights";
import { runPlan } from "@/lib/domain/plan";
import { reportView } from "@/lib/domain/report-view";
import { easyPace, fitterThan, heldUp, nextMinutes } from "@/lib/domain/run-analysis";
import type { ActivityRow } from "@/lib/domain/types";

const day = "2026-12-20", kms = (...x: [number, number][]) => x.map(([seconds, hr]) => ({ km: 1, seconds, hr }));
const run = (date: string, o: Partial<ActivityRow> = {}) => ({ id: date, category: "run", date, startedAt: `${date}T10:00:00Z`, durationS: 1980, distanceM: 4000, avgHr: 140, typeName: "Hardlopen", splits: kms([490, 136], [500, 140], [490, 140], [470, 149]), ...o }) as ActivityRow;
const data = (activities: ActivityRow[]): CoachData => ({ today: day, goal: "muscle", aims: AIMS, easyHr: 145, activities, lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [] });

describe("wat je van een loop leert", () => {
  it("haalt je rustige tempo uit de kilometers onder je grens", () => {
    expect(easyPace(run(day), 145)).toMatchObject({ pace: 495, under: 145 }); expect(easyPace(run(day), 145)!.kms.map((k) => k.easy)).toEqual([true, true, true, false]);
    expect(easyPace(run(day), 138)!.pace).toBeNull(); expect(easyPace(run(day))).toBeNull(); expect(easyPace(run(day, { gpsOff: true }), 145)).toBeNull();
  });
  it("ziet of je het volhield, en zwijgt bij blokken of te weinig kilometers", () => {
    expect(heldUp(run(day))!.level).toBe("yes");
    expect(heldUp(run(day, { splits: kms([480, 140], [480, 140], [480, 150], [480, 150]) }))!.level).toBe("almost");
    expect(heldUp(run(day, { splits: kms([480, 135], [480, 135], [520, 150], [520, 150]) }))!.level).toBe("no");
    expect(heldUp(run(day, { splits: kms([400, 140], [520, 140], [400, 150], [520, 150]) }))).toBeNull(); expect(heldUp(run(day, { splits: kms([480, 140], [480, 140], [480, 140]) }))).toBeNull();
  });
  it("vergelijkt bij dezelfde hartslag en trekt pas een conclusie vanaf vier loops", () => {
    const old = ["2026-11-01", "2026-11-10", "2026-11-20"].map((d) => run(d, { durationS: 2200 })), now = run(day), f = fitterThan(now, [...old, now], 145)!;
    expect(f).toMatchObject({ enough: true, level: "up", hr: 145 }); expect(f.runs).toHaveLength(4); expect(f.change).toBeCloseTo(2200 / 1980 - 1); expect(f.runs[3].pace).toBeCloseTo((495 * 140) / 145);
    expect(fitterThan(now, [old[0], now], 145)!.enough).toBe(false); expect(fitterThan(now, [now], 145)).toBeNull();
    // Een loop in blokken of met slechte gps doet niet mee.
    expect(fitterThan(now, [run("2026-11-01", { avgHr: 165 }), run("2026-11-02", { gpsOff: true }), now], 145)).toBeNull();
  });
  it("maakt de volgende loop alleen langer als je het volhield, tot 45 minuten", () => {
    expect(nextMinutes(run(day, { durationS: 2050 }))).toEqual({ minutes: 40, longer: true }); expect(nextMinutes(run(day, { durationS: 3300 }))).toEqual({ minutes: 45, longer: false });
    expect(nextMinutes(run(day, { durationS: 2050, splits: null }))).toEqual({ minutes: 35, longer: false }); expect(nextMinutes(run(day, { durationS: 900 })).minutes).toBe(30); expect(nextMinutes(undefined).minutes).toBe(30);
  });
  it("laat een loop doorgroeien tot een uur zolang je boven je vetdoel zit", () => {
    const ride = { ...run("2026-12-18"), id: "fiets", category: "ride", source: "commit", splits: null } as ActivityRow, plan = (durationS: number, fat: number | null, now?: number) => runPlan({ ...data([run(day, { durationS }), ride]), aims: { ...AIMS, body: { weight: null, muscle: null, fat } }, weights: now ? [{ date: day, value: 80, fat: now }] : [] });
    expect(plan(2700, 14, 18).length).toBe("50 min"); expect(plan(2700, 14, 18).today.why).toContain("bij je doel van 14% vet"); expect(plan(3900, 14, 18).length).toBe("60 min"); expect(plan(2700, 14).length).toBe("50 min");
    expect(plan(2700, 14, 13.5).length).toBe("45 min"); expect(plan(2700, null, 18).length).toBe("45 min"); expect(plan(2700, null, 18).today.why).not.toContain("vet");
  });
  it("houdt elke loop rustig zolang je boven je vetdoel zit, ook zonder blokken op de fiets", () => {
    const plan = (fat: number | null) => runPlan({ ...data([1, 4, 8, 12].map((n) => run(`2026-12-${String(20 - n).padStart(2, "0")}`))), aims: { ...AIMS, body: { weight: null, muscle: null, fat } } });
    expect(plan(null).today.key).toBe("run_blocks"); expect(plan(14).today.key).toBe("run_easier"); expect(plan(14).later.map((t) => t.key)).not.toContain("run_harder");
  });
  it("geeft in het verslag en bij Hardlopen hetzelfde advies", () => {
    const d = data([run(day, { durationS: 2050 }), { ...run("2026-12-18"), id: "fiets", category: "ride", source: "commit", splits: null } as ActivityRow]), v = reportView(d, day)!;
    expect(v.nextRun).toEqual(runPlan(d)); expect(v.nextRun).toMatchObject({ length: "40 min", pace: 495, limit: 144, today: { title: "Loop 40 minuten rustig" } }); expect(v.nextRun!.today.step).toContain("8:15 per kilometer");
    expect(v.report.next[0].title).toBe("Loop 40 minuten rustig"); expect(v.next).toEqual([]); expect(v.cardio[0].analysis!.goal).toMatchObject({ minutes: 67, target: 60, rough: true });
  });
});
