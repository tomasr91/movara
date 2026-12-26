import { expect, it } from "vitest";
import { muscleAttention } from "@/lib/domain/muscle-attention";
import type { ActivityRow, LiftSession } from "@/lib/domain/types";

const today = "2026-12-26";
const act = (id: string, category: ActivityRow["category"], date: string, minutes: number, icon = category as string) => ({ id, category, date, icon, durationS: minutes * 60 }) as ActivityRow;
const lift = (activityId: string, date: string, n: number) => ({ activityId, workoutId: activityId, date, primary: ["chest"], secondary: ["triceps"], bodyweight: false, sets: Array.from({ length: n }, () => ({ weightKg: 50, reps: 10, rir: null, isWarmup: false })) }) as unknown as LiftSession;
const of = (a: { muscles: { id: string; value: number; level: number }[] }, id: string) => a.muscles.find((m) => m.id === id)!;

it("verdeelt cardio naar sport en rekent vandaag mee", () => {
  const { cardio } = muscleAttention([act("a", "run", today, 60), act("b", "swim", "2026-12-01", 20), act("c", "other", today, 45, "group"), act("d", "run", "2026-11-28", 90)], [], today);
  expect(cardio).toMatchObject({ counted: 2, skipped: 1 });
  expect(of(cardio, "calves")).toMatchObject({ value: 3600 }); expect(of(cardio, "back").value).toBe(1200); expect(of(cardio, "quads").value).toBe(3900);
  expect(cardio.muscles[0]).toMatchObject({ id: "quads", level: 1 });
});
it("telt cardio en kracht samen op een vaste schaal", () => {
  const { both } = muscleAttention([act("a", "run", today, 180), act("k", "strength", today, 60)], [lift("k", today, 5)], today, 7);
  expect(both.counted).toBe(2); expect(of(both, "quads").level).toBe(1); expect(of(both, "chest")).toMatchObject({ value: 1.25, level: 0.5 }); expect(of(both, "biceps").level).toBe(0);
});
it("kijkt op verzoek alleen naar de laatste 7 dagen", () => {
  const { cardio } = muscleAttention([act("a", "run", today, 60), act("b", "run", "2026-12-20", 30), act("c", "run", "2026-12-19", 90)], [], today, 7);
  expect(cardio.counted).toBe(2); expect(of(cardio, "calves").value).toBe(5400);
});
it("telt sets, half voor helpende spieren, en meldt training zonder sets", () => {
  const { strength, cardio } = muscleAttention([act("k", "strength", today, 60), act("z", "strength", today, 30)], [lift("k", today, 4), lift("oud", "2026-10-01", 9)], today);
  expect(strength).toMatchObject({ counted: 1, skipped: 1 }); expect(of(strength, "chest")).toMatchObject({ value: 4, level: 1 }); expect(of(strength, "triceps")).toMatchObject({ value: 2, level: 0.5 }); expect(of(strength, "quads").level).toBe(0);
  expect(cardio.counted).toBe(0); expect(cardio.muscles.every((m) => m.level === 0)).toBe(true);
});
