import { AIMS } from "@/lib/domain/aims";
import { expect, it } from "vitest";
import { allGreen, enoughWord, muscleAttention, muscleSources, setsPerWeek, setWeeks } from "@/lib/domain/muscle-attention";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";

const today = "2026-12-26";
const act = (id: string, category: ActivityRow["category"], date: string, minutes: number, icon = category as string) => ({ id, category, date, icon, durationS: minutes * 60 }) as ActivityRow;
const lift = (activityId: string, date: string, n: number) => ({ activityId, workoutId: activityId, date, primary: ["chest"], secondary: ["triceps"], bodyweight: false, sets: Array.from({ length: n }, () => ({ weightKg: 50, reps: 10, rir: null, isWarmup: false })) }) as unknown as LiftSession;
const of = (a: { muscles: { id: string; value: number; level: number }[] }, id: string) => a.muscles.find((m) => m.id === id)!;

it("verdeelt cardio naar sport, per week, en rekent vandaag mee", () => {
  const { cardio } = muscleAttention([act("a", "run", today, 60), act("b", "swim", "2026-12-01", 20), act("c", "other", today, 45, "group"), act("d", "run", "2026-11-28", 90)], [], today, AIMS);
  expect(cardio).toMatchObject({ counted: 2, skipped: 1 });
  expect(of(cardio, "calves")).toMatchObject({ value: 900, level: 0.75 }); expect(of(cardio, "back").value).toBe(300); expect(of(cardio, "quads").value).toBe(975);
  expect(cardio.muscles[0].id).toBe("quads");
});
it("telt cardio en kracht samen tot genoeg", () => {
  const { both } = muscleAttention([act("a", "run", today, 180), act("k", "strength", today, 60)], [lift("k", today, 5)], today, AIMS, 7);
  expect(both.counted).toBe(2); expect(of(both, "quads").level).toBe(1); expect(of(both, "chest")).toMatchObject({ value: 1.25, level: 1 }); expect(of(both, "triceps").level).toBe(0.625); expect(of(both, "biceps").level).toBe(0);
});
it("is pas groen als alle spieren genoeg kregen", () => {
  const full = { counted: 1, skipped: 0, muscles: [{ id: "triceps" as const, value: 4, level: 1, enough: 4 }, { id: "chest" as const, value: 2, level: 1, enough: 2 }] };
  expect(allGreen(full)).toBe(true); expect(allGreen({ ...full, muscles: [full.muscles[0], { ...full.muscles[1], level: 0.9 }] })).toBe(false);
});
it("vraagt twee keer zoveel sets waar de nadruk ligt", () => {
  const legs = { ...lift("k", today, 2), primary: ["quads"], secondary: ["glutes"] } as LiftSession, { strength } = muscleAttention([act("k", "strength", today, 60)], [lift("k", today, 2), legs], today, AIMS, 7);
  expect(of(strength, "chest").level).toBe(0.5); expect(of(strength, "quads").level).toBe(1); expect(of(strength, "glutes").level).toBe(0.5);
});
it("kijkt op verzoek alleen naar de laatste 7 dagen", () => {
  const { cardio } = muscleAttention([act("a", "run", today, 60), act("b", "run", "2026-12-20", 30), act("c", "run", "2026-12-19", 90)], [], today, AIMS, 7);
  expect(cardio.counted).toBe(2); expect(of(cardio, "calves").value).toBe(5400);
});
it("telt sets, half voor helpende spieren, en meldt training zonder sets", () => {
  const { strength, cardio } = muscleAttention([act("k", "strength", today, 60), act("z", "strength", today, 30)], [lift("k", today, 4), lift("oud", "2026-10-01", 9)], today, AIMS);
  expect(strength).toMatchObject({ counted: 1, skipped: 1 }); expect(of(strength, "chest")).toMatchObject({ value: 1, level: 0.25 }); expect(of(strength, "triceps")).toMatchObject({ value: 0.5, level: 0.125 }); expect(of(strength, "quads").level).toBe(0);
  expect(cardio.counted).toBe(0); expect(cardio.muscles.every((m) => m.level === 0)).toBe(true);
});
it("kleurt zonder nadruk alles groen na een week volgens het doel: twee keer gym met twee rondjes en twee korte loops", () => {
  const ROUND: [MuscleId, MuscleId[]][] = [["chest", ["triceps", "shoulders"]], ["quads", []], ["back", ["biceps"]], ["quads", ["glutes", "hamstrings"]], ["back", ["biceps"]], ["hamstrings", []], ["lower_back", ["glutes"]]];
  const gym = (date: string, sets: number) => ROUND.map(([p, secondary]) => ({ ...lift(`g${date}`, date, sets), primary: [p], secondary })), runs = [act("r1", "run", today, 20), act("r2", "run", "2026-12-24", 20)], week = (lifts: LiftSession[], focus: MuscleId[] = [], strength = 2) => muscleAttention(runs, lifts, today, { focus, strength }, 7).both;
  const both = [...gym("2026-12-23", 2), ...gym("2026-12-26", 2)];
  expect(allGreen(week(both))).toBe(true); expect(allGreen(week(gym("2026-12-26", 2)))).toBe(false); expect(allGreen(week([...gym("2026-12-23", 1), ...gym("2026-12-26", 1)]))).toBe(false); // Eén keer gym per week als doel: dan is dat ene rondje van twee genoeg.
  expect(allGreen(week(gym("2026-12-26", 2), [], 1))).toBe(true); expect(allGreen(week(gym("2026-12-26", 1), [], 1))).toBe(false); expect(of(week(both, AIMS.focus), "abs").level).toBe(0.5);
});
it("geeft elke stand een woord", () => { expect([1, 0.99, 0].map(enoughWord)).toEqual(["Genoeg", "Te weinig", "Niets"]); });
it("legt een balk uit met precies de sets en minuten die erin zitten", () => {
  const press = { exerciseSlug: "chest-press-machine", exerciseName: "Chest press (machine)" }, acts = [act("a", "run", today, 60), act("b", "ride", "2026-12-20", 40)].map((a) => ({ ...a, typeId: a.category, typeName: a.category })), lifts = [{ ...lift("k", today, 2), ...press }, { ...lift("m", "2026-12-19", 1), ...press }, { ...lift("oud", "2026-10-01", 9), ...press }];
  const from = muscleSources(acts, lifts, today), all = muscleAttention(acts, lifts, today, AIMS);
  expect(from.strength.triceps).toEqual([{ kind: "strength", id: "chest-press-machine", name: "Chest press", factor: 0.5, total: 3, days: [{ date: today, amount: 2 }, { date: "2026-12-19", amount: 1 }] }]); expect(from.strength.quads).toEqual([]);
  for (const kind of ["cardio", "strength"] as const) for (const m of all[kind].muscles) expect(from[kind][m.id].reduce((n, s) => n + s.total * s.factor, 0) / 4).toBeCloseTo(m.value, 6);
});

it("telt sets per zeven dagen tot en met vandaag", () => {
  const weeks = setWeeks([lift("a", today, 3), lift("b", "2026-12-20", 2), lift("c", "2026-12-19", 4), lift("d", "2026-11-28", 9)], today, 4);
  expect(weeks.map((w) => w.sets)).toEqual([0, 0, 4, 5]); expect(weeks.at(-1)).toMatchObject({ from: "2026-12-20", to: today }); expect(setsPerWeek(weeks)).toBe(2);
});
