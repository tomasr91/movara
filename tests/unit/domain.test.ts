import { AIMS } from "@/lib/domain/aims";
import { lastFetched } from "@/lib/domain/dates";
import { describe, expect, it } from "vitest";
import { heatmap, isDuplicate, moments, monthTrend, runRecords, totals, walkCounts } from "@/lib/domain/activity-stats";
import { correlate, movingAverage, proteinGoal, weeklySlope } from "@/lib/domain/body";
import { addDays, addMonths, buckets, dayInZone, isoWeek, weekStart, zonedToUtc } from "@/lib/domain/dates";
import { analyse, judge, metric, type CoachData } from "@/lib/domain/insights";
import { e1rm, liftRecords, muscleStats, stagnation, suggest, summarize, volume } from "@/lib/domain/strength";
import type { ActivityRow, LiftSession, SetRow } from "@/lib/domain/types";
import { parseDuration, parseNum } from "@/lib/format";
import { stableId, uuidv7 } from "@/lib/uuid";

const set = (weightKg: number, reps: number, rir: number | null = null, isWarmup = false): SetRow => ({ weightKg, reps, rir, isWarmup });
const lift = (date: string, sets: SetRow[], o: Partial<LiftSession> = {}): LiftSession => ({
  workoutId: `w-${date}`, activityId: `a-${date}`, date, exerciseId: "bench", exerciseSlug: "bench-press", exerciseName: "Bench press",
  bodyweight: false, compound: true, incrementKg: 2.5, primary: ["chest"], secondary: ["triceps", "shoulders"], repMin: 8, repMax: 10, targetRir: 1, sets, ...o,
});
const act = (date: string, o: Partial<ActivityRow> = {}): ActivityRow => ({
  id: `${date}-${o.category ?? "run"}`, date, startedAt: `${date}T08:00:00Z`, category: "run", typeId: "t", typeName: "Hardlopen", icon: "run", paceUnit: "min_km",
  title: null, durationS: 1800, distanceM: 5000, avgHr: null, elevationM: null, source: "manual", volumeKg: null, setCount: null, ...o,
});

describe("datums", () => {
  it("weken beginnen op maandag, ook over de jaargrens", () => {
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(isoWeek("2027-01-03")).toEqual({ year: 2026, week: 53 });
  });
  it("maanden optellen klemt op de laatste dag", () => expect(addMonths("2026-03-31", -1)).toBe("2026-02-28"));
  it("lokale tijd klopt in zomer- en wintertijd", () => {
    expect(zonedToUtc("2026-07-01", "08:00", "Europe/Amsterdam").toISOString()).toBe("2026-07-01T06:00:00.000Z");
    expect(zonedToUtc("2026-12-01", "08:00", "Europe/Amsterdam").toISOString()).toBe("2026-12-01T07:00:00.000Z");
    expect(zonedToUtc("2026-10-25", "12:00", "Europe/Amsterdam").toISOString()).toBe("2026-10-25T11:00:00.000Z");
  });
  it("een late avond hoort bij de lokale dag", () => expect(dayInZone(new Date("2026-06-30T22:30:00Z"), "Europe/Amsterdam")).toBe("2026-07-01"));
  it("periodes sluiten op elkaar aan", () => {
    for (const p of ["week", "maand", "kwartaal", "jaar", "alles"] as const) {
      const b = buckets(p, "2026-12-25", "2025-02-10");
      b.slice(1).forEach((x, i) => expect(x.start).toBe(addDays(b[i].end, 1)));
      expect(b.at(-1)!.end >= "2026-12-25").toBe(true);
    }
    expect(buckets("alles", "2026-12-25", "2025-02-10")[0].start).toBe("2025-02-01");
  });
});

