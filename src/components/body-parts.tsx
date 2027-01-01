import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { BodyGoal, BodyPart, BodyRow, DayValue } from "@/lib/domain/body";
import { dateShort } from "@/lib/format";
import { ChartCard, fmt, Trend, type Unit } from "./charts";
import { Choice } from "./client";
import { Card } from "./ui";

const PART: Record<BodyPart, { name: string; unit: Unit; digits: number; color: string }> = {
  muscle: { name: "Spier", unit: "kg", digits: 1, color: "var(--c-strength)" },
  fat: { name: "Vet", unit: "%", digits: 1, color: "var(--c-ride)" },
};
type Points = (DayValue & { raw: number })[];
const value = (n: number, unit: Unit, digits: number) => fmt(Number(n.toFixed(digits)), unit);
const tableOf = (points: Points, unit: Unit, digits: number) => ({ head: ["Datum", "Meting", "Gemiddeld"], rows: [...points].reverse().map((x) => [dateShort(x.date), value(x.raw, unit, digits), value(x.value, unit, digits)]) });

/** Het verloop van je gewicht, je spier of je vet. De knoppen staan er zodra de weegschaal meer geeft dan gewicht. */
export function BodyChart({ weight, rows, goals }: { weight: Points; rows: BodyRow[]; goals: BodyGoal[] }) {
  const [pick, setPick] = useState<"weight" | "muscle" | "fat">("weight"), extra = (["muscle", "fat"] as const).flatMap((id) => rows.find((r) => r.id === id) ?? []), row = extra.find((r) => r.id === pick);
  const p = row ? PART[row.id] : { name: "Gewicht", unit: "kg" as Unit, digits: 1 }, points = row?.points ?? weight, now = row?.now ?? weight.at(-1)?.raw, target = goals.find((g) => g.id === pick)?.next;
  return (
    <div data-testid="verloop">
      {extra.length > 0 && <Choice label="Verloop van" className="mb-3" value={row ? pick : "weight"} onChange={setPick} options={[{ value: "weight", label: "Gewicht" }, ...extra.map((r) => ({ value: r.id as "muscle" | "fat", label: PART[r.id].name }))]} />}
      <ChartCard title={p.name} sub="De lijn is het gemiddelde over 7 dagen" value={now === undefined ? undefined : value(now, p.unit, p.digits)} table={tableOf(points, p.unit, p.digits)}><Trend key={pick} data={points} unit={p.unit} target={target === undefined ? undefined : { value: target, label: "Doel" }} valueLabel="Gemiddeld" height={200} /></ChartCard>
    </div>
  );
}
const planned = (date: string, today: string) => `${dateShort(date)}${date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`}`;
/** Waar je nu staat, met de weg naar je eerstvolgende tussendoel. Je einddoel staat er klein bij. */
export function GoalTrack({ g, small, today }: { g: BodyGoal; small?: boolean; today: string }) {
  const p = PART[g.id], at = (g.share ?? 0) * 100, text = (n: number) => value(n, p.unit, p.digits), last = g.next === g.target;
  return (
    <span className="block">
      <span className="flex items-baseline justify-between gap-2"><span className={small ? "text-[13px] text-fg-2" : "font-medium"}>{p.name}</span><span className={cn("figure whitespace-nowrap", small ? "text-sm" : "text-lg")}>{text(g.now)}</span></span>
      <span role="img" aria-label={g.share === null ? "Nog geen beginpunt" : `${Math.round(at)}% van de weg naar je ${last ? "doel" : "tussendoel"}`} className={cn("relative block rounded-full bg-track", small ? "my-1.5 h-1.5" : "my-2 h-2")}>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `max(${at}%, ${small ? 6 : 8}px)`, background: g.reached ? "var(--good)" : p.color }} />
      </span>
      <span className="flex justify-between gap-2 whitespace-nowrap text-2xs text-fg-2">{g.reached ? <span className="ml-auto text-good">Gehaald</span> : <><span>{g.date && `Doel ${planned(g.date, today)}`}</span><span className={small ? undefined : "font-medium text-fg"}>{last ? `doel ${text(g.target)}` : text(g.next)}</span></>}</span>
      {!small && !last && <span className="flex justify-between gap-2 text-2xs text-fg-3"><span>Einddoel</span><span>{text(g.target)}</span></span>}
    </span>
  );
}
/** Je eerstvolgende tussendoel voor spier en vet, naast elkaar. Alle stappen staan achter een tik. */
export function BodyGoals({ goals, today }: { goals: BodyGoal[]; today: string }) {
  const two = goals.length > 1 && "grid-cols-2";
  return (
    <Card className={cn("mb-3", goals.some((g) => g.steps.length > 1) && "pb-0 sm:pb-0")} data-testid="lichaamsdoel">
      <h3 className="mb-3 leading-snug">Op weg naar je doel</h3>
      <ul className={cn("grid gap-6", two)}>{goals.map((g) => <li key={g.id} className="min-w-0"><GoalTrack g={g} today={today} /></li>)}</ul>
      {goals.some((g) => g.steps.length > 1) && <details className="group mt-3 border-t text-sm">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-fg-2 [&::-webkit-details-marker]:hidden"><span className="flex-1">Alle tussendoelen</span><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
        <div className={cn("grid gap-6 pb-3", two)}>{goals.map((g) => <div key={g.id}><p className="mb-1 font-medium">{PART[g.id].name}</p>
          <ul>{g.steps.map((x) => <li key={x.value} className={cn("flex min-h-8 items-center justify-between gap-2 whitespace-nowrap", x.value !== g.next && !x.reached && "text-fg-2")}><span className="flex items-center gap-1">{x.reached && <Check role="img" aria-label="Gehaald" strokeWidth={2.25} className="size-3.5 text-good" />}{planned(x.date, today)}</span><span className="figure">{value(x.value, PART[g.id].unit, PART[g.id].digits)}</span></li>)}</ul></div>)}</div>
        <p className="pb-4 text-2xs text-fg-2">Een stap is gehaald als het gemiddelde van minstens 3 metingen in 2 weken erop zit. De datums schuiven mee als je sneller of langzamer gaat.</p>
      </details>}
    </Card>
  );
}
