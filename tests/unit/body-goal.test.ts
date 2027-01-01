import { describe, expect, it } from "vitest";
import { AIMS, toBodyAim } from "@/lib/domain/aims";
import { bodyGoals, weightVerdict, type BodyPoint } from "@/lib/domain/body";
import { ownGoals } from "@/lib/domain/inbox";

const at = (date: string, value: number, fat: number | null, lean: number | null): BodyPoint => ({ date, value, fat, lean, bone: lean === null ? null : 4, water: null, bmr: null });
const goal = (kind: string, target: number, startValue: number | null) => ({ kind, target, startValue });

describe("doel voor je lichaam", () => {
  it("meet de weg van begin tot doel, omhoog en omlaag", () => {
    const g = bodyGoals([at("2026-11-01", 82, 20, 64), at("2026-12-20", 81, 19, 65)], [goal("body_fat", 16, 20), goal("muscle_mass", 62, 60), goal("body_weight", 80, 80.5), goal("vo2max", 50, 45)]);
    expect(g.map((x) => x.id)).toEqual(["muscle", "fat", "weight"]); expect(g[0]).toMatchObject({ now: 61, share: 0.5, reached: false }); expect(g[1]).toMatchObject({ now: 19, share: 0.25 });
    expect(g[2].share).toBe(0);
  });
  it("is gehaald als je voorbij je doel bent, en zegt niets zonder meting", () => {
    expect(bodyGoals([at("2026-12-20", 79, 15, null)], [goal("body_fat", 16, 20), goal("muscle_mass", 62, 60)])).toEqual([{ id: "fat", now: 15, target: 16, share: 1, reached: true }]);
    expect(bodyGoals([at("2026-12-20", 79, 17, null)], [goal("body_fat", 16, null)])[0]).toMatchObject({ share: null, reached: false });
  });
  it("beoordeelt je gewicht op de kant van je doelgewicht, niet op je hoofddoel", () => {
    expect(weightVerdict("muscle", 80, -0.3)).toBe("below"); expect(weightVerdict("muscle", 80, -0.3, 78)).toBe("ok"); expect(weightVerdict("muscle", 80, 0.2, 78)).toBe("above"); expect(weightVerdict("muscle", 80, -1, 78)).toBe("below");
    expect(weightVerdict("fat_loss", 70, 0.2, 75)).toBe("ok"); expect(weightVerdict("endurance", 78.2, 0, 78)).toBe("ok");
  });
  it("leest de doelen uit de app en uit het bestand", () => {
    expect(toBodyAim([goal("muscle_mass", 62, null)])).toEqual({ muscle: 62, fat: null, weight: null }); expect(AIMS.body).toEqual({ muscle: null, fat: null, weight: null });
    const row = (kind: string, target: number, archived_at: string | null = null) => ({ row: { kind, target, archived_at } });
    expect(ownGoals({ "user_goals/a": row("body_fat", 18, "2026-12-01"), "user_goals/b": row("body_fat", 16), "user_goals/c": row("vo2max", 50) }).aims).toMatchObject({ vo2max: 50, body: { fat: 16, muscle: null } });
  });
});
