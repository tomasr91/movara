import { describe, expect, it } from "vitest";
import type { MachineAdvice, RunPlan, Times } from "@/lib/domain/plan";
import { contradicts, gymRounds, lastSession, tipsForNext, toSessionTips } from "@/lib/domain/session-brief";
import type { ActivityRow } from "@/lib/domain/types";

const tip = (key: string) => ({ key, title: `Kop ${key}`, text: "Tekst." });
const act = (category: string, date: string, loose = false) => ({ category, date, loose }) as ActivityRow;
const machine = (id: string, times: Times) => ({ id, times }) as MachineAdvice;

describe("vóór je training", () => {
  it("leest hooguit drie tips per training en slaat halve over", () => {
    const t = toSessionTips({ next: { gym: { after: "2026-12-30", tips: [tip("a"), { key: "b", title: "Zonder tekst" }, tip("a"), tip("c"), tip("d"), tip("e")] }, run: { after: "gisteren", tips: [tip("x")] } } });
    expect(t.map((x) => x.key)).toEqual(["a", "c", "d"]); expect(t[0]).toMatchObject({ session: "gym", after: "2026-12-30" });
    for (const raw of [null, {}, { next: [] }, { next: { gym: { after: "2026-12-30", tips: "nee" } } }]) expect(toSessionTips(raw)).toEqual([]);
  });
  it("laat een tip vallen zodra je die training deed, en rekent losse sets niet mee", () => {
    const tips = toSessionTips({ next: { gym: { after: "2026-12-30", tips: [tip("a")] } } }), before = [act("strength", "2026-12-28"), act("strength", "2026-12-30"), act("strength", "2027-01-01", true), act("run", "2027-01-01")];
    expect(lastSession(before, "gym", "2027-01-01")).toBe("2026-12-30"); expect(tipsForNext(tips, "gym", before, "2027-01-01")).toHaveLength(1); expect(tipsForNext(tips, "run", before, "2027-01-01")).toEqual([]);
    expect(tipsForNext(tips, "gym", [...before, act("strength", "2027-01-02")], "2027-01-02")).toEqual([]);
  });
  it("zet de rondes onder elkaar: eerst alles, daarna wat nog een keer moet", () => {
    const r = gymRounds([machine("borst", 2), machine("been", 1), machine("rug", 2)]);
    expect(r.title).toBe("Alle apparaten 1 keer, daarna 2 nog een keer"); expect(r.rounds.map((x) => [x.label, ...x.machines.map((m) => m.id)])).toEqual([["Ronde 1", "borst", "been", "rug"], ["Ronde 2", "borst", "rug"]]);
    expect(gymRounds([machine("a", 1), machine("b", 1)])).toMatchObject({ title: "Alle apparaten 1 keer", rounds: [{ label: null, machines: [{ id: "a" }, { id: "b" }] }] }); expect(gymRounds([machine("a", 3), machine("b", 2)]).title).toBe("Alle apparaten 2 keer"); expect(gymRounds([]).rounds).toEqual([]);
  });
  it("toont gelijke rondes één keer", () => {
    const at = (...times: Times[]) => gymRounds(times.map((n, i) => machine(String(i), n))), names = (r: ReturnType<typeof gymRounds>) => r.rounds.map((x) => [x.label, x.machines.length]);
    expect(at(2, 2)).toMatchObject({ title: "Alle apparaten 2 keer", rounds: [{ label: null }] }); expect(names(at(2, 2))).toEqual([[null, 2]]);
    expect(names(at(3, 2))).toEqual([["Ronde 1 en 2", 2], ["Ronde 3", 1]]); expect(names(at(3, 1))).toEqual([["Ronde 1", 2], ["Ronde 2 en 3", 1]]);
  });
  it("laat een tip weg die iets anders zegt dan het schema", () => {
    const plan = { machines: [{ name: "Leg extension", set: "8 × 81 kg" }, { name: "Chest press", set: "10 × 49 kg" }] as MachineAdvice[], run: { length: "40 min", pace: 485 } as RunPlan }, no = (ask: string, text = "") => contradicts(ask, text, plan);
    expect(no("Houd leg extension op 77 kg")).toBe(true); expect(no("Doe de leg extension met 81 kg")).toBe(false);
    expect(no("Doe je schouders na de chest press", "De chest press gaat naar 52,5 kg.")).toBe(true); expect(no("Doe je schouders na de chest press", "De chest press gaat naar 49 kg, zwaarder dan ooit. Met 47 kg ging het goed.")).toBe(false);
    expect(no("Loop je eerste kilometer in 7:30")).toBe(true); expect(no("Loop je eerste kilometer niet sneller dan 8:05", "Vorige keer begon je met 7:17.")).toBe(false); expect(no("Loop eens 50 minuten")).toBe(true); expect(no("Haal twee keer 10")).toBe(false);
  });
  it("laat rust voorgaan, met precies de dag van de app", () => {
    const no = (ask: string, from: string | null = "2027-01-04") => contradicts(ask, "", { machines: [], run: { length: "40 min", pace: 485, from } as RunPlan });
    expect(no("Neem twee dagen rust van het lopen, dus loop vanaf maandag 4 januari weer.")).toBe(false); expect(no("Loop vanaf zondag 3 januari weer.")).toBe(true); expect(no("Neem twee of drie dagen rust van het lopen.")).toBe(true);
    expect(no("Neem twee dagen rust, loop vanaf maandag 4 januari weer.", null)).toBe(true); expect(no("Ga vaker hardlopen")).toBe(true); expect(no("Doe deze week een extra loop")).toBe(true); expect(no("Loop niet vaker dan nu")).toBe(false); expect(no("Loop de eerste kilometer rustig")).toBe(false);
  });
});
