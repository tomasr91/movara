import { describe, expect, it } from "vitest";
import { FOODS } from "@/db/reference/foods";
import { dailyLeft, dishParts, dropQuickFood, layoutQuickFoods, portionText, proteinOf, putQuickFood, quickFoods, withoutDishes, type QuickFood } from "@/lib/domain/quick-foods";
import { topTip } from "@/lib/domain/top-tip";
import { stableId } from "@/lib/uuid";

const foods = FOODS.map((f) => ({ ...f, id: stableId(`product:${f.slug}`) }));
describe("snelknoppen", () => {
  const start = quickFoods(null, foods), id = (slug: string) => stableId(`product:${slug}`), at = (list: QuickFood[], slug: string) => list.findIndex((q) => q.foodId === id(slug));
  const shown = (list: QuickFood[]) => layoutQuickFoods(list).groups.flatMap((g) => g.items.map((x) => x.item.foodId));
  it("zet bij het begin vier producten bovenaan en de rest in het menu", () => {
    const { top, groups } = layoutQuickFoods(start);
    expect(top.map(({ item: q }) => [q.label, foods.find((f) => f.id === q.foodId)!.name, q.grams])).toEqual([["Yoghurt", "Griekse yoghurt 0%", 150], ["Kwark", "Magere kwark", 250], ["Scoop whey", "Whey-eiwitpoeder", 30], ["Ei", "Ei", 55]]);
    expect(groups[0].name).toBe("Zuivel en ei"); expect(shown(start).length).toBeLessThan(45); expect(shown(start)).not.toContain(id("brood-met-ei")); expect(shown(start)).not.toContain(id("ei")); expect(new Set(start.map((q) => q.foodId)).size).toBe(start.length);
  });
  it("houdt eerder bewaarde knoppen bovenaan en laat verdwenen producten weg", () => {
    const list = quickFoods([{ foodId: id("magere-kwark"), label: "Kwark", grams: 500 }, { foodId: stableId("weg"), label: "Weg", grams: 10 }], foods);
    expect(layoutQuickFoods(list).top.map((x) => [x.item.label, x.item.grams])).toEqual([["Kwark", 500]]); expect(shown(list)).toContain(id("ei"));
  });
  it("laat geschrapte producten weg, ook na opnieuw laden, tot je ze zelf terugzet", () => {
    const cut = quickFoods(dropQuickFood(start, at(start, "zalm")), foods); expect(shown(cut)).not.toContain(id("zalm"));
    const back = putQuickFood(cut, null, { foodId: id("zalm"), label: "Zalm", grams: 200, top: true }); expect(back).toHaveLength(cut.length); expect(layoutQuickFoods(back).top.at(-1)!.item.label).toBe("Zalm");
    const own = { foodId: "eigen", label: "Eigen", grams: 10, top: false }, mine = putQuickFood(start, null, own); expect(layoutQuickFoods(mine).groups[0]).toMatchObject({ name: "Eigen producten" }); expect(dropQuickFood(mine, mine.length - 1)).toEqual(start);
  });
  it("haalt maaltijden uit een bewaarde lijst, behalve waar je zelf iets aan hebt ingesteld", () => {
    const old = (slug: string, o: Partial<QuickFood> = {}): QuickFood => { const f = foods.find((x) => x.slug === slug)!; return { foodId: f.id, label: f.name, grams: f.servingG, top: false, ...o }; };
    const saved = [old("brood-met-ei"), old("tilapia"), old("wrap-met-kip", { grams: 200 }), old("kipsalade", { daily: true }), old("linzensoep", { hidden: true }), old("feta", { top: true }), old("broccoli")], ids = quickFoods(saved, foods).map((q) => q.foodId);
    for (const s of ["wrap-met-kip", "kipsalade", "feta", "broccoli"]) expect(ids).toContain(id(s)); for (const s of ["brood-met-ei", "tilapia", "linzensoep"]) expect(ids).not.toContain(id(s));
    const lib = withoutDishes(foods.map((f) => ({ ...f, uses: f.slug === "chili-con-carne-met-rijst" ? 1 : 0 })), saved).map((f) => f.slug);
    expect(lib).toEqual(expect.arrayContaining(["wrap-met-kip", "kipsalade", "chili-con-carne-met-rijst", "tilapia"])); expect(lib).not.toContain("brood-met-ei"); expect(lib).not.toContain("linzensoep");
  });
  it("biedt alleen de dagelijkse dingen aan die op de dag nog ontbreken", () => {
    const list = start.map((q) => (q.foodId === id("griekse-yoghurt-0") || q.foodId === id("amandelen") ? { ...q, daily: true } : q));
    expect(dailyLeft(list, []).map((q) => q.label)).toEqual(["Yoghurt", "Amandelen"]); expect(dailyLeft(list, [{ foodId: id("amandelen") }, { foodId: null }]).map((q) => q.label)).toEqual(["Yoghurt"]); expect(dailyLeft(start, [])).toEqual([]);
  });
  it("rekent maaltijden uit hun onderdelen", () => {
    const f = foods.find((x) => x.slug === "brood-met-ei")!; expect(f.servingG).toBe(180); expect(proteinOf(f, 180)).toBeCloseTo(0.7 * 11 + 1.1 * 12.5, 0); expect(dishParts(f.id)).toBe("volkorenbrood 70 g, gekookt ei 110 g"); expect(dishParts(id("ei"))).toBeNull();
  });
  it("noemt alleen hele porties bij naam", () => {
    expect(portionText(55, 55, "ei")).toBe("1 ei, 55 g"); expect(portionText(110, 55, "ei")).toBe("2 eieren, 110 g"); expect(portionText(180, 180, "2 sneeën")).toBe("2 sneeën, 180 g"); expect(portionText(80, 55, "ei")).toBe("80 g"); expect(portionText(32.5, null, null)).toBe("32,5 g");
  });
});
describe("beste tip", () => {
  const i = (tone: string, priority: number, title: string) => ({ tone, priority, title, observation: "o", nextStep: "s" }), has = { weight: true };
  it("kiest het zwaarste aandachtspunt boven wat goed gaat", () => {
    expect(topTip([i("positive", 95, "goed"), i("attention", 60, "licht"), i("attention", 85, "zwaar")], has).title).toBe("zwaar");
    expect(topTip([i("neutral", 10, "x"), i("positive", 25, "goed")], has).title).toBe("goed");
  });
  it("geeft zonder inzichten de eerstvolgende stap", () => {
    expect(topTip([], { weight: false }).href).toBe("/analyse/lichaam"); expect(topTip([], has).href).toBe("/");
  });
});
