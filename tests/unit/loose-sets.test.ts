import { AIMS } from "@/lib/domain/aims";
import { expect, it } from "vitest";
import { heatmap, moments } from "@/lib/domain/activity-stats";
import { looseExercises, type LooseSet } from "@/lib/domain/loose-sets";
import type { CoachData } from "@/lib/domain/insights";
import { trainingReport } from "@/lib/domain/report";
import { lastDay } from "@/lib/domain/sport-tip";
import type { ActivityRow, LiftSession } from "@/lib/domain/types";
import { weekCounts } from "@/lib/domain/week-goal";

const today = "2026-12-28", set = (id: string, date: string, exerciseId: string, equipment: string, weightKg: number, reps = 10): LooseSet => ({ id, date, exerciseId, name: `${exerciseId} (machine)`, equipment, weightKg, reps });
it("zet per oefening de laatste set klaar, met de sets van vandaag", () => {
  const list = looseExercises([set("1", "2026-12-20", "Curl", "Dumbbells", 8), set("2", today, "Shoulder press", "Machine", 20), set("3", today, "Shoulder press", "Machine", 22, 8)], today);
  expect(list).toMatchObject([{ name: "Shoulder press", perHand: false, weightKg: 22, reps: 8, today: [{ id: "2" }, { id: "3" }] }, { name: "Curl", perHand: true, today: [] }]);
});
it("telt losse sets nergens als sportmoment, met of zonder training op die dag", () => {
  const act = (id: string, time: string, loose: boolean, date = today) => ({ id, category: "strength", date, startedAt: `${date}T${time}Z`, durationS: 1800, source: "commit", typeId: "kracht", loose, countsAsSport: !loose }) as ActivityRow & { countsAsSport: boolean };
  const rows = [act("a", "09:00:00", false), act("b", "15:00:00", true), act("c", "15:00:00", true, "2026-12-27")];
  expect(moments(rows).map((r) => r.id)).toEqual(["a"]); expect(weekCounts(rows, "2026-12-22", today)).toEqual({ strength: 1, cardio: 0 });
  expect(heatmap(rows, today, today).weeks.flat().filter((d) => d.count).map((d) => d.date)).toEqual([today]);
});
it("geeft geen verslag van een dag met alleen losse sets, en telt ze mee op een dag met training", () => {
  const lift = (exerciseId: string, date: string, loose: boolean) => ({ workoutId: `${date}${loose}`, date, exerciseId, exerciseSlug: exerciseId, exerciseName: exerciseId, bodyweight: false, compound: false, incrementKg: 2.5, primary: ["shoulders"], secondary: [], sets: [{ weightKg: 20, reps: 10, rir: null, isWarmup: false }], loose }) as unknown as LiftSession;
  const d = { today, goal: "muscle", aims: AIMS, easyHr: null, activities: [], lifts: [lift("press", "2026-12-26", false), lift("curl", "2026-12-26", true), lift("curl", "2026-12-27", true)], tests: [], protein: [], proteinGoal: 0, weights: [], recovery: [] } as CoachData;
  expect(trainingReport(d, "2026-12-27")).toBeNull(); expect(trainingReport(d, "2026-12-26")?.results[0].value).toBe("2 oefeningen, 2 sets"); expect(lastDay(d)).toBe("2026-12-26");
});
