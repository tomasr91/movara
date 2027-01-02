import { describe, expect, it } from "vitest";
import { bodyRows, type BodyPoint } from "@/lib/domain/body";
import { shareWeights, toShare, toWeights } from "@/lib/domain/scale-parse";

const none = { fatPct: null, leanKg: null, boneKg: null, waterKg: null, bmrKcal: null };
const row = (at: string, kg: unknown, fat?: unknown) => ({ at, day: at.slice(0, 10), kg, fat });
const point = (date: string, value: number, fat: number | null, lean: number | null = null): BodyPoint => ({ date, value, fat, lean, bone: lean && 3, water: lean && value / 2, bmr: null });
describe("samenstelling", () => {
  it("rekent spier uit vetvrije massa en bot", () => {
    const w = [point("2026-02-01", 70, 20, 56), point("2026-03-01", 70, 18, 57.4)], rows = bodyRows(w, "2026-03-02");
    expect(rows.map((r) => r.id)).toEqual(["muscle", "fat"]); expect(rows[0].now).toBeCloseTo(54.4); expect(rows[0].change!.days).toBe(28); expect(rows[0].change!.value).toBeCloseTo(1.4);
  });
  it("laat weg wat de weegschaal niet meet, en een verschil binnen twee weken", () => {
    const rows = bodyRows([point("2026-02-25", 70, 20), point("2026-03-01", 70, 19), point("2026-03-02", 70, null)], "2026-03-02");
    expect(rows).toMatchObject([{ id: "fat", now: 19, change: null }]);
  });
});
describe("metingen van de weegschaal", () => {
  it("neemt per dag de eerste meting met vet", () => {
    const { days, last } = toWeights([row("2026-03-02T19:00:00Z", 71), row("2026-03-02T06:00:00Z", 70.2), row("2026-03-02T06:01:00Z", 70.3, 18.4), row("2026-03-03T06:00:00Z", 70)]);
    expect(days).toEqual([{ ...none, date: "2026-03-02", kg: 70.3, fatPct: 18.4 }, { ...none, date: "2026-03-03", kg: 70 }]);
    expect(last).toBe(Date.parse("2026-03-03T06:00:00Z"));
  });
  it("leest wat de weegschaal verder schat", () => {
    expect(toWeights([{ ...row("2026-03-02T06:00:00Z", 70, 20), lean: 56, bone: 3.1, water: 39.2, bmr: 1580 }, { ...row("2026-03-03T06:00:00Z", 70, 20), lean: 80, bone: 0, water: 2, bmr: 9 }]).days)
      .toEqual([{ date: "2026-03-02", kg: 70, fatPct: 20, leanKg: 56, boneKg: 3.1, waterKg: 39.2, bmrKcal: 1580 }, { ...none, date: "2026-03-03", kg: 70, fatPct: 20 }]);
  });
  it("slaat onmogelijke waarden en al gelezen metingen over", () => {
    expect(toWeights([row("2026-03-02T06:00:00Z", 7), row("geen", 70), row("2026-03-04T06:00:00Z", "70")]).days).toEqual([]);
    const seen = Date.parse("2026-03-02T06:00:00Z");
    expect(toWeights([row("2026-03-02T06:00:00Z", 70), row("2026-03-05T06:00:00Z", 69.8, 90)], seen)).toEqual({ seen: [{ ...none, date: "2026-03-02", kg: 70 }], days: [{ ...none, date: "2026-03-05", kg: 69.8 }], last: Date.parse("2026-03-05T06:00:00Z") });
  });
});
describe("een weegschaal met twee mensen", () => {
  const share = toShare({ me: 90, others: [{ folder: "anna", kg: 80 }] })!, kgs = (l: { kg?: unknown }[]) => l.map((x) => x.kg);
  it("geeft elke meting aan wie er het dichtst bij zit, één keer", () => {
    const r = shareWeights([row("2026-03-02T06:10:00Z", 80.4), row("2026-03-02T06:00:00Z", 89.7), row("2026-03-02T06:00:00Z", 89.7), row("2026-03-03T06:00:00Z", 85.2), row("2026-03-03T06:05:00Z", "90")], share);
    expect([kgs(r.mine), kgs(r.theirs), r.unsure]).toEqual([[89.7], [80.4], 1]);
  });
  it("schuift mee als iemand langzaam afvalt", () => { expect(kgs(shareWeights([88.5, 87, 86, 85].map((kg, i) => row(`2026-03-0${i + 1}T06:00:00Z`, kg)), share).mine)).toEqual([88.5, 87, 86, 85]); });
  it("leest alleen een bruikbare verdeling", () => { expect(toShare({ me: 90, others: [] })).toBeNull(); expect(toShare({ me: 90, others: [{ folder: "../weg", kg: 80 }] })).toBeNull(); expect(toShare(null)).toBeNull(); });
});
