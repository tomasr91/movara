import { AIMS } from "@/lib/domain/aims";
import { describe, expect, it } from "vitest";
import { addDays, isoWeekday } from "@/lib/domain/dates";
import { specialFact } from "@/lib/domain/fact";
import type { CoachData } from "@/lib/domain/insights";
import type { StrengthTest } from "@/lib/domain/strength-tests";
import type { ActivityRow } from "@/lib/domain/types";

const today = "2026-12-28"; // Een maandag.
const act = (date: string, o: Partial<ActivityRow> = {}) => ({ id: date, date, startedAt: `${date}T10:00:00Z`, category: "strength", durationS: 1800, distanceM: null, source: "commit", ...o }) as ActivityRow;
const data = (activities: ActivityRow[], tests: StrengthTest[] = []) => ({ today, goal: "muscle", aims: AIMS, activities, lifts: [], tests, protein: [], proteinGoal: 0, weights: [], recovery: [] }) as unknown as CoachData;
/** Elke dinsdag en zaterdag, `weeks` weken lang. */
const regular = (weeks: number) => Array.from({ length: weeks * 7 }, (_, i) => addDays(today, -i - 1)).filter((d) => [2, 6].includes(isoWeekday(d))).map((d) => act(d));
const fact = (rows: ActivityRow[], tests?: StrengthTest[]) => specialFact(data(rows, tests), today)?.text ?? null;

describe("bijzonder feitje", () => {
  it("zegt niets bij een gewone training", () => {
    expect(fact([...regular(20), act("2026-12-21"), act(today)])).toBeNull(); expect(fact([act(today)])).toBeNull(); expect(fact([])).toBeNull();
    // Te weinig geschiedenis om iets over een half jaar te zeggen.
    expect(fact([...regular(18), act(today)])).toBeNull();
  });
  it("ziet een ongewone weekdag, maar alleen als je verder regelmatig ging", () => {
    expect(fact([...regular(30), act(today)])).toBe("Voor het eerst in een half jaar op een maandag"); expect(fact([act("2026-05-25"), ...regular(34), act(today)])).toBe("Voor het eerst in 7 maanden op een maandag");
    expect(fact([...regular(30).filter((_, i) => i % 3 === 0), act(today)])).toBeNull();
  });
  it("viert een rond aantal en noemt dan niets anders", () => expect(fact([...regular(30).slice(0, 49), act(today)])).toMatch(/^Je 50e keer in de gym sinds (juni|juli)$/));
  it("telt een loop met slechte gps niet voor afstand, en vraagt genoeg eerdere lopen", () => {
    const run = (d: string, km: number, min: number, gpsOff = false) => act(d, { category: "run", source: "garmin", distanceM: km * 1000, durationS: min * 60, gpsOff }), old = ["2026-12-21", "2026-12-14", "2026-11-30", "2026-11-16"].map((d) => run(d, 5, 30)), base = regular(24);
    expect(fact([...base, act("2026-06-01"), ...old, run(today, 8, 32)])).toBe("Je verste loop in een half jaar"); expect(fact([...base, act("2026-06-01"), ...old, run(today, 12, 32, true)])).toBeNull(); expect(fact([...base, act("2026-06-01"), ...old.slice(1), run(today, 8, 32)])).toBeNull();
  });
  it("noemt een krachtmeting alleen als die ver boven alle eerdere ligt", () => {
    const test = (date: string, kg: number) => ({ exerciseId: "a", exerciseSlug: "a", exerciseName: "Chest press (machine)", date, kg }), old = ["2026-05-01", "2026-08-01", "2026-10-01", "2026-11-20"].map((d, i) => test(d, 70 + i)), rows = [...regular(20), act("2026-12-21"), act(today)];
    expect(fact(rows, [...old, test(today, 80)])).toBe("Nog nooit zo sterk op de chest press"); expect(fact(rows, [...old, test(today, 75)])).toBeNull();
  });
  it("herhaalt dezelfde soort niet binnen twee maanden", () => {
    const rest = addDays(today, -40), rows = regular(45).filter((a) => a.date > addDays(today, -10) || a.date < rest);
    expect(fact(rows.filter((a) => a.date < rest).concat(act(today)))).toBe("Weer terug na 5 weken");
    const wed = act("2026-12-23"); expect(specialFact(data([...regular(30), wed]), wed.date)?.key).toBe("weekday"); expect(fact([...regular(30), wed, act(today)])).toBeNull();
  });
});
