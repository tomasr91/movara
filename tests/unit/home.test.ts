import { describe, expect, it } from "vitest";
import { FOODS } from "@/db/reference/foods";
import { dailyLeft, layoutQuickFoods, portionText, putQuickFood, quickFoods, withoutDishes, type QuickFood } from "@/lib/domain/quick-foods";
import { topTip } from "@/lib/domain/top-tip";
import { stableId } from "@/lib/uuid";

const foods = FOODS.map((f) => ({ ...f, id: stableId(`product:${f.slug}`) }));
describe("snelknoppen", () => {
  const id = (slug: string) => stableId(`product:${slug}`), start = quickFoods(null, foods), labels = (x: { item: QuickFood }[]) => x.map((y) => y.item.label);
  it("begint met vier knoppen en verder niets", () => {
    const { top, more } = layoutQuickFoods(start);
    expect(top.map(({ item: q }) => [q.label, foods.find((f) => f.id === q.foodId)!.name, q.grams])).toEqual([["Yoghurt", "Griekse yoghurt 0%", 150], ["Kwark", "Magere kwark", 250], ["Scoop whey", "Whey-eiwitpoeder", 30], ["Ei", "Ei", 55]]); expect(more).toEqual([]);
  });
  it("houdt eerder bewaarde knoppen bovenaan en laat verdwenen producten weg", () => {
    const list = quickFoods([{ foodId: id("magere-kwark"), label: "Kwark", grams: 500 }, { foodId: stableId("weg"), label: "Weg", grams: 10 }], foods);
    expect(layoutQuickFoods(list).top.map((x) => [x.item.label, x.item.grams])).toEqual([["Kwark", 500]]); expect(list).toHaveLength(1); expect(quickFoods([], foods)).toEqual([]);
  });
  it("haalt het voorgevulde menu uit een bewaarde lijst, behalve waar je zelf iets aan hebt gekozen", () => {
    const old = (slug: string, o: Partial<QuickFood> = {}): QuickFood => { const f = foods.find((x) => x.slug === slug)!; return { foodId: f.id, label: f.name, grams: f.servingG, top: false, ...o }; };
    const saved = [old("brood-met-ei"), old("zalm"), old("tilapia"), old("wrap-met-kip", { grams: 200 }), old("kipsalade", { daily: true }), old("linzensoep", { hidden: true, grams: 1 }), old("feta", { top: true }), old("amandelen", { label: "Noten" }), old("broccoli", { mine: true })];
    expect(quickFoods(saved, foods).map((q) => q.foodId)).toEqual(["wrap-met-kip", "kipsalade", "feta", "amandelen", "broccoli"].map(id));
    const lib = withoutDishes(foods.map((f) => ({ ...f, uses: f.slug === "chili-con-carne-met-rijst" ? 1 : 0 })), saved).map((f) => f.slug);
    expect(lib).toEqual(expect.arrayContaining(["wrap-met-kip", "kipsalade", "chili-con-carne-met-rijst", "tilapia"])); expect(lib).not.toContain("brood-met-ei"); expect(lib).not.toContain("linzensoep");
  });
  it("houdt een zelf gekozen knop, ook met de gewone naam en portie onder Meer", () => {
    const zalm = { foodId: id("zalm"), label: "Zalm", grams: 125, top: false }, list = quickFoods(putQuickFood(start, null, zalm), foods);
    expect(labels(layoutQuickFoods(list).more)).toEqual(["Zalm"]); expect(putQuickFood(list, 4, { ...zalm, top: true })).toHaveLength(5); expect(labels(layoutQuickFoods(putQuickFood(list, 4, { ...zalm, top: true })).top).at(-1)).toBe("Zalm");
  });
  it("biedt alleen de dagelijkse dingen aan die op de dag nog ontbreken", () => {
    const list = start.map((q) => (q.label === "Yoghurt" || q.label === "Ei" ? { ...q, daily: true } : q));
    expect(dailyLeft(list, []).map((q) => q.label)).toEqual(["Yoghurt", "Ei"]); expect(dailyLeft(list, [{ foodId: id("ei") }, { foodId: null }]).map((q) => q.label)).toEqual(["Yoghurt"]); expect(dailyLeft(start, [])).toEqual([]);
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
    expect(topTip([], { weight: false }).href).toBe("/lichaam"); expect(topTip([], has).href).toBe("/");
  });
});
