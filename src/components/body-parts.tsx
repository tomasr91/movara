"use client";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { BodyPart, BodyRow } from "@/lib/domain/body";
import { dateShort, dec } from "@/lib/format";
import { ChartCard, fmt, Trend, type Unit } from "./charts";
import { Card } from "./ui";

const PART: Record<BodyPart, { name: string; unit: Unit; digits: number; about: string; color?: string }> = {
  muscle: { name: "Spier", unit: "kg", digits: 1, about: "Alles behalve vet en bot, dus ook water en organen", color: "var(--c-strength)" },
  fat: { name: "Vet", unit: "%", digits: 1, about: "Deel van je gewicht dat vet is", color: "var(--c-ride)" },
  bone: { name: "Bot", unit: "kg", digits: 1, about: "Gewicht van je botten", color: "var(--fg-3)" },
  water: { name: "Water", unit: "%", digits: 1, about: "Deel van je gewicht dat water is" },
  bmr: { name: "Rustverbranding", unit: "kcal", digits: 0, about: "Wat je lichaam per dag verbruikt als je niets doet" },
};
const sign = (v: number, digits: number) => { const r = dec(Math.abs(v), digits); return r === "0" ? "gelijk" : `${v > 0 ? "+" : "−"}${r}`; };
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
          {on && <ChartCard className="mb-3 border-0 bg-transparent p-0 pt-2 shadow-none" title="Verloop" sub={p.about} table={{ head: ["Datum", "Meting", "Gemiddeld"], rows: [...r.points].reverse().map((x) => [dateShort(x.date), fmt(Number(x.raw.toFixed(p.digits)), p.unit), fmt(Number(x.value.toFixed(p.digits)), p.unit)]) }}><Trend data={r.points} unit={p.unit} valueLabel="Gemiddeld" height={170} /></ChartCard>}
        </li>); })}</ul>
    </Card>
  );
}
