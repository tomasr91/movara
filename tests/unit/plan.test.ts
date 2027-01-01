import { AIMS, fewer } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import type { CoachData } from "@/lib/domain/insights";
import { gymPlan, runPlan } from "@/lib/domain/plan";
import type { ActivityRow, LiftSession } from "@/lib/domain/types";

const today = "2026-12-28";
const MUSCLE: Record<string, string[]> = { "chest-press-machine": ["chest"], "leg-extension": ["quads"], "leg-press": ["quads"], "commit-abdominal-crunch": ["abs"], "seated-leg-curl": ["hamstrings"], "commit-back-extension": ["lower_back"], "shoulder-press-machine": ["shoulders"], "commit-biceps-curl": ["biceps"] };
const lift = (slug: string, date: string, weightKg: number, reps: number[]) => ({ activityId: date, workoutId: date, exerciseId: slug, exerciseSlug: slug, exerciseName: `${slug} (machine)`, date, primary: MUSCLE[slug] ?? ["back"], secondary: [], repMin: null, repMax: null, incrementKg: 0, sets: reps.map((r) => ({ weightKg, reps: r, rir: null, isWarmup: false })) }) as unknown as LiftSession;
const act = (category: ActivityRow["category"], date: string, min: number, kmh = 0) => ({ id: category + date, category, date, startedAt: `${date}T10:00:00Z`, durationS: min * 60, distanceM: kmh ? (kmh / 3.6) * min * 60 : null, avgHr: null }) as ActivityRow;
const data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const test = (slug: string, date: string, kg: number) => ({ exerciseId: slug, exerciseSlug: slug, exerciseName: slug, date, kg });

