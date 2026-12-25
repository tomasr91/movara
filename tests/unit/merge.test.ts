import { describe, expect, it } from "vitest";
import { canon, merge, type Docs } from "@/lib/domain/merge";
import { stableId } from "@/lib/uuid";

const d = (v: number, at?: string) => ({ row: { v, ...(at ? { updated_at: at } : {}) } });
const run = (base: Docs | null, local: Docs, remote: Docs) => merge(base, local, remote);

describe("samenvoegen", () => {
  it("eerste keer: alles erbij, niets weg, de repo wint", () => expect(run(null, { a: d(1), b: d(1) }, { b: d(2), c: d(3) })).toEqual({ put: { b: d(2), c: d(3) }, del: [] }));
  it("neemt over wat alleen aan de andere kant veranderde of verdween", () => expect(run({ a: d(1), b: d(1) }, { a: d(1), b: d(1) }, { a: d(2) })).toEqual({ put: { a: d(2) }, del: ["b"] }));
  it("laat eigen wijzigingen, toevoegingen en verwijderingen staan", () => expect(run({ a: d(1), b: d(1) }, { a: d(5), c: d(1) }, { a: d(1), b: d(1) })).toEqual({ put: {}, del: [] }));
  it("aan twee kanten gewijzigd: de nieuwste wint, zonder tijdstip dit toestel", () => {
    const o = d(1, "2026-01-01T10:00:00Z"), old = d(2, "2026-01-02T10:00:00Z"), fresh = d(3, "2026-01-03T10:00:00Z");
    expect(run({ a: o }, { a: old }, { a: fresh }).put).toEqual({ a: fresh }); expect(run({ a: o }, { a: fresh }, { a: old }).put).toEqual({}); expect(run({ a: d(1) }, { a: d(2) }, { a: d(3) }).put).toEqual({});
  });
  it("een wijziging wint van verwijderen", () => { expect(run({ a: d(1) }, {}, { a: d(2) }).put).toEqual({ a: d(2) }); expect(run({ a: d(1) }, { a: d(2) }, {})).toEqual({ put: {}, del: [] }); });
  it("volgorde van velden telt niet", () => expect(canon({ a: 1, b: [{ d: 1, c: null }] })).toBe(canon({ b: [{ c: null, d: 1 }], a: 1 })));
});
it("vaste id's zijn geldig, gelijk en onderscheidend", () => {
  expect(stableId("x")).toBe(stableId("x")); expect(stableId("sport:hardlopen")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(new Set(Array.from({ length: 50_000 }, (_, i) => stableId(`maat:${i}`))).size).toBe(50_000);
});
