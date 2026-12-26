import { describe, expect, it } from "vitest";
import { FOODS } from "@/db/reference/foods";
import { DEFAULT_QUICK_FOODS, portionText, quickFoods } from "@/lib/domain/quick-foods";
import { topTip } from "@/lib/domain/top-tip";
import { stableId } from "@/lib/uuid";

const foods = FOODS.map((f) => ({ ...f, id: stableId(`product:${f.slug}`) }));
describe("snelknoppen", () => {
  it("kent bij het begin alle vier de producten", () => {
    expect(quickFoods(null, foods).map((q) => [q.label, foods.find((f) => f.id === q.foodId)!.name, q.grams])).toEqual([["Yoghurt", "Griekse yoghurt 0%", 150], ["Kwark", "Magere kwark", 250], ["Scoop whey", "Whey-eiwitpoeder", 30], ["Ei", "Ei", 55]]);
  });
  it("volgt eigen porties en laat verdwenen producten weg", () => {
    const kwark = { ...DEFAULT_QUICK_FOODS[1], grams: 500 };
    expect(quickFoods([kwark, { foodId: stableId("weg"), label: "Weg", grams: 10 }], foods)).toEqual([kwark]); expect(quickFoods([], foods)).toEqual([]);
  });
  it("noemt alleen hele porties bij naam", () => {
    expect(portionText(55, 55, "ei")).toBe("1 ei, 55 g"); expect(portionText(110, 55, "ei")).toBe("2 eieren, 110 g"); expect(portionText(80, 55, "ei")).toBe("80 g"); expect(portionText(32.5, null, null)).toBe("32,5 g");
  });
});
describe("beste tip", () => {
  const i = (tone: string, priority: number, title: string) => ({ tone, priority, title, observation: "o", nextStep: "s" }), has = { weight: true };
  it("kiest het zwaarste aandachtspunt boven wat goed gaat", () => {
    expect(topTip([i("positive", 95, "goed"), i("attention", 60, "licht"), i("attention", 85, "zwaar")], has).title).toBe("zwaar");
    expect(topTip([i("neutral", 10, "x"), i("positive", 25, "goed")], has).title).toBe("goed");
  });
  it("geeft zonder inzichten de eerstvolgende stap", () => {
    expect(topTip([], { weight: false }).href).toBe("/analyse/lichaam"); expect(topTip([], has).href).toBe("/voeding");
  });
});