describe("kracht", () => {
  it("volume is gewicht × herhalingen zonder warming-up", () => expect(volume([set(40, 10, null, true), set(60, 10), set(60, 9), set(60, 8)])).toBe(1620));
  it("1RM volgens Epley, alleen tot 12 herhalingen", () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(60, 10)).toBeCloseTo(80);
    expect(e1rm(40, 20)).toBeNull();
  });
  it("records: nulmeting, daarna alleen echte verbeteringen", () => {
    const r = liftRecords([lift("2026-01-08", [set(60, 10)]), lift("2026-01-01", [set(60, 8)]), lift("2026-01-15", [set(60, 10)]), lift("2026-01-22", [set(62.5, 6)])]);
    expect(r.filter((x) => x.kind === "weight").map((x) => [x.date, x.value, x.previous])).toEqual([["2026-01-01", 60, null], ["2026-01-22", 62.5, 60]]);
    expect(r.filter((x) => x.kind === "e1rm").map((x) => x.date)).toEqual(["2026-01-01", "2026-01-08"]);
  });
  it("een warming-upset is nooit een record", () => expect(liftRecords([lift("2026-01-01", [set(100, 1, null, true)])])).toEqual([]));
  it("lichaamsgewicht volgt herhalingen", () => {
    const s = lift("2026-01-01", [set(0, 9), set(0, 7)], { bodyweight: true });
    expect(summarize(s)).toMatchObject({ topReps: 9, e1rm: null, volume: 0 });
    expect(liftRecords([s])).toMatchObject([{ kind: "reps", value: 9 }]);
  });
  const t = { repMin: 8, repMax: 10, targetRir: 1 };
  it("overload: herhaling, gewicht, aanhouden", () => {
    expect(suggest([lift("2026-01-01", [set(60, 10), set(60, 9), set(60, 8)])], t)).toMatchObject({ kind: "add_rep", weightKg: 60, reps: 9 });
    expect(suggest([lift("2026-01-01", [set(60, 10, 1), set(60, 10, 1), set(60, 10, 1)])], t)).toMatchObject({ kind: "add_weight", weightKg: 62.5, reps: 8 });
    expect(suggest([lift("2026-01-01", [set(60, 10, 0), set(60, 10, 0), set(60, 10, 0)])], t).kind).toBe("hold");
    expect(suggest([lift("2026-01-01", [set(60, 8), set(60, 6)])], t).kind).toBe("hold");
    expect(suggest([], { ...t, targetWeightKg: 50 })).toMatchObject({ kind: "first", weightKg: 50 });
  });
  it("stagnatie vraagt tijd én trainingen", () => {
    const flat = [0, 7, 14, 21, 28, 35].map((d) => lift(addDays("2026-01-01", d), [set(60, 8)]));
    expect(stagnation(flat)).toMatchObject({ stalled: true, sinceBest: 5 });
    expect(suggest(flat, t).kind).toBe("review");
    expect(stagnation(flat.slice(0, 4))!.stalled).toBe(false);
    expect(stagnation([...flat, lift("2026-02-12", [set(65, 8)])])!.stalled).toBe(false);
  });
  it("secundaire spiergroepen tellen half", () => {
    const m = muscleStats([lift("2026-01-01", [set(60, 10), set(60, 10), set(20, 10, null, true)])]);
    expect(m.chest).toMatchObject({ sets: 2, directSets: 2, sessions: 1, volume: 1200 });
    expect(m.triceps).toMatchObject({ sets: 1, directSets: 0, sessions: 0, volume: 600 });
  });
});

