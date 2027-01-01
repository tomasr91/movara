import { describe, expect, it } from "vitest";
import { toWeights } from "@/lib/domain/scale-parse";

const row = (at: string, kg: unknown, fat?: unknown) => ({ at, day: at.slice(0, 10), kg, fat });
describe("metingen van de weegschaal", () => {
  it("neemt per dag de eerste meting met vet", () => {
    const { days, last } = toWeights([row("2026-03-02T19:00:00Z", 71), row("2026-03-02T06:00:00Z", 70.2), row("2026-03-02T06:01:00Z", 70.3, 18.4), row("2026-03-03T06:00:00Z", 70)]);
    expect(days).toEqual([{ date: "2026-03-02", kg: 70.3, fatPct: 18.4 }, { date: "2026-03-03", kg: 70, fatPct: null }]);
    expect(last).toBe(Date.parse("2026-03-03T06:00:00Z"));
  });
  it("slaat onmogelijke waarden en al gelezen metingen over", () => {
    expect(toWeights([row("2026-03-02T06:00:00Z", 7), row("geen", 70), row("2026-03-04T06:00:00Z", "70")]).days).toEqual([]);
    const seen = Date.parse("2026-03-02T06:00:00Z");
    expect(toWeights([row("2026-03-02T06:00:00Z", 70), row("2026-03-05T06:00:00Z", 69.8, 90)], seen)).toEqual({ days: [{ date: "2026-03-05", kg: 69.8, fatPct: null }], last: Date.parse("2026-03-05T06:00:00Z") });
  });
});
