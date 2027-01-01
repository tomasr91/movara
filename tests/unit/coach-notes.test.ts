import { describe, expect, it } from "vitest";
import { toNotes } from "@/lib/domain/coach-notes";

const one = { key: "a", tone: "attention", topic: "Kracht", title: "Kop", measure: "Sets per week", bars: [{ label: "Nu", n: 3, value: "3" }], observation: "Dit zie ik.", step: "Doe dit." };
describe("bevindingen van de coach", () => {
  it("leest een bevinding", () => expect(toNotes({ on: "2026-12-27", items: [one] })).toEqual({ on: "2026-12-27", items: [one] }));
  it("laat weg wat niet klopt", () => {
    expect(toNotes({ on: "2026-12-27", items: [{ ...one, step: "" }, null, one, one, { ...one, key: "b", tone: "x", bars: [{ label: "Nu", n: "3", value: "3" }, { label: "Nu", n: -1, value: "3" }] }] })!.items).toEqual([one, { ...one, key: "b", tone: "neutral", bars: [] }]);
    expect(toNotes({ items: [one] })).toBeNull(); expect(toNotes({ on: "gisteren", items: [] })).toBeNull(); expect(toNotes(null)).toBeNull();
  });
  it("toont er hooguit vijf", () => expect(toNotes({ on: "2026-12-27", items: Array.from({ length: 8 }, (_, i) => ({ ...one, key: String(i) })) })!.items).toHaveLength(5));
});
