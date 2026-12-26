import { describe, expect, it } from "vitest";
import { machine, parseCommit } from "@/lib/domain/commit-parse";

const set = (reps: number, weight: number, unit = "kg") => ({ reps: { value: reps, unit: "unit" }, weight: { value: weight, unit } });
const lift = (name: string, at: string, sets: unknown[], source = "fitness_machine") => ({ code: name, name, completedAt: at, source: { code: source }, attributes: { calories: { value: 20 }, sets_of_reps_and_weight_or_duration_and_weight: sets } });
const base = { code: "w1", completedAt: "2026-06-01T17:40:00Z", timezone: "Europe/Amsterdam" };

describe("trainingen uit COMMIT", () => {
  it("leest oefeningen, sets en gewichten", () => {
    const { session, cardio } = parseCommit({ ...base, exercises: [lift("EGYM Leg Press", "2026-06-01T17:10:00Z", [set(10, 80), set(8, 90)]), lift("EGYM Chest Press", "2026-06-01T17:05:00Z", [set(12, 40)]), lift("EGYM Leg Press", "2026-06-01T17:30:00Z", [set(6, 95)])] });
    expect(cardio).toEqual([]);
    expect(session!.exercises).toEqual([{ machine: { slug: "chest-press-machine" }, sets: [{ reps: 12, weightKg: 40 }] }, { machine: { slug: "leg-press" }, sets: [{ reps: 10, weightKg: 80 }, { reps: 8, weightKg: 90 }, { reps: 6, weightKg: 95 }] }]);
    expect(session).toMatchObject({ externalId: "w1", title: "COMMIT-training", calories: 60, durationS: 1575, startedAt: new Date("2026-06-01T17:03:45Z") });
  });
  it("rekent ponden om en leest een tijd zonder zone in de zone van de training", () => {
    const { session } = parseCommit({ ...base, completedAt: "2026-06-01T19:40:00", exercises: [lift("Leg Curl", "2026-06-01T19:40:00", [set(10, 100, "lb")])] });
    expect(session!.exercises[0].sets).toEqual([{ reps: 10, weightKg: 45.25 }]); expect(session!.startedAt.getTime() + session!.durationS * 1000).toBe(Date.parse("2026-06-01T17:40:00Z"));
  });
  it("slaat over wat uit een andere app komt en wat onvolledig is", () => {
    expect(parseCommit({ ...base, exercises: [lift("Running", base.completedAt, [set(1, 1)], "connected_app")] })).toEqual({ session: null, cardio: [] });
    for (const w of [{}, { code: "x" }, { ...base, exercises: null }, { ...base, exercises: [null, { name: 3 }] }, { ...base, completedAt: "1970-01-01" }]) expect(parseCommit(w)).toEqual({ session: null, cardio: [] });
  });
  it("maakt van een cardioapparaat een losse activiteit", () => {
    const { session, cardio } = parseCommit({ ...base, exercises: [{ code: "c", name: "Bike Ergometer", completedAt: "2026-06-01T17:40:00Z", source: { code: "fitness_machine" }, attributes: { duration: { value: 10, unit: "min" }, distance: { value: 4.2, unit: "km" }, average_heart_rate: { value: 131 } } }] });
    expect(session).toBeNull(); expect(cardio).toMatchObject([{ externalId: "w1:c", typeSlug: "fietsen", durationS: 600, distanceM: 4200, avgHr: 131, startedAt: new Date("2026-06-01T17:30:00Z") }]);
  });
  it("koppelt apparaten aan de bibliotheek, maar losse gewichten en onbekende niet", () => {
    expect(machine("EGYM Seated Leg Curl")).toEqual({ slug: "seated-leg-curl" }); expect(machine("Adductor")).toMatchObject({ slug: "commit-hip-adduction" }); expect(machine("Abductor")).toEqual({ slug: "hip-abduction" });
    expect(machine("Dumbbell Shoulder Press")).toMatchObject({ slug: "commit-dumbbell-shoulder-press", name: "Dumbbell Shoulder Press", primary: [] }); expect(machine("Iets Nieuws")).toMatchObject({ slug: "commit-iets-nieuws", name: "Iets Nieuws" });
  });
});
