import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import { fitnessChange, fitnessLine, pacing, trusted, withEasy, zoneShare } from "@/lib/domain/fitness";
import { easyHr, toActivity, toRest } from "@/lib/domain/garmin-parse";
import { tipsFor } from "@/lib/domain/sport-tip";
import type { CoachData } from "@/lib/domain/insights";
import type { ActivityRow } from "@/lib/domain/types";

const today = "2026-12-28";
const run = (date: string, o: Partial<ActivityRow> = {}) => ({ id: date, category: "run", date, startedAt: `${date}T10:00:00Z`, durationS: 2400, distanceM: 6000, avgHr: 150, ...o }) as ActivityRow;
const splits = (...s: number[]) => s.map((seconds) => ({ km: 1, seconds }));

describe("conditie", () => {
  it("maakt één lijn van het laatste jaar en vergelijkt pas als beide periodes er zijn", () => {
    const rows = [run("2026-12-20", { vo2max: 47 }), run("2026-10-01", { vo2max: 45 }), run("2026-11-30"), run("2025-10-01", { vo2max: 40 })];
    expect(fitnessLine(rows, today)).toEqual([{ date: "2026-10-01", value: 45 }, { date: "2026-12-20", value: 47 }]);
    expect(fitnessChange(rows, today)).toEqual({ from: 45, now: 47, change: 2 }); expect(fitnessChange(rows.slice(0, 1), today)).toBeNull();
  });
  it("telt tijd boven de rustige zone, maar niet uit een paar minuten", () => {
    expect(zoneShare([run("2026-12-20", { hrZones: { seconds: [0, 600, 1200, 600, 0], easy: 134 } })])).toEqual({ above: 0.75, hard: 0.25, easy: 134, count: 1 });
    expect(zoneShare([run("2026-12-20", { hrZones: { seconds: [0, 60, 60, 0, 0] } })])).toBeNull(); expect(zoneShare([run("2026-12-20")])).toBeNull();
  });
  it("laat je eigen grens voorgaan op de zones van Garmin", () => {
    // Van 130 tot en met 159, elk een minuut. Garmin: rustig tot en met 134, zone 4 vanaf 154.
    const row = run("2026-12-26", { hrZones: { seconds: [0, 300, 1140, 360, 0], easy: 134, beats: { from: 130, seconds: Array(30).fill(60) } } }), own = (n: number | null, r = row) => withEasy([r], n)[0].hrZones;
    expect(own(null)).toBe(row.hrZones); expect(own(145)).toMatchObject({ easy: 144, seconds: [0, 900, 540, 360, 0] }); expect(zoneShare(withEasy([row], 145))).toMatchObject({ above: 0.5, hard: 0.2, easy: 144 });
    // Ligt je grens in zone 4, dan blijft het totaal kloppen.
    expect(own(156)!.seconds).toEqual([0, 1560, 0, 240, 0]);
    // Zonder tijd per hartslag is er geen eerlijk antwoord. Fietsen heeft een andere grens.
    expect(own(145, { ...row, hrZones: { seconds: [0, 300, 1140, 360, 0], easy: 134 } })).toBeNull(); expect(own(145, { ...row, category: "ride" })).toBe(row.hrZones);
  });
  it("ziet te snel beginnen, inzakken en een snelle laatste kilometer", () => {
    const kind = (...s: number[]) => pacing(run("2026-12-20", { splits: splits(...s) }))?.kind;
    expect(kind(330, 360, 365, 370, 375)).toBe("fast_start"); expect(kind(360, 360, 362, 361, 365, 400, 410)).toBe("fade"); expect(kind(433, 446, 506, 474, 433, 438, 332)).toBe("fast_finish");
    expect(kind(360, 362, 358, 361, 360)).toBeUndefined(); expect(kind(300, 360, 400)).toBeUndefined();
  });
  it("maakt er sporttips van", () => {
    const d = { today, goal: "muscle", aims: AIMS, lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], activities: [run("2026-12-26", { hrZones: { seconds: [0, 300, 2000, 100, 0], easy: 134 }, splits: splits(330, 360, 365, 370, 375) })] } as unknown as CoachData, tips = tipsFor(d, "run");
    expect(tips.find((t) => t.key === "run_easier")).toMatchObject({ why: "In je laatste loop zat je hartslag 88% van de tijd boven je rustige zone.", step: "Blijf een hele loop onder de 135 slagen per minuut. Wandel gerust een stukje als hij te hoog wordt." });
    expect(tips.find((t) => t.key === "run_even")?.title).toBe("Begin je loop rustiger");
  });
});
it("bouwt niet op afstand en tempo van een loop met slechte gps", () => {
  const raw = { activityId: 7, startTimeGMT: "2026-06-01 06:00:00", duration: 1800, distance: 5000, averageHR: 143, activityType: { typeKey: "running" } }, off = (gps: { missing: number; jumps: number } | null) => toActivity(raw, { splits: splits(433, 446, 506, 474, 433, 438, 332), gps })?.gpsOff;
  expect(off({ missing: 776, jumps: 32 })).toBe(true); expect(off({ missing: 0, jumps: 9 })).toBe(true); expect(off({ missing: 13, jumps: 0 })).toBeNull(); expect(off(null)).toBeNull();
  const [a, b] = trusted([run("2026-12-26", { gpsOff: true, splits: splits(433, 446, 506, 474, 433, 438, 332) }), run("2026-12-20", { splits: splits(360) })]);
  expect(a).toMatchObject({ distanceM: null, splits: null, avgHr: 150, durationS: 2400 }); expect(pacing(a)).toBeNull(); expect(b).toMatchObject({ distanceM: 6000, splits: splits(360) });
});
describe("conditie uit Garmin", () => {
  const raw = { activityId: 7, startTimeGMT: "2026-06-01 06:00:00", duration: 1800, distance: 5000, activityType: { typeKey: "running" }, vO2MaxValue: 46, hrTimeInZone_2: 600.4, hrTimeInZone_3: 1200 };
  it("leest VO2 max, zones en kilometers", () => {
    expect(toActivity(raw, { vo2: 45.8, splits: splits(360) }, 134)).toMatchObject({ vo2max: 45.8, hrZones: { seconds: [0, 600, 1200, 0, 0], easy: 134 }, splits: splits(360) });
    expect(toActivity(raw)).toMatchObject({ vo2max: 46, splits: null }); expect(toActivity({ ...raw, vO2MaxValue: null, activityType: { typeKey: "cycling" } }, { vo2: 46, splits: splits(120) })).toMatchObject({ vo2max: null, splits: null });
    expect(easyHr([{ sport: "DEFAULT", zone3Floor: 135 }])).toBe(134); expect(easyHr([])).toBeUndefined();
  });
  it("telt rusthartslag alleen in weken met genoeg metingen", () => {
    expect(toRest({ "2026-05-10": 67, "2026-05-11": 88 })).toEqual([]);
    expect(toRest(Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`2026-05-0${i}`, 55 + i])))).toEqual([{ date: "2026-05-05", restingHr: 60 }]);
  });
});
