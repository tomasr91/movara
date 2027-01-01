import { describe, expect, it } from "vitest";
import { addDays, isoWeekday } from "@/lib/domain/dates";
import { dayProtein, combine, hasDinner } from "@/lib/domain/food-plan";
import { foodPatterns } from "@/lib/domain/food-patterns";

const today = "2026-12-28", portions = [{ label: "Yoghurt", protein: 10 }, { label: "Kwark", protein: 21 }, { label: "Scoop whey", protein: 24 }, { label: "Ei", protein: 7 }];

describe("voeding vandaag", () => {
  it("kiest eigen producten bij een aantal gram", () => {
    expect(combine(portions, 7)).toBe("een ei"); expect(combine([], 40)).toBeNull(); expect(combine([{ label: "Broodje kip", protein: 20 }], 40)).toBe("twee keer broodje kip");
  });
  it("ziet een lunch niet aan voor het avondeten", () => {
    const has = (...x: [string, string][]) => hasDinner(x.map(([name, at]) => ({ name, createdAt: new Date(at) })), today, "Europe/Amsterdam");
    expect(has(["Maaltijd", "2026-12-28T11:30:00Z"])).toBe(false); expect(has(["Kwark", "2026-12-28T18:00:00Z"])).toBe(false); expect(has(["Maaltijd", "2026-12-28T17:00:00Z"])).toBe(true);
    // Twee maaltijden, de dag erna ingevuld, of nog onder de oude naam.
    expect(has(["Maaltijd", "2026-12-28T08:00:00Z"], ["Maaltijd", "2026-12-28T12:00:00Z"])).toBe(true); expect(has(["Maaltijd", "2026-12-29T07:00:00Z"])).toBe(true); expect(has(["Avondeten", "2026-12-28T11:30:00Z"])).toBe(true);
  });
});

describe("patronen in het eten", () => {
  const foods = portions.map((p) => ({ ...p, foodId: p.label })), ago = (n: number) => addDays(today, -n);
  /** Een ingevulde dag: avondeten, wat erbij hoort en zo nodig kwark. */
  const day = (date: string, grams: number, kwark = false) => ({ date, goal: 145, dinner: true, items: [{ name: "Maaltijd", foodId: null, protein: 30 }, { name: "Rest", foodId: null, protein: grams - 30 - (kwark ? 21 : 0) }, ...(kwark ? [{ name: "Kwark", foodId: "Kwark", protein: 21 }] : [])] });
  const find = (f: (d: string, n: number) => ReturnType<typeof day>, n = 28, sport: string[] = []) => foodPatterns({ today, portions: foods, sport: new Set(sport), days: Array.from({ length: n }, (_, i) => f(ago(i + 1), i + 1)) });
  it("zwijgt zolang er niets te doen valt of te weinig bekend is", () => {
    expect(find((d) => day(d, 140))).toEqual([]); expect(find((d) => day(d, 90), 6)).toEqual([]);
    // Zonder avondeten is een dag niet af, dus geen tekort.
    expect(find((d) => ({ ...day(d, 90), dinner: false, items: [{ name: "Yoghurt", foodId: "Yoghurt", protein: 19 }, { name: "Kwark", foodId: "Kwark", protein: 36 }] }))).toEqual([]);
  });
  it("vindt weekend, rustdagen, een vast tekort en het product dat het verschil maakt", () => {
    expect(find((d) => day(d, isoWeekday(d) > 5 ? 100 : 140))).toMatchObject([{ key: "weekend", goal: 145, step: "Neem op zaterdag en zondag een bak yoghurt, een scoop whey en een ei extra.", bars: [{ label: "Doordeweeks", grams: 145 }, { label: "Weekend", grams: 105 }] }]);
    const sport = Array.from({ length: 14 }, (_, i) => ago(i * 2 + 1)); expect(find((d) => day(d, sport.includes(d) ? 140 : 100), 28, sport).map((p) => p.key)).toEqual(["free"]);
    expect(find((d) => day(d, 95))).toMatchObject([{ key: "fixed", bars: [{ grams: 100 }] }]); expect(find((d, n) => day(d, n % 3 ? 142 : 110, n % 3 > 0))).toMatchObject([{ key: "product", title: "Neem elke dag kwark" }]);
  });
  it("ziet dat het zakt, en welk product je bent gaan overslaan", () => {
    expect(find((d, n) => day(d, n <= 14 ? 105 : 140, n > 14), 42)[0]).toMatchObject({ key: "falling", title: "Neem weer vaker kwark", step: "Eerst 7 keer per week, nu niet meer.", bars: [{ grams: 145 }, { grams: 110 }] });
    expect(find((d, n) => day(d, n <= 14 ? 105 : 140), 42)[0]).toMatchObject({ title: "Je eiwit zakt" });
  });
});
it("rekent kleine dingen mee, maar alleen op een dag waarop iets is ingevuld", () => { expect(dayProtein([])).toBe(0); expect(dayProtein([{ protein: 20 }, { protein: 16 }])).toBe(41); });