describe("activiteiten", () => {
  const rows = [act("2026-12-01"), act("2026-12-24", { category: "strength", distanceM: null, durationS: 3600 }), act("2026-11-20"), act("2026-11-28")];
  it("telt aantal, tijd en afstand apart", () => {
    expect(totals(rows)).toMatchObject({ count: 4, seconds: 9000, meters: 15000, days: 4 });
  });
  it("rekent het gemiddelde per week per maand uit", () => {
    const day = (d: string, category: ActivityRow["category"] = "run") => act(d, { category }), t = monthTrend([day("2026-12-01"), day("2026-12-14", "strength"), day("2026-12-20"), day("2026-11-17"), day("2026-11-30", "strength")], "2026-12-14", 3);
    expect(t.map((x) => x.month)).toEqual(["2026-10-01", "2026-11-01", "2026-12-01"]);
    // Oktober is van voor de eerste activiteit, november telt vanaf de 17e (twee weken), december tot en met de 14e.
    expect(t[0].value).toBeNull(); expect(t[1].value).toEqual({ total: 1, gym: 0.5, gymCardio: 0, cardio: 0.5 }); expect(t[2].value).toEqual({ total: 1, gym: 0.5, gymCardio: 0, cardio: 0.5 });
    expect(monthTrend([], "2026-12-14", 1)[0].value).toBeNull();
  });
  it("telt infietsen en kracht vlak na elkaar als één sportmoment", () => {
    const at = (time: string, durationS: number, category: ActivityRow["category"], d = "2026-12-19") => act(d, { startedAt: `${d}T${time}Z`, durationS, category });
    const rows = [at("12:46:00", 1000, "strength"), at("12:30:00", 900, "ride"), at("13:05:00", 600, "ride"), at("18:00:00", 1800, "run"), at("12:30:00", 900, "ride", "2026-12-18")], m = moments(rows);
    expect(m.map((x) => [x.date, x.category])).toEqual([["2026-12-18", "ride"], ["2026-12-19", "strength"], ["2026-12-19", "run"]]);
    expect(m.map((x) => x.place)).toEqual(["cardio", "gymCardio", "cardio"]); expect(monthTrend(rows, "2026-12-24", 1)[0].value).toMatchObject({ total: 3, gym: 0, gymCardio: 1, cardio: 2 });
    // Kort infietsen is nog geen cardio. Fietsen in de gym hoort bij het bezoek, ook met een uur ertussen. Zonder kracht is het cardio.
    const gym = (time: string, durationS: number, category: ActivityRow["category"], d?: string) => ({ ...at(time, durationS, category, d), source: "commit" }), places = (r: ActivityRow[]) => moments(r).map((x) => x.place);
    expect(places([gym("09:00:00", 300, "ride"), gym("09:10:00", 2400, "strength")])).toEqual(["gym"]); expect(places([gym("09:00:00", 1800, "strength"), gym("10:30:00", 1200, "ride")])).toEqual(["gymCardio"]);
    expect(moments([gym("09:00:00", 1500, "ride")])[0]).toMatchObject({ place: "cardio", gym: true }); expect(places([gym("08:00:00", 1800, "strength"), gym("18:00:00", 1200, "ride")])).toEqual(["gym", "cardio"]);
  });
  it("zet elke dag in de heatmap, met dezelfde soorten als de trend en fietsen naar werk apart", () => {
    const day = (d: string, o: Partial<ActivityRow> = {}, countsAsSport = true) => ({ ...act(d, o), countsAsSport }), work = { typeId: stableId("sport:woon-werk-elektrisch"), category: "ride" as const };
    const rows = [day("2026-12-26"), day("2026-12-26", { category: "strength", startedAt: "2026-12-26T19:00:00Z" }), day("2026-12-24", work, false), day("2026-12-24", work, false), day("2026-12-23", { category: "walk" }, false), day("2025-12-01")], h = heatmap(rows, "2026-12-26", "2026-12-26"), at = (d: string) => h.weeks.flat().find((x) => x.date === d)!;
    expect([h.from, h.to, h.weeks.length, h.weeks.at(-1)![0].date]).toEqual(["2026-06-29", "2026-12-26", 26, "2026-12-21"]);
    expect(at("2026-12-26").kinds).toEqual(["cardio", "gym"]); expect(at("2026-12-24")).toMatchObject({ count: 2, kinds: ["commute"] }); expect(at("2026-12-23")).toMatchObject({ count: 1, kinds: [] });
    expect(h.perMonth).toEqual([{ month: "2026-12-01", gym: 1, gymCardio: 0, cardio: 1, commute: 2 }]);
    // Een oudere dag schuift het venster in hele halve jaren terug.
    const old = heatmap(rows, "2026-12-26", "2025-12-01"); expect(old.from <= "2025-12-01" && old.to >= "2025-12-01").toBe(true); expect(old.weeks.flat().find((x) => x.date === "2025-12-01")!.kinds).toEqual(["cardio"]);
    expect(heatmap(rows, "2026-12-26", "2026-06-28").to).toBe("2026-06-28");
  });
  it("herkent dubbelen op overlap en afstand", () => {
    const a = { id: "a", category: "run" as const, startedAt: new Date("2026-12-01T08:00:00Z"), durationS: 1800, distanceM: 5000 };
    expect(isDuplicate(a, { ...a, id: "b", startedAt: new Date("2026-12-01T08:03:00Z"), distanceM: 5080 })).toBe(true);
    expect(isDuplicate(a, { ...a, id: "b", startedAt: new Date("2026-12-01T09:00:00Z") })).toBe(false);
    expect(isDuplicate(a, { ...a, id: "b", category: "walk" })).toBe(false);
    expect(isDuplicate(a, { ...a, id: "b", distanceM: 9000 })).toBe(false);
  });
  it("korte wandeling is geen sportmoment", () => {
    expect(walkCounts({ durationS: 600, distanceM: 800 }, { minutes: 20, km: 1.5 })).toBe(false);
    expect(walkCounts({ durationS: 600, distanceM: 1600 }, { minutes: 20, km: 1.5 })).toBe(true);
  });
  it("looprecords per minimale afstand", () => {
    const r = runRecords([act("2026-01-01"), act("2026-01-08", { durationS: 1700 }), act("2026-01-15", { distanceM: 10000, durationS: 3600 })]);
    expect(r.filter((x) => x.kind === "run_pace_5000").map((x) => x.value)).toEqual([360, 340]);
    expect(r.filter((x) => x.kind === "run_distance").map((x) => x.value)).toEqual([5000, 10000]);
  });
});

