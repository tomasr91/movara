import { describe, expect, it } from "vitest";
import { AIMS, toBodyAim } from "@/lib/domain/aims";
import { bodyGoals, bodySteps, type BodyPoint, weightPath, weightVerdict } from "@/lib/domain/body";
import { analyse } from "@/lib/domain/insights";
import { ownGoals } from "@/lib/domain/inbox";

const at = (date: string, value: number, fat: number | null, lean: number | null): BodyPoint => ({ date, value, fat, lean, bone: lean === null ? null : 4, water: null, bmr: null });
const goal = (kind: string, target: number, startValue: number | null) => ({ kind, target, startValue, createdAt: "2026-10-01T12:00:00Z" }), TZ = "Europe/Amsterdam";

describe("doel voor je lichaam", () => {
  it("meet de weg van begin tot doel, omhoog en omlaag", () => {
    const g = bodyGoals([at("2026-11-01", 82, 20, 64), at("2026-12-20", 81, 19, 65)], [goal("body_fat", 16, 20), goal("muscle_mass", 62, 60), goal("vo2max", 50, 45)], "2026-12-20", TZ);
    expect(g.map((x) => x.id)).toEqual(["muscle", "fat"]); expect(g[0]).toMatchObject({ now: 61, target: 62, next: 60.7, date: "2027-01-01", share: 1, reached: false }); expect(g[1]).toMatchObject({ now: 19, next: 18.7 }); expect(g[1].share).toBeCloseTo(1 / 1.3);
  });
  it("is pas gehaald na drie metingen voorbij je doel, en zegt niets zonder meting", () => {
    const three = ["2026-12-10", "2026-12-15", "2026-12-20"].map((d) => at(d, 79, 15, null)), goals = [goal("body_fat", 16, 20), goal("muscle_mass", 62, 60)];
    expect(bodyGoals(three, goals, "2026-12-20", TZ)).toMatchObject([{ id: "fat", now: 15, target: 16, share: 1, reached: true }]); expect(bodyGoals(three.slice(1), goals, "2026-12-20", TZ)[0].reached).toBe(false);
    expect(bodyGoals([at("2026-12-20", 79, 17, null)], [goal("body_fat", 16, null)], "2026-12-20", TZ)[0]).toMatchObject({ share: null, reached: false });
  });
  it("verdeelt de weg in stappen van drie maanden die meeschuiven", () => {
    const o = { start: 60, target: 62.4, since: "2026-01-01", today: "2026-01-02" }, line = (x: ReturnType<typeof bodySteps>) => x.map((s) => `${s.date} ${s.value}${s.reached ? " ja" : ""}`);
    expect(line(bodySteps("muscle", [], o))).toEqual(["2026-04-01 60.6", "2026-07-01 61.2", "2026-10-01 61.8", "2027-01-01 62.4"]);
    const seen = ["2026-02-10", "2026-02-14", "2026-02-20"].map((date) => ({ date, value: 60.7 }));
    expect(line(bodySteps("muscle", seen, { ...o, today: "2026-02-20" }))).toEqual(["2026-02-20 60.6 ja", "2026-06-01 61.2", "2026-09-01 61.8", "2026-12-01 62.4"]);
    expect(line(bodySteps("muscle", [], { ...o, today: "2026-05-03" }))[0]).toBe("2026-06-01 60.6");
    expect(bodySteps("fat", [], { ...o, start: 20, target: 19.5 })).toEqual([{ value: 19.5, date: "2026-04-01", reached: false }]);
  });
  it("volgt een gewicht als doel in stappen van een maand, vanaf het begin", () => {
    const [g] = bodyGoals([at("2026-10-01", 80, null, null), at("2026-10-05", 79.6, null, null)], [goal("body_weight", 77, 80)], "2026-10-05", TZ);
    expect(g).toMatchObject({ id: "weight", start: 80, target: 77, next: 79.3, date: "2026-11-01", reached: false }); expect(g.now).toBeCloseTo(79.8); expect(g.share).toBeCloseTo(0.286);
    expect(g.steps.map((s) => `${s.date} ${s.value}`)).toEqual(["2026-11-01 79.3", "2026-12-01 78.5", "2027-01-01 77.8", "2027-02-01 77"]);
  });
  it("legt je gewicht naast de route die je plande", () => {
    const g = { start: 80, target: 77, since: "2026-10-05" }, w = (values: number[]) => values.map((value, i) => ({ date: `2026-10-${27 + i}`, value })), path = (values: number[]) => weightPath(w(values), g, "2026-10-31")!;
    expect(path([]).plan.map((p) => `${p.date} ${p.value}`)).toEqual(["2026-10-05 80", "2026-11-01 79.3", "2026-12-01 78.5", "2027-01-01 77.8", "2027-02-01 77"]);
    expect(path([79.4, 79.3, 79.4]).status).toBe("on"); expect(path([78.6, 78.6, 78.6]).status).toBe("ahead"); expect(path([80, 80, 80]).status).toBe("behind"); expect(path([80, 80]).status).toBeNull();
    // Na de einddatum telt het einddoel, ook al schuiven de stappen op.
    expect(weightPath([1, 5, 9].map((d) => ({ date: `2027-03-0${d}`, value: 78 })), g, "2027-03-10")!.status).toBe("behind"); expect(weightPath([], { ...g, start: null }, "2027-03-10")).toBeNull();
  });
  it("vindt langzaam afvallen goed bij een gewichtsdoel, stilstaan niet", () => {
    expect(weightVerdict("fat_loss", 80, -0.15)).toBe("above"); expect(weightVerdict("fat_loss", 80, -0.15, true)).toBe("ok"); expect(weightVerdict("fat_loss", 80, 0, true)).toBe("above"); expect(weightVerdict("fat_loss", 80, -1, true)).toBe("below");
  });
  it("oordeelt niet over je gewicht als je een doel voor spier of vet hebt", () => {
    const weights = Array.from({ length: 12 }, (_, i) => ({ date: `2026-12-${String(4 + i * 2).padStart(2, "0")}`, value: 80 - i * 0.1 }));
    const keys = (body: typeof AIMS.body) => analyse({ today: "2026-12-27", goal: "muscle", aims: { ...AIMS, body }, activities: [], lifts: [], tests: [], protein: [], proteinGoal: 0, weights, recovery: [] }).map((x) => x.key);
    expect(keys(AIMS.body)).toContain("weight_below"); expect(keys({ weight: null, muscle: null, fat: 15 }).filter((k) => k.startsWith("weight"))).toEqual([]);
  });
  it("leest de doelen uit de app en uit het bestand", () => {
    expect(toBodyAim([goal("muscle_mass", 62, null)])).toEqual({ weight: null, muscle: 62, fat: null }); expect(AIMS.body).toEqual({ weight: null, muscle: null, fat: null });
    const row = (kind: string, target: number, archived_at: string | null = null) => ({ row: { kind, target, archived_at } });
    expect(ownGoals({ "user_goals/a": row("body_fat", 18, "2026-12-01"), "user_goals/b": row("body_fat", 16), "user_goals/c": row("vo2max", 50) }).aims).toMatchObject({ body: { fat: 16, muscle: null } });
  });
});
