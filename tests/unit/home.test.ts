import { describe, expect, it } from "vitest";
import { FOODS } from "@/db/reference/foods";
import { DEFAULT_QUICK_FOODS, portionText, quickFoods } from "@/lib/domain/quick-foods";
import { topTip } from "@/lib/domain/top-tip";
import { stableId } from "@/lib/uuid";

const foods = FOODS.map((f) => ({ ...f, id: stableId(`product:${f.slug}`) }));
describe("snelknoppen", () => {
  it("kent bij het begin alle vier de producten", () => {
    expect(quickFoods(null, foods).map((q) => [q.label, q.name, q.protein])).toEqual([["Yoghurt", "Griekse yoghurt 0%", 15], ["Kwark", "Magere kwark", 25], ["Scoop whey", "Whey-eiwitpoeder", 23.4], ["Ei", "Ei", 6.9]]);
  });
  it("volgt eigen porties, laat verdwenen producten weg en telt vandaag", () => {
    const kwark = DEFAULT_QUICK_FOODS[1], q = quickFoods([{ ...kwark, grams: 500 }, { foodId: stableId("weg"), label: "Weg", grams: 10 }], foods, [{ foodId: kwark.foodId }, { foodId: kwark.foodId }, { foodId: null }]);
    expect(q).toHaveLength(1); expect(q[0]).toMatchObject({ protein: 50, portion: "2 schaaltjes, 500 g", today: 2 });
    expect(quickFoods([], foods)).toEqual([]);
  });
  it("noemt alleen hele porties bij naam", () => {
    expect(portionText(55, 55, "ei")).toBe("1 ei, 55 g"); expect(portionText(110, 55, "ei")).toBe("2 eieren, 110 g"); expect(portionText(80, 55, "ei")).toBe("80 g"); expect(portionText(32.5, null, null)).toBe("32,5 g");
  });
});
describe("beste tip", () => {
  const i = (tone: string, priority: number, title: string) => ({ tone, priority, title, observation: "o", nextStep: "s" }), has = { plan: true, weight: true };
  it("kiest het zwaarste aandachtspunt boven wat goed gaat", () => {
    expect(topTip([i("positive", 95, "goed"), i("attention", 60, "licht"), i("attention", 85, "zwaar")], has).title).toBe("zwaar");
    expect(topTip([i("neutral", 10, "x"), i("positive", 25, "goed")], has).title).toBe("goed");
  });
  it("geeft zonder inzichten de eerstvolgende stap", () => {
    expect(topTip([], { plan: false, weight: false }).href).toBe("/analyse/lichaam"); expect(topTip([], { plan: false, weight: true }).href).toBe("/training/schema/nieuw"); expect(topTip([], has).href).toBe("/voeding");
  });
});