describe("lichaam en voeding", () => {
  it("voortschrijdend gemiddelde over 7 dagen", () => {
    const m = movingAverage([{ date: "2026-01-01", value: 80 }, { date: "2026-01-04", value: 82 }, { date: "2026-01-09", value: 84 }]);
    expect(m.map((x) => x.value)).toEqual([80, 81, 83]);
  });
  it("helling per week", () => {
    const pts = Array.from({ length: 15 }, (_, i) => ({ date: addDays("2026-01-01", i), value: 80 + i * 0.1 }));
    expect(weeklySlope(pts)!.perWeek).toBeCloseTo(0.7);
    expect(weeklySlope(pts.slice(0, 10))).toBeNull();
  });
  it("eiwitdoel volgt gewicht en doel, handmatig gaat voor", () => {
    const o = { mode: "auto", manualG: null, perKg: null, goal: "muscle" as const, weightKg: 80 };
    expect(proteinGoal(o)).toMatchObject({ grams: 115, top: 145, basis: "weight" });
    expect(proteinGoal({ ...o, mode: "manual", manualG: 160 })).toMatchObject({ grams: 130, top: 160 });
    // Bij 70 kilo is dat 100 tot 125 gram.
    expect(proteinGoal({ ...o, perKg: null, goal: "muscle", weightKg: 70 })).toMatchObject({ grams: 100, top: 125 });
    expect(proteinGoal({ ...o, weightKg: null }).basis).toBe("fallback");
  });
  it("geen verband bij te weinig data", () => {
    expect(correlate([[1, 1], [2, 2]])).toBeNull();
    expect(correlate(Array.from({ length: 20 }, (_, i) => [i, i * 2] as [number, number]))).toMatchObject({ strength: "strong" });
  });
});

describe("coach", () => {
  const today = "2026-12-25";
  const empty: CoachData = { today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [] };
  const full: CoachData = {
    ...empty,
    lifts: Array.from({ length: 10 }, (_, i) => lift(addDays(today, -63 + i * 7), [set(60, 8), set(60, 8), set(60, 8)])),
    protein: Array.from({ length: 12 }, (_, i) => ({ date: addDays(today, -i - 1), grams: 110, goal: 150 })),
    weights: Array.from({ length: 20 }, (_, i) => ({ date: addDays(today, -i), value: 80 })),
    recovery: Array.from({ length: 30 }, (_, i) => ({ date: addDays(today, -i), fatigue: null, soreness: null, recovery: null, restingHr: i < 7 ? 62 : 52, hrvMs: null })),
  };
  it("zonder gegevens geen conclusies", () => {
    expect(analyse(empty)).toEqual([]);
  });
  it("signaleert stagnatie, eiwit, gewicht en rusthartslag, met alle vijf onderdelen", () => {
    const keys = analyse(full).map((i) => i.key);
    expect(keys).toEqual(expect.arrayContaining(["stall:bench-press", "protein_low", "weight_below", "recovery_low"]));
    for (const i of analyse(full)) {
      for (const f of ["observation", "cause", "confidenceReason", "nextStep"] as const) expect(i[f].length).toBeGreaterThan(10);
      expect(i.evidence.length).toBeGreaterThan(0);
    }
  });
  it("beoordeelt advies tegen de nulmeting", () => {
    const m = metric(full, "protein_avg");
    expect(m!.value).toBe(110);
    expect([judge(90, m), judge(110, m), judge(140, m), judge(null, m)]).toEqual(["improved", "unchanged", "worse", "unknown"]);
  });
});

describe("invoer", () => {
  it("leest Nederlandse getallen", () => expect([parseNum("62,5"), parseNum("62.5"), parseNum(""), parseNum("abc"), parseNum("0")]).toEqual([62.5, 62.5, null, null, 0]));
  it("leest duur", () => expect([parseDuration("45"), parseDuration("45:30"), parseDuration("1:05:30"), parseDuration("4:75"), parseDuration("x")]).toEqual([2700, 2730, 3930, null, null]));
  it("uuidv7 sorteert op tijd", () => {
    expect(uuidv7(1000) < uuidv7(2000)).toBe(true);
    expect(uuidv7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

it("neemt als verversdatum de bron die het langst geleden is opgehaald", () => {
  expect(lastFetched({ garmin: "2026-12-28T20:00:00Z", commit: "2026-12-27T08:00:00Z" })).toBe("2026-12-27T08:00:00Z"); expect(lastFetched({ garmin: "onzin", commit: null })).toBeNull();
});
