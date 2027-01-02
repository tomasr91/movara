import { expect, it } from "vitest";
import { AIMS } from "@/lib/domain/aims";
import { appAdvice, checkCoach } from "@/lib/domain/coach-check";
import type { CoachData } from "@/lib/domain/insights";
import type { ActivityRow, LiftSession } from "@/lib/domain/types";

const today = "2026-12-28";
const press = (date: string) => ({ activityId: date, workoutId: date, exerciseId: "p", exerciseSlug: "chest-press-machine", exerciseName: "Chest press (machine)", date, primary: ["chest"], secondary: [], bodyweight: false, repMin: null, repMax: null, incrementKg: 2.5, sets: [{ weightKg: 47.5, reps: 10, rir: null, isWarmup: false }] }) as unknown as LiftSession;
const run = (date: string) => ({ id: date, category: "run", date, startedAt: `${date}T10:00:00Z`, durationS: 2400, distanceM: 5000, avgHr: null }) as ActivityRow;
const d: CoachData = { today, goal: "muscle", aims: AIMS, activities: ["2026-12-22", "2026-12-25", "2026-12-28"].map(run), lifts: ["2026-12-10", "2026-12-17", "2026-12-26"].map(press), tests: [], protein: [], proteinGoal: 0, weights: [], recovery: [] };
const item = (step: string, now = "Kort.") => ({ key: "a", title: "Kop", observation: "Feit.", step, now }), file = (step: string, title = "Zet de chest press op 50 kg", o: object = {}) => ({ on: today, items: [item(step)], next: { gym: { after: "2026-12-26", tips: [{ key: "t", title, text: "Uitleg." }] } }, ...o });

it("keurt alleen teksten goed die het schema en de rust volgen", () => {
  expect(appAdvice(d)).toMatchObject({ volgende: { key: "gym" }, apparaten: [{ naam: "Chest press", set: "10 × 50 kg" }], loop: { pas_vanaf: "2026-12-31" } });
  expect(checkCoach(file("Neem twee dagen rust van het lopen, dus loop vanaf donderdag 31 december weer."), d)).toEqual([]);
  expect(checkCoach(file("Ga vaker hardlopen.", "Houd de chest press op 47,5 kg"), d)).toEqual([expect.stringContaining("items/a"), expect.stringContaining("next/gym/t")]);
  expect(checkCoach(file("Houd dit vast.", undefined, { next: { gym: { after: "2026-12-20", tips: [{ key: "t", title: "Begin fris", text: "Uitleg." }] } } }), d)).toEqual([expect.stringContaining("2026-12-26")]);
  expect(checkCoach(file("Houd dit vast.", undefined, { reports: { [today]: [{ key: "r", title: "Snel gestart", text: "Probeer 8:00." }] } }), d)).toEqual([expect.stringContaining("reports/")]);
  expect(checkCoach(file("Houd dit vast.", undefined, { long: { on: today, items: [{ ...item("Ga vaker hardlopen."), key: "l" }, item("Houd dit vast.")] } }), d)).toEqual([expect.stringContaining("long/l"), expect.stringContaining("long/a")]);
  expect(checkCoach({ on: today, items: [item("Houd dit vast.", "Ga vaker hardlopen")] }, d)).toEqual([expect.stringContaining("(now)")]); expect(checkCoach({ on: today, items: [item("Houd dit vast.", "")] }, d)).toEqual([expect.stringContaining("geen enkel punt")]);
  expect(checkCoach({}, d)).toHaveLength(1);
});
