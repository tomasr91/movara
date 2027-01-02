import { describe, expect, it } from "vitest";
import { noteOfDay, toNotes } from "@/lib/domain/coach-notes";

const one = { key: "a", tone: "attention", topic: "Kracht", title: "Kop", measure: "Sets per week", bars: [{ label: "Nu", n: 3, value: "3" }], observation: "Dit zie ik.", step: "Doe dit." };
describe("bevindingen van de coach", () => {
  it("leest een bevinding", () => expect(toNotes({ on: "2026-12-27", items: [one] })).toEqual({ on: "2026-12-27", items: [one] }));
  it("laat weg wat niet klopt", () => {
    expect(toNotes({ on: "2026-12-27", items: [{ ...one, step: "" }, null, one, one, { ...one, key: "b", tone: "x", bars: [{ label: "Nu", n: "3", value: "3" }, { label: "Nu", n: -1, value: "3" }] }] })!.items).toEqual([one, { ...one, key: "b", tone: "neutral", bars: [] }]);
    expect(toNotes({ items: [one] })).toBeNull(); expect(toNotes({ on: "gisteren", items: [] })).toBeNull(); expect(toNotes(null)).toBeNull();
  });
  it("laat elke dag een ander punt zien", () => {
    const items = ["a", "b", "c"].map((key) => ({ ...one, key })) as Parameters<typeof noteOfDay>[0], days = ["2026-12-30", "2026-12-31", "2027-01-01"].map((d) => noteOfDay(items, d)!.key);
    expect(new Set(days).size).toBe(3); expect(noteOfDay([], "2027-01-01")).toBeNull();
  });
  it("kent geen vast aantal, maar loopt niet eindeloos door", () => { expect(toNotes({ on: "2026-12-27", items: Array.from({ length: 8 }, (_, i) => ({ ...one, key: String(i) })) })!.items).toHaveLength(8); expect(toNotes({ on: "2026-12-27", items: Array.from({ length: 30 }, (_, i) => ({ ...one, key: String(i) })) })!.items).toHaveLength(12); });
});
