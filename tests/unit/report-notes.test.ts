import { expect, it } from "vitest";
import { toReportNotes } from "@/lib/domain/report-notes";

const one = (key: string, kind = "record") => ({ key, kind, title: `Kop ${key}`, text: "Uitleg." });
it("leest per dag hooguit drie punten en slaat over wat niet klopt", () => {
  const n = toReportNotes({ reports: { "2026-12-30": [one("a"), one("a"), one("b", "iets"), { ...one("c"), text: "" }, null, one("d", "worse"), one("e", "better"), one("f", "notable")], "2026-12-28": [one("a")], gisteren: [one("x")], "2026-12-27": "nee" } });
  expect(n.map((x) => `${x.date} ${x.key} ${x.kind}`)).toEqual(["2026-12-30 a record", "2026-12-30 d worse", "2026-12-30 e better", "2026-12-28 a record"]);
  for (const raw of [null, {}, { reports: [] }, { reports: "x" }]) expect(toReportNotes(raw)).toEqual([]);
});
