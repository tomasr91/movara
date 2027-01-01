import { useState } from "react";
import { cn } from "@/lib/cn";
import type { BodyAim } from "@/lib/domain/aims";
import type { BodyGoal, BodyPart, BodyRow, DayValue } from "@/lib/domain/body";
import { dateShort, dec } from "@/lib/format";
import { ChartCard, fmt, Trend, type Unit } from "./charts";
import { Choice } from "./client";
import { Card } from "./ui";

const PART: Record<BodyPart, { name: string; unit: Unit; digits: number; about: string; color?: string }> = {
  muscle: { name: "Spier", unit: "kg", digits: 1, about: "Alles behalve vet en bot, dus ook water en organen", color: "var(--c-strength)" },
  fat: { name: "Vet", unit: "%", digits: 1, about: "Deel van je gewicht dat vet is", color: "var(--c-ride)" },
  bone: { name: "Bot", unit: "kg", digits: 1, about: "Gewicht van je botten", color: "var(--fg-3)" },
  water: { name: "Water", unit: "%", digits: 1, about: "Deel van je gewicht dat water is" },
  bmr: { name: "Rustverbranding", unit: "kcal", digits: 0, about: "Wat je lichaam per dag verbruikt als je niets doet" },
};
const sign = (v: number, digits: number) => { const r = dec(Math.abs(v), digits); return r === "0" ? "gelijk" : `${v > 0 ? "+" : "−"}${r}`; };
type Points = (DayValue & { raw: number })[];
const value = (n: number, unit: Unit, digits: number) => fmt(Number(n.toFixed(digits)), unit);
const tableOf = (points: Points, unit: Unit, digits: number) => ({ head: ["Datum", "Meting", "Gemiddeld"], rows: [...points].reverse().map((x) => [dateShort(x.date), value(x.raw, unit, digits), value(x.value, unit, digits)]) });

/** Het verloop van je gewicht, je spier of je vet. De knoppen staan er zodra de weegschaal meer geeft dan gewicht. */
export function BodyChart({ weight, rows, aim }: { weight: Points; rows: BodyRow[]; aim: BodyAim }) {
  const [pick, setPick] = useState<"weight" | "muscle" | "fat">("weight"), extra = (["muscle", "fat"] as const).flatMap((id) => rows.find((r) => r.id === id) ?? []), row = extra.find((r) => r.id === pick);
  const p = row ? PART[row.id] : { name: "Gewicht", unit: "kg" as Unit, digits: 1 }, points = row?.points ?? weight, now = row?.now ?? weight.at(-1)?.raw, target = pick === "weight" ? null : aim[pick];
  return (
    <div data-testid="verloop">
      {extra.length > 0 && <Choice label="Verloop van" className="mb-3" value={row ? pick : "weight"} onChange={setPick} options={[{ value: "weight", label: "Gewicht" }, ...extra.map((r) => ({ value: r.id as "muscle" | "fat", label: PART[r.id].name }))]} />}
      <ChartCard title={p.name} sub="De lijn is het gemiddelde over 7 dagen" value={now === undefined ? undefined : value(now, p.unit, p.digits)} table={tableOf(points, p.unit, p.digits)}><Trend key={pick} data={points} unit={p.unit} target={target === null ? undefined : { value: target, label: "Doel" }} valueLabel="Gemiddeld" height={200} /></ChartCard>
    </div>
  );
}
/** Eén doel: waar je nu staat, met eronder de weg van je begin naar je doel. In de tegel op Analyse staat het begin er niet bij. */
export function GoalTrack({ g, small }: { g: BodyGoal; small?: boolean }) {
  const p = PART[g.id], at = (g.share ?? 0) * 100, text = (n: number) => value(n, p.unit, p.digits);
  return (
    <span className="block">
      <span className="flex items-baseline justify-between gap-2"><span className={small ? "text-[13px] text-fg-2" : "font-medium"}>{p.name}</span><span className={cn("figure whitespace-nowrap", small ? "text-sm" : "text-lg")}>{text(g.now)}</span></span>
      <span role="img" aria-label={g.share === null ? "Nog geen beginpunt" : `${Math.round(at)}% van de weg naar je doel`} className={cn("relative block rounded-full bg-track", small ? "my-1.5 h-1.5" : "my-2 h-2")}>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `max(${at}%, ${small ? 6 : 8}px)`, background: g.reached ? "var(--good)" : p.color }} />
      </span>
      <span className="flex justify-between text-2xs text-fg-2"><span>{!small && g.start !== null && `begin ${text(g.start)}`}</span><span className={g.reached ? "text-good" : undefined}>{g.reached ? "Gehaald" : `doel ${text(g.target)}`}</span></span>
    </span>
  );
}
/** Hoe ver je bent met spier en vet, naast elkaar. */
export function BodyGoals({ goals }: { goals: BodyGoal[] }) {
  return (
    <Card className="mb-3" data-testid="lichaamsdoel">
      <h3 className="mb-3 leading-snug">Op weg naar je doel</h3>
      <ul className={cn("grid gap-6", goals.length > 1 && "grid-cols-2")}>{goals.map((g) => <li key={g.id} className="min-w-0"><GoalTrack g={g} /></li>)}</ul>
    </Card>
  );
}
type Split = { muscle: number; fat: number; bone: number };

/** Waar je gewicht uit bestaat, als één balk, met daaronder wat de weegschaal schat. Een tik toont het verloop. */
export function BodyParts({ rows, split, day }: { rows: BodyRow[]; split: Split | null; day: string }) {
  const [open, setOpen] = useState<BodyPart | null>(null), total = split ? split.muscle + split.fat + split.bone : 1;
  return (
    <Card className="mt-3" data-testid="samenstelling">
      <h3 className="leading-snug">Samenstelling</h3><p className="mb-3 text-sm text-fg-2">Schatting van je weegschaal, {day.toLowerCase()}</p>
      {split && <div role="img" aria-label={`Spier ${dec(split.muscle)} kg, vet ${dec(split.fat)} kg, bot ${dec(split.bone)} kg`} className="mb-3 flex h-9 gap-0.5 overflow-hidden rounded-[8px]">{(["muscle", "fat", "bone"] as const).map((k) => <span key={k} style={{ width: `${(split[k] / total) * 100}%`, background: PART[k].color }} />)}</div>}
      <ul>{rows.map((r) => { const p = PART[r.id], on = open === r.id; return (
        <li key={r.id}>
          <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : r.id)} className="-mx-2 grid min-h-11 w-[calc(100%+1rem)] grid-cols-[1fr_auto_6rem] items-center gap-3 rounded-[10px] px-2 text-left hover:bg-raised">
            <span className="flex items-center gap-2 font-medium">{split && <span aria-hidden className={cn("size-2.5 rounded-[3px]", !p.color && "invisible")} style={{ background: p.color }} />}{p.name}</span>
            <span className="text-2xs text-fg-2">{r.change && `${sign(r.change.value, p.digits)} in ${Math.round(r.change.days / 7)} weken`}</span>
            <span className="figure whitespace-nowrap text-right">{fmt(Number(r.now.toFixed(p.digits)), p.unit)}</span>
          </button>
          {on && <ChartCard className="mb-3 border-0 bg-transparent p-0 pt-2 shadow-none" title="Verloop" sub={p.about} table={tableOf(r.points, p.unit, p.digits)}><Trend data={r.points} unit={p.unit} valueLabel="Gemiddeld" height={170} /></ChartCard>}
        </li>); })}</ul>
    </Card>
  );
}
