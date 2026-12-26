import { expect, it } from "vitest";
import { topTip } from "@/lib/domain/top-tip";
import type { ActivityRow, LiftSession, MuscleId } from "@/lib/domain/types";
import { weekTip } from "@/lib/domain/week-tip";

const today = "2026-12-26";
const act = (id: string, category: ActivityRow["category"], minutes: number, date = today, icon = category as string) => ({ id, category, date, icon, durationS: minutes * 60 }) as ActivityRow;
const lift = (activityId: string, primary: MuscleId[], n = 4) => ({ activityId, workoutId: activityId, date: today, primary, secondary: [], bodyweight: false, sets: Array.from({ length: n }, () => ({ weightKg: 50, reps: 10, rir: null, isWarmup: false })) }) as unknown as LiftSession;
const all: MuscleId[] = ["chest", "back", "shoulders", "biceps", "triceps", "lower_back", "abs"];

it("stelt voor wat er deze week ontbreekt", () => {
  const run = act("r", "run", 45), k = act("k", "strength", 60);
  expect(weekTip([run], [], today)).toMatchObject({ tone: "attention", title: "Train je bovenlichaam", why: "Weinig aandacht in de afgelopen 7 dagen: borst, schouders, triceps, bovenrug en biceps." });
  expect(weekTip([k], [lift("k", all)], today)?.title).toBe("Geef je benen aandacht");
  expect(weekTip([run, k], [lift("k", ["chest", "shoulders", "triceps", "abs"])], today)).toMatchObject({ title: "Doe er een trekoefening bij", why: "Weinig aandacht in de afgelopen 7 dagen: bovenrug en biceps." });
  expect(weekTip([run, k], [lift("k", ["back", "biceps", "abs"])], today)?.title).toBe("Doe er een duwoefening bij");
  expect(weekTip([run, k], [lift("k", all.slice(0, 6))], today)?.title).toBe("Doe er buikoefeningen bij");
  expect(weekTip([run, k], [lift("k", all.filter((m) => m !== "lower_back"))], today)?.title).toBe("Geef je onderrug aandacht");
  expect(weekTip([run, k], [lift("k", all.slice(0, 5))], today)?.title).toBe("Train je romp");
  expect(weekTip([run, k], [lift("k", all)], today)?.tone).toBe("positive");
  expect(weekTip([act("oud", "run", 60, "2026-12-01")], [], today)).toMatchObject({ title: "Train je hele lichaam", why: "De afgelopen 7 dagen kreeg geen enkele spiergroep veel aandacht." });
  expect(weekTip([run, act("g", "other", 60, today, "group")], [], today)?.why).toContain("Eén activiteit is niet aan spieren toe te wijzen.");
});
it("zwijgt zonder activiteiten of bij een krachttraining zonder sets", () => {
  expect(weekTip([], [], today)).toBeNull(); expect(weekTip([act("k", "strength", 60)], [], today)).toBeNull();
});
it("laat rust voorgaan en laat een ander aandachtspunt staan als alles getraind is", () => {
  const i = (key: string, tone: string, priority: number) => ({ key, tone, priority, title: key, observation: "", nextStep: "" }), gap = weekTip([act("r", "run", 45)], [], today)!, ok = { ...gap, tone: "positive", title: "ok" };
  expect(topTip([i("protein_low", "attention", 85), i("recovery_low", "attention", 68)], { weight: true }, gap).title).toBe("recovery_low");
  expect(topTip([{ ...i("recovery_low", "attention", 68), confidence: "low" }], { weight: true }, gap).title).toBe("Train je bovenlichaam");
  expect(topTip([i("protein_low", "attention", 85)], { weight: true }, gap).title).toBe("Train je bovenlichaam");
  expect(topTip([i("protein_low", "attention", 85)], { weight: true }, ok).title).toBe("protein_low");
  expect(topTip([i("run_up", "positive", 30)], { weight: true }, ok).title).toBe("ok");
});