const busy = { key: "load_total", confidence: "medium", observation: "Je was veel meer actief dan normaal." };
describe("overzicht voor de gym", () => {
  const d = "2026-12-26", lifts = [
    lift("lat", d, 81, [6]), lift("row", d, 60, [10]), lift("ab", d, 67, [10]), lift("chest", d, 47, [10]),
    ...["2026-12-10", "2026-12-17", "2026-12-24"].map((x) => lift("curl", x, 42, [12])), lift("leg press", d, 100, [12, 10, 6]),
  ], tests = [test("chest", "2026-09-25", 85), test("chest", "2026-12-19", 79)];
  const still = (slug: string) => [test(slug, "2026-08-23", 129), test(slug, "2026-09-25", 128), test(slug, "2026-10-09", 127), test(slug, "2026-12-19", 125)];
  it("vraagt bij stilstand om meer gewicht en nooit om meer dan tien herhalingen", () => {
    const [m] = gymPlan(data({ lifts: [lift("leg-extension", d, 73, [10])], tests: still("leg-extension") })).machines;
    expect(m).toMatchObject({ move: "heavier", label: "Zwaarder, 8 keer", now: "6 tot 8 herhalingen met 77 kg", next: { value: "8 × 77 kg", was: "was 10 × 73 kg" } });
    expect(gymPlan(data({ lifts: [lift("leg-extension", d, 73, [14])] })).machines[0].now).toBe("10 herhalingen met 73 kg");
  });
  it("houdt langere sets aan als je daarvoor koos", () => {
    const aims = { ...AIMS, maxReps: 15 }, [m] = gymPlan(data({ aims, lifts: [lift("leg-extension", d, 73, [15])], tests: still("leg-extension") })).machines;
    expect(m).toMatchObject({ move: "heavier", label: "Zwaarder, 12 keer", now: "10 tot 12 herhalingen met 77 kg", next: { value: "12 × 77 kg", was: "was 15 × 73 kg" } });
    expect(gymPlan(data({ aims, lifts: [lift("leg-extension", d, 73, [15])] })).machines[0].now).toBe("15 herhalingen met 73 kg"); expect([5, 8, 10, 15, 20].map((n) => fewer(n).text)).toEqual(["3 tot 5", "6 tot 8", "6 tot 8", "10 tot 12", "14 tot 16"]);
  });
  it("zet je benen niet zwaarder als je vandaag of gisteren liep", () => {
    const at = (day: string) => gymPlan(data({ lifts: [lift("leg-extension", d, 73, [10])], tests: still("leg-extension"), activities: [act("run", day, 30)] })).machines[0];
    expect(at("2026-12-27")).toMatchObject({ move: "same", set: "10 × 73 kg", why: "Je liep gisteren, dus je benen zijn nog moe. Zwaarder komt de volgende keer." }); expect(at("2026-12-26").move).toBe("heavier");
  });
  it("laat de onderrug eerst lichter gaan en daarna in kleine stappen omhoog", () => {
    const slug = "commit-back-extension", at = (...w: number[]) => gymPlan(data({ lifts: w.map((kg, i) => lift(slug, `2026-12-${String(26 - (w.length - 1 - i) * 4).padStart(2, "0")}`, kg, [10])), tests: still(slug) })).machines[0];
    expect(at(104, 104, 104)).toMatchObject({ move: "lighter", label: "Lichter", now: "10 herhalingen met 94 kg" });
    expect(at(104, 94)).toMatchObject({ move: "heavier", label: "Zwaarder", now: "10 herhalingen met 96 kg" }); expect(at(104, 94, 96, 103).now).toContain("104 kg"); expect(at(94, 99, 104).move).toBe("same");
  });
  it("geeft per apparaat één advies", () => {
    const p = gymPlan(data({ lifts, tests }));
    expect(p.machines.map((m) => [m.name, m.move])).toEqual([["Ab", "same"], ["Chest", "more_sets"], ["Curl", "heavier"], ["Lat", "lighter"], ["Leg press", "same"], ["Row", "same"]]);
    const now = (name: string) => p.machines.find((m) => m.name === name)!.now;
    expect(now("Lat")).toContain("in plaats van 81 kg"); expect(now("Chest")).toBe("10 herhalingen met 47 kg"); expect(now("Ab")).toBe("10 herhalingen met 67 kg");
    expect(p.machines.find((m) => m.name === "Leg press")!.why).toContain("van 12 naar 6 herhalingen");
  });
  const ROUND = ["chest-press-machine", "leg-extension", "commit-seated-row", "leg-press", "commit-abdominal-crunch", "lat-pulldown", "seated-leg-curl", "commit-back-extension"], ago = (n: number) => new Date(Date.UTC(2026, 11, 28 - n)).toISOString().slice(0, 10), round = (n: number, sets = 1) => ROUND.map((s) => lift(s, ago(n), 60, Array(sets).fill(10)));
  it("zegt per apparaat hoe vaak, met de nadruk op armen en schouders", () => {
    const times = (o: Partial<CoachData>) => gymPlan(data(o)).machines.map((m) => m.times).join(""), one = [...round(4), ...round(9)], split = "21211211";
    expect(times({ lifts: one })).toBe(split); expect(times({ lifts: [...round(0), ...one] })).toBe(split); expect(gymPlan(data({ lifts: [...round(0), ...one] }))).toMatchObject({ phase: "after", roundDone: true });
    // Ook na weken met overal twee sets komt er in het rondje geen derde bij.
    expect(times({ lifts: [3, 7, 12, 18].flatMap((n) => round(n, 2)) })).toBe(split);
    for (const o of [{ lifts: [...round(1), ...one] }, { lifts: round(25) }]) expect(times(o)).toBe("11111111");
    // Een zwakkere krachtmeting vraagt alleen om een extra set waar twee de bedoeling is.
    const weak = gymPlan(data({ lifts: one, tests: ["leg-press", "chest-press-machine"].flatMap((s) => [test(s, "2026-09-25", 85), test(s, "2026-12-19", 79)]) })).machines;
    expect(weak[0]).toMatchObject({ move: "more_sets", times: 2, now: "10 herhalingen met 60 kg" }); expect(weak[3]).toMatchObject({ times: 1 }); expect(weak[3].move).not.toBe("more_sets");
  });
  it("zet schouders, biceps en triceps na het rondje, met je eigen oefening als je die al deed", () => {
    const mine = (id: string) => ({ exerciseId: id, name: id, perHand: false, home: false, weightKg: 20, reps: 10, today: [] }), slug = "shoulder-press-machine", press = (n: number, sets: number) => lift(slug, ago(n), 20, Array(sets).fill(10));
    const none = gymPlan(data({})); expect(none.extras.map((e) => [e.slug, e.times])).toEqual([[slug, 2]]); expect(none.home.map((e) => [e.slug, e.times])).toEqual([["dumbbell-curl", 2], ["dumbbell-triceps-extension", 2]]);
    // Een eigen oefening aan de kabel hoort in de gym, dus die neemt de plek thuis niet over. Een andere met dumbbells wel.
    const curl = (home: boolean) => gymPlan(data({ lifts: [{ ...lift("hammer-curl", ago(4), 10, [10]), primary: ["biceps"] }] as CoachData["lifts"] }), [], [{ ...mine("hammer-curl"), home }]);
    expect(curl(true).home[0].slug).toBe("hammer-curl"); expect(curl(false).home[0].slug).toBe("dumbbell-curl"); expect(curl(false).own.map((e) => e.slug)).toEqual(["hammer-curl"]);
    const p = gymPlan(data({ lifts: [...round(4), press(4, 1)] }), [], [mine(slug)]);
    expect(p.extras[0]).toMatchObject({ slug, times: 2, mine: { weightKg: 20 }, advice: { move: "same" } }); expect(p.extras).toHaveLength(1); expect(p.machines).toHaveLength(8);
    // Drie keer kan alleen hier, en pas als twee een paar weken goed gaat.
    expect(gymPlan(data({ lifts: [3, 7, 12, 18].map((n) => press(n, 2)) }), [], [mine(slug)]).extras[0].times).toBe(3);
    // Doet EGYM je biceps al, dan staat er geen tweede bicepsoefening, en is het apparaat 2x.
    const egym = gymPlan(data({ lifts: [lift("commit-biceps-curl", ago(4), 20, [10])] })); expect(egym.home).toHaveLength(1); expect(egym.machines[0].times).toBe(2);
  });
  it("zet na het rondje je armen en schouders voorop, met een vinkje als het genoeg is", () => {
    const slug = "shoulder-press-machine", sets = (id: string, n: number, name = id) => ({ exerciseId: id, name, perHand: false, home: false, weightKg: 20, reps: 10, today: Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, date: today, exerciseId: id, name, equipment: "Machine", weightKg: 20, reps: 10 })) }), press = (n: number, c: number) => lift(slug, ago(n), 20, Array(c).fill(10));
    expect(gymPlan(data({ lifts: round(4) }))).toMatchObject({ phase: "round", roundDone: false });
    // Je eigen set doe je ook tussendoor, dus het rondje blijft staan.
    const one = gymPlan(data({ lifts: [...round(4), press(0, 1)] }), [], [sets(slug, 1)]); expect(one).toMatchObject({ phase: "round", roundDone: false }); expect(one.machines).toEqual(gymPlan(data({ lifts: round(4) })).machines); expect(one.extras.map((e) => e.done)).toEqual([false]);
    const two = gymPlan(data({ lifts: [...round(0), press(0, 2)] }), [], [sets(slug, 2)]); expect(two.extras.map((e) => e.done)).toEqual([true]); expect(two.home.map((e) => e.done)).toEqual([false, false]); expect(two.extras[0].advice).toBeNull();
    // Trainde je gisteren ook, dan blijft het vandaag bij één set, en gaat alleen het rondje over de volgende keer.
    const again = gymPlan(data({ lifts: [...round(0), ...round(1)] })); expect([...again.extras, ...again.home].map((e) => e.times)).toEqual([1, 1, 1]); expect(again.machines[0].times).toBe(2);
    // Wat geen advies is staat apart, en zet het overzicht niet om.
    const own = gymPlan(data({ lifts: [...round(4), lift("hip-thrust", ago(0), 20, [10])] }), [], [sets("hip-thrust", 1)]); expect(own.phase).toBe("round"); expect(own.extras).toHaveLength(1); expect(own.own.map((e) => e.name)).toEqual(["hip-thrust"]);
  });
  it("laat het advies staan zolang je mogelijk nog bezig bent", () => {
    const at = Date.parse(`${today}T11:00:00Z`), busy = { ...act("strength", today, 40), source: "commit", startedAt: `${today}T10:15:00Z` }, start = gymPlan(data({ lifts: round(4) })), d = data({ activities: [busy], lifts: [...round(4), ...ROUND.map((s) => lift(s, today, 70, [12]))] });
    const during = gymPlan(d, [], [], at); expect(during).toMatchObject({ phase: "round", roundDone: false, how: start.how }); expect(during.machines).toEqual(start.machines);
    expect(gymPlan(d, [], [], at + 60 * 60_000)).toMatchObject({ phase: "after", roundDone: true });
  });
  it("houdt de volgorde van het rondje aan, ook voor wat je een tijd oversloeg", () => {
    const round = ["chest-press-machine", "leg-extension", "commit-seated-row", "leg-press", "commit-abdominal-crunch", "lat-pulldown", "seated-leg-curl", "commit-back-extension"];
    const p = gymPlan(data({ lifts: ["adductor", ...round.slice(1).reverse()].map((s) => lift(s, d, 60, [10])).concat(lift(round[0], "2026-11-20", 40, [10]), lift("biceps", "2026-11-20", 20, [10])) }));
    expect(p.machines.map((m) => m.id)).toEqual([...round, "adductor"]); expect(p.machines[0].why).toContain("al 5 weken niet");
  });
  it("raadt niets zwaarders of extra's aan als je belasting hard stijgt", () => {
    const p = gymPlan(data({ lifts, tests }), [busy]);
    expect(p.first?.key).toBe("calm"); expect(new Set(p.machines.map((m) => m.move))).toEqual(new Set(["lighter", "same"])); expect(p.cardio.map((t) => t.key)).toEqual(["ride_easy"]);
  });
  it("ziet dat je vandaag in de gym fietste, vanaf een kwartier", () => { const ride = (seconds: number) => ({ ...act("ride", today, 0), source: "commit", durationS: seconds }); expect(gymPlan(data({ activities: [ride(1200)] })).rode).toBe(1200); expect(gymPlan(data({ activities: [ride(600)] })).rode).toBe(0); });
  it("heeft zonder gegevens geen apparaten, wel iets voor cardio", () => { const p = gymPlan(data({})); expect(p.machines).toEqual([]); expect(p.cardio.map((t) => t.key)).toEqual(["ride_blocks"]); });
});

