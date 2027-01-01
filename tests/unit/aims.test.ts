import { describe, expect, it } from "vitest";
import { AIMS, enoughSets, enoughText, muscleNames, setsPerTraining, toAims } from "@/lib/domain/aims";
import { ownGoals } from "@/lib/domain/inbox";
import type { CoachData } from "@/lib/domain/insights";
import { gymPlan } from "@/lib/domain/plan";
import { tipsFor } from "@/lib/domain/sport-tip";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";

const today = "2026-12-27", data = (o: Partial<CoachData>): CoachData => ({ today, goal: "muscle", aims: AIMS, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 150, weights: [], recovery: [], ...o });
const lift = (m: MuscleId, date: string, reps = 10) => ({ workoutId: date, activityId: date, date, exerciseId: m, exerciseSlug: m, exerciseName: m, primary: [m], secondary: [], compound: false, incrementKg: 5, bodyweight: false, repMin: null, repMax: null, targetRir: null, sets: [{ weightKg: 40, reps, rir: null, isWarmup: false }] }) as unknown as LiftSession;

describe("doelen", () => {
  it("nadruk op armen en schouders neemt borst en bovenrug mee", () => {
    expect((["shoulders", "chest", "back", "quads"] as const).map((m) => enoughSets(m, AIMS))).toEqual([4, 4, 4, 2]);
    expect(enoughText(AIMS)).toBe("4 sets voor je armen, schouders, borst en bovenrug en 2 voor de rest"); expect(muscleNames(AIMS.focus)).toBe("armen en schouders");
  });
  it("zonder nadruk tellen de grote spieren even zwaar, en is meewerken genoeg voor armen en schouders", () => { expect((["calves", "chest", "shoulders", "biceps", "triceps"] as const).map((m) => enoughSets(m, { focus: [], strength: 2 }))).toEqual([4, 4, 2, 2, 2]); expect(setsPerTraining(["quads"], [])).toBe(2); expect(enoughText({ focus: [], strength: 2 })).toBe("4 sets voor elke grote spier en 2 voor je armen en schouders"); expect(enoughText({ focus: [], strength: 1 })).toBe("2 sets voor elke grote spier en 1 voor je armen en schouders"); });
  it("een andere nadruk verandert het plan voor de gym", () => {
    const lifts = ["2026-12-20", "2026-12-24"].flatMap((d) => [lift("quads", d), lift("chest", d)]), plan = (focus: MuscleId[]) => gymPlan(data({ lifts, aims: { ...AIMS, focus } })), times = (focus: MuscleId[]) => Object.fromEntries(plan(focus).machines.map((m) => [m.id, m.times]));
    expect(times(AIMS.focus)).toEqual({ quads: 1, chest: 2 }); expect(times(["quads"])).toEqual({ quads: 2, chest: 1 });
    expect(plan(["quads"]).how).toContain("nadruk op je quadriceps"); expect(plan(["quads"]).extras).toEqual([]); expect([...plan([]).extras, ...plan([]).home]).toEqual([]); expect(plan([]).how).toBe("Doe het hele rondje twee keer."); expect(new Set(Object.values(times([])))).toEqual(new Set([2])); expect(plan(AIMS.focus).extras.map((e) => e.name)).toEqual(["Shoulder press"]);
  });
  it("tips vragen nooit om meer herhalingen dan je doel", () => {
    const rows = ["2026-12-03", "2026-12-10", "2026-12-17", "2026-12-24"].map((d) => lift("quads", d, 8)), heavier = (maxReps: number) => tipsFor(data({ lifts: rows, aims: { ...AIMS, maxReps } }), "strength").some((t) => t.key === "heavier");
    expect(heavier(8)).toBe(true); expect(heavier(10)).toBe(false);
  });
  it("zonder cardio als weekdoel geen tip om te gaan lopen", () => {
    const ride = { id: "a", typeId: "ride", typeName: "ride", icon: "ride", category: "ride", date: "2026-12-20", startedAt: "2026-12-20T10:00:00Z", durationS: 1800, distanceM: 5000 } as unknown as ActivityRow, keys = (cardio: number) => tipsFor(data({ activities: [ride], aims: { ...AIMS, cardio } }), "run").map((t) => t.key);
    expect(keys(2)).toContain("run_start"); expect(keys(0)).not.toContain("run_start");
  });
  it("de pushmelding leest dezelfde doelen, ook uit een ouder bestand", () => {
    expect(ownGoals(undefined)).toEqual({ goal: "muscle", easyHr: null, aims: AIMS });
    expect(ownGoals({ "user_settings/x": { row: { easy_hr: 150, week_cardio: 2, focus_muscles: ["quads"], max_reps: 8 } }, "user_profiles/x": { row: { primary_goal: "endurance" } }, "user_goals/a": { row: { kind: "vo2max", target: 50, archived_at: null } } }))
      .toEqual({ goal: "endurance", easyHr: 150, aims: { ...AIMS, cardio: 2, focus: ["quads"], maxReps: 8 } });
    expect(toAims({ focusMuscles: [], weekStrength: 2, weekCardio: 1, weekMinutes: 60, maxReps: 10 }).focus).toEqual([]);
  });
});
