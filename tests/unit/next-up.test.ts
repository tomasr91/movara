import { AIMS } from "@/lib/domain/aims";
import { expect, it } from "vitest";
import { addDays } from "@/lib/domain/dates";
import type { CoachData } from "@/lib/domain/insights";
import { holdOff, nextUp } from "@/lib/domain/next-up";
import type { ActivityRow } from "@/lib/domain/types";

const today = "2026-12-28";
const input = (gym: number[], run: number[], runMin = 40, aims = AIMS, loose: number[] = []): CoachData => {
  const act = (n: number, category: ActivityRow["category"], min: number) => { const date = addDays(today, -n); return { id: `${category}${n}`, date, startedAt: `${date}T10:00:00Z`, category, durationS: min * 60, distanceM: null, source: "garmin" } as ActivityRow; };
  return { today, goal: "muscle", aims, activities: [...gym.map((n) => act(n, "strength", 45)), ...run.map((n) => act(n, "run", runMin)), ...loose.map((n) => ({ ...act(n, "strength", 0), loose: true }))], lifts: [], tests: [], protein: [], proteinGoal: 0, weights: [], recovery: [] } as CoachData;
};
const next = (...x: Parameters<typeof input>) => nextUp(input(...x), { strength: 2, cardio: 2 });

it("raadt altijd één van de twee aan, met een feit als reden", () => {
  // Net in de gym geweest: eerst lopen, ook al ontbreekt er nog een keer gym. Een dag later mag de gym weer.
  expect(next([0], [2])).toMatchObject({ key: "run", reason: "Je was vandaag in de gym, dus je spieren herstellen nog" }); expect(next([1], [3])).toMatchObject({ key: "run", reason: "Je was gisteren in de gym, dus je spieren herstellen nog" });
  expect(next([2], [4])).toMatchObject({ key: "gym", reason: "Je spieren hebben 2 dagen rust gehad" });
  expect(next([2, 5], [9])).toMatchObject({ key: "run", reason: "Je laatste loop was 9 dagen geleden" }); expect(next([3], [0]).key).toBe("gym"); expect(next([0], [0])).toMatchObject({ key: "gym", reason: "Je liep vandaag al" });
  // Alles gedaan of alles nog open: wat het langst geleden is.
  expect(next([2, 4], [3]).key).toBe("run"); expect(next([3, 5], [2]).key).toBe("gym"); expect(next([10], [20]).key).toBe("run"); expect(next([20], [10]).key).toBe("gym");
  expect(next([], []).key).toBe("gym"); expect(next([2, 4], [])).toMatchObject({ key: "run", reason: "Je hebt nog geen loop in Movara staan" });
  // Vijf minuten inlopen op de band is geen loop.
  expect(next([2, 4], [2], 5).key).toBe("run");
});
it("zegt bij welk doel het helpt", () => {
  expect(next([2], [4]).helps).toBe("Kracht brengt je dichter bij je doel, spieropbouw"); expect(next([0], [2]).helps).toBe("Hardlopen brengt je dichter bij een betere conditie");
  const aims = { ...AIMS, body: { weight: null, muscle: 62.5, fat: 14 } };
  expect(next([2], [4], 40, aims).helps).toBe("Kracht brengt je dichter bij 62,5 kg spier"); expect(next([0], [2], 40, aims).helps).toBe("Hardlopen brengt je dichter bij 14% vet");
});
it("zegt het als je beter kunt wachten, en wanneer het wel kan", () => {
  const hold = (key: "gym" | "run", ...x: Parameters<typeof input>) => holdOff(input(...x), key);
  expect(hold("gym", [2], [3])).toBeNull(); expect(hold("run", [2], [3])).toBeNull(); expect(hold("run", [1], [3])).toBeNull(); expect(hold("gym", [2], [1])).toBeNull();
  expect(hold("gym", [0], [])).toContain("overmorgen is beter"); expect(hold("gym", [1], [])).toContain("Je was gisteren in de gym"); expect(hold("gym", [3], [0])).toContain("Je benen zijn nog moe, dus morgen");
  expect(hold("run", [], [0])).toContain("Je liep vandaag al"); expect(hold("run", [], [1])).toContain("dus morgen is beter"); expect(hold("run", [0], [3])).toContain("frissere benen");
  // Vier dagen achter elkaar. Sets die je er thuis bij doet zijn geen training.
  expect(hold("gym", [2, 4], [1, 3])).toBe("Je sportte 4 dagen achter elkaar. Een rustdag levert je nu meer op, dus morgen is beter"); expect(hold("gym", [2], [3], 40, AIMS, [0, 1])).toBeNull();
  // Drie loops in een week na een lange pauze: twee dagen rust, en intussen de gym.
  expect(hold("run", [], [1, 4, 7])).toContain("vanaf woensdag 30 december is beter"); expect(hold("run", [], [2, 5, 8])).toContain("twee dagen rust"); expect(hold("run", [], [3, 6, 9])).toBeNull(); expect(next([3], [2, 5, 8]).key).toBe("gym");
  // Wie al liep, hoeft na drie loops niet langer te wachten.
  expect(hold("run", [], [2, 5, 8, 12, 19, 26])).toBeNull();
  const busy = { key: "load_total", confidence: "medium", observation: "Je was veel actiever dan je gewend bent." };
  expect(holdOff(input([2], [1]), "gym", [busy])).toBe("Je was veel actiever dan je gewend bent. Neem eerst een rustdag"); expect(holdOff(input([2], [3]), "gym", [busy])).toBeNull();
});
