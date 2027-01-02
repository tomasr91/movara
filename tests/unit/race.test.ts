import { describe, expect, it } from "vitest";
import { AIMS, toRace, type Race } from "@/lib/domain/aims";
import { addDays } from "@/lib/domain/dates";
import { analyse, type CoachData } from "@/lib/domain/insights";
import { runPlan } from "@/lib/domain/plan";
import { holdsFor, kmh, paceAt, raceHistory, raceView } from "@/lib/domain/race";
import type { ActivityRow } from "@/lib/domain/types";

const today = "2026-12-28", aim: Race = { km: 10, pace: 400 };
const run = (ago: number, km: number, pace: number): ActivityRow => { const date = addDays(today, -ago); return { id: `r${ago}`, category: "run", date, startedAt: `${date}T10:00:00Z`, durationS: km * pace, distanceM: km * 1000, avgHr: null } as ActivityRow; };
const data = (activities: ActivityRow[], race: Race | null = aim): CoachData => ({ today, goal: "fat_loss", aims: { ...AIMS, focus: [], cardio: 2, race }, activities, lifts: [], tests: [], protein: [], proteinGoal: 0, food: false, weights: [], recovery: [] });

describe("10 km op 9 km/u", () => {
  it("leest het loopdoel uit de database en uit de repo", () => {
    expect(toRace([{ kind: "run_pace", target: 400, distanceM: 10_000 }])).toEqual(aim); expect(toRace([{ kind: "run_pace", target: 400, distance_m: 10_000 }])).toEqual(aim);
    expect(toRace([{ kind: "run_pace", target: 400, distanceM: null }])).toBeNull(); expect(toRace([])).toBeNull(); expect(kmh(aim.pace)).toBe(9);
  });
  it("schat de tijd met Riegel en rekent een volle afstand zoals hij was", () => {
    // 5 km in 30 minuten hoort bij 10 km in ongeveer 62:33.
    expect(Math.round(paceAt({ km: 5, pace: 360 }, 10) * 10)).toBe(3753); expect(paceAt({ km: 10.2, pace: 410 }, 10)).toBe(410);
  });
  it("zegt niets zonder loops, en noemt een korte loop een grove schatting", () => {
    expect(raceView([], today, aim)).toEqual({ aim, longest: null, speed: null, hold: null, reached: null });
    expect(raceView([run(1, 2, 400)], today, aim).speed).toBeNull(); expect(raceView([run(1, 4, 400)], today, aim).speed?.rough).toBe(true); expect(raceView([run(50, 8, 400)], today, aim).longest).toBeNull();
  });
  it("is gehaald bij de hele afstand in het doeltempo", () => {
    expect(raceView([run(3, 10, 400)], today, aim).reached).toBe(addDays(today, -3)); expect(raceView([run(3, 10, 405)], today, aim).reached).toBeNull(); expect(raceView([run(3, 9, 380)], today, aim).reached).toBeNull();
    // Een fietsrit die als hardlopen binnenkwam.
    expect(raceView([run(3, 11.35, 185)], today, aim)).toEqual({ aim, longest: null, speed: null, hold: null, reached: null });
  });
  it("schat hoe ver je het doeltempo volhoudt, en is pas vol bij het doel", () => {
    expect(holdsFor({ km: 5, pace: 400 }, 400)).toBe(5); const hold = (km: number, pace: number) => raceView([run(3, km, pace)], today, aim).hold;
    // Ver genoeg en bijna snel genoeg is nog lang niet bijna klaar.
    expect(hold(5.4, 428)).toBe(1.5); expect(hold(8, 420)).toBe(3.5); expect(hold(10, 400)).toBe(10); expect(hold(6, 380)).toBe(10);
  });
});
it("toont het verloop per loop en per maand, met de kaart als laatste punt", () => {
  const rows = [run(70, 4, 400), run(20, 8, 460), run(10, 2, 380), run(3, 5.4, 428), run(3, 11, 185)], h = raceHistory(rows, today, aim);
  // Te kort voor een schatting telt wel mee als afstand, een fietsrit nergens.
  expect(h.speed.map((p) => p.date)).toEqual([70, 20, 3].map((n) => addDays(today, -n))); expect(h.speed.at(-1)!.value).toBeCloseTo(kmh(raceView(rows, today, aim).speed!.pace));
  expect(h.speed[1].value).toBeCloseTo(h.speed[1].raw); expect(h.months).toEqual([{ month: "2026-10-01", longest: 4, hold: 4 }, { month: "2026-11-01", longest: 0, hold: 0 }, { month: "2026-12-01", longest: 8, hold: 1.5 }]);
  expect(raceHistory([run(500, 8, 400)], today, aim)).toEqual({ speed: [], months: [] });
});
describe("wat je loopt", () => {
  /** Twee keer per week. Zonder eerdere loops telt alles als ineens veel meer. */
  const before = [30, 34, 37, 41, 44, 48, 51].map((n) => run(n, 6, 450)), key = (a: ActivityRow[]) => runPlan(data(a)).today.key;
  it("begint met wandelen en lopen, bouwt dan afstand op en zet er pas daarna tempo bij", () => {
    expect(key([])).toBe("run_start"); expect(key([run(60, 8, 420)])).toBe("run_start");
    expect(key([run(3, 3, 480), run(8, 3, 480)])).toBe("run_easier");
    const base = [...[2, 6, 9, 13, 16, 20, 23, 27].map((n) => run(n, 6, 450)), ...before]; expect(key(base)).toBe("run_pace"); expect(runPlan(data(base)).pace).toBe(400);
  });
  it("stelt de poging voor als je er bijna bent", () => { expect(key([run(3, 9.8, 402), run(6, 6, 440), run(10, 9, 440), run(13, 7, 440), run(17, 9, 440), run(20, 6, 440), run(24, 8, 440), ...before])).toBe("run_goal"); });
  it("laat de regels zonder loopdoel met rust", () => { expect(runPlan(data([3, 9, 15, 21, 26].map((n) => run(n, 6, 450)), null)).today.key).not.toMatch(/run_(pace|goal)/); });
});
describe("wat je resultaten zeggen", () => {
  it("meldt vooruitgang op het loopdoel en praat zonder voeding niet over eten", () => {
    const all = analyse(data([run(40, 5, 460), run(33, 5, 460), run(4, 8, 420)])); expect(all.map((x) => x.key)).toEqual(expect.arrayContaining(["race_faster", "race_further"])); expect(JSON.stringify(all)).not.toMatch(/eiwit|kcal|\beten\b/i);
    expect(analyse(data([run(4, 10, 400)])).map((x) => x.key)).toContain("race_done"); expect(analyse(data([]))).toEqual([]);
  });
});