describe("overzicht voor het hardlopen", () => {
  const ride = (date: string, min = 20) => ({ ...act("ride", date, min), source: "commit" });
  it("laat de loop afhangen van de blokken in de gym", () => {
    const runs = ["2026-12-24", "2026-12-19", "2026-12-15"].map((x) => act("run", x, 30, 10)), key = (...extra: ActivityRow[]) => runPlan(data({ activities: [...runs, ...extra] })).today.key;
    const p = runPlan(data({ activities: runs })); expect(p).toMatchObject({ today: { key: "run_blocks" }, length: "30 min" }); expect(p.shape.at(-1)!.to).toBe(1800); expect(p.shape.filter((s) => s.kind === "hard")).toHaveLength(6); expect(p.later.map((t) => t.key)).not.toContain("run_harder");
    expect(key(ride("2026-12-22"))).toBe("run_easier"); expect(key(ride("2026-12-21"))).toBe("run_blocks"); expect(key(ride("2026-12-27", 8))).toBe("run_blocks"); expect(key(act("ride", "2026-12-27", 60))).toBe("run_blocks");
    // Een loop die al zwaar was telt ook.
    expect(key({ ...act("run", "2026-12-27", 30), hrZones: { seconds: [0, 600, 800, 400, 0] } })).toBe("run_easier");
  });
  it("houdt de loop rustig en bewaart de rest", () => {
    const p = runPlan(data({ activities: [ride("2026-12-27"), ...["2026-12-26", "2026-12-23", "2026-12-19", "2026-12-15"].map((x) => act("run", x, 30, 10))] }));
    expect(p.today).toMatchObject({ key: "run_easier", title: "Loop 30 minuten rustig" }); expect(p.later.map((t) => t.key)).toContain("run_harder"); expect(p.later.map((t) => t.key)).not.toContain("run_easier"); expect(p.last).toEqual({ date: "2026-12-26", text: "5 km, 6:00 per kilometer" });
  });
  it("maakt de loop niet langer als je ineens veel meer liep, en zegt vanaf wanneer", () => {
    const p = runPlan(data({ activities: ["2026-12-27", "2026-12-24", "2026-12-21"].map((x) => act("run", x, 55, 8)) })); expect(p).toMatchObject({ from: "2026-12-30", length: "30 min" });
    const q = runPlan(data({ activities: [ride("2026-12-26"), ...["2026-12-27", "2026-12-24", "2026-12-21"].map((x) => act("run", x, 55, 8))] })); expect(q.length).toBe("40 min"); expect(q.later.map((t) => t.key)).not.toContain("run_longer");
    expect(runPlan(data({ activities: [act("run", "2026-12-25", 30, 8)] })).from).toBeNull();
  });
  it("begint rustig zonder eerdere loop, en houdt het licht als je herstel daarom vraagt", () => {
    expect(runPlan(data({}))).toMatchObject({ today: { key: "run_start" }, length: "15 min", lastHr: null }); expect(runPlan({ ...data({}), easyHr: 145 }).limit).toBe(144); expect(runPlan(data({})).shape).toHaveLength(15);
    const p = runPlan(data({ activities: ["2026-12-26", "2026-12-23", "2026-12-19"].map((x) => act("run", x, 30, 10)) }), [busy]);
    expect(p.today.key).toBe("run_easier"); expect(p.later).toEqual([]);
  });
});
