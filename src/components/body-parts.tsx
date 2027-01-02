import { Check, ChevronRight } from "lucide-react";
import { useState } from "react";
import Link from "~/link";
import app from "$app/app.config";
import { cn } from "@/lib/cn";
import type { BodyAimId } from "@/lib/domain/aims";
import type { BodyGoal, BodyRow, DayValue } from "@/lib/domain/body";
import { dateShort } from "@/lib/format";
import { ChartCard, fmt, Trend, type Unit } from "./charts";
import { Choice } from "./client";
import { Card } from "./ui";

const PART: Record<BodyAimId, { name: string; unit: Unit; digits: number; color: string }> = {
  // Het doel telt op het gemiddelde, want één weging schommelt te veel.
  weight: { name: "Gemiddeld gewicht", unit: "kg", digits: 1, color: "var(--c-run)" },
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
/** Waar je nu staat, met de weg naar je eerstvolgende tussendoel. */
export function GoalTrack({ g, small, bare, today }: { g: BodyGoal; small?: boolean; /** Alleen de balk, als het cijfer er al boven staat. */ bare?: boolean; today: string }) {
  const p = PART[g.id], at = (g.share ?? 0) * 100, text = (n: number) => value(n, p.unit, p.digits), last = g.next === g.target;
  return (
    <span className="block">
      {!bare && <span className="flex items-baseline justify-between gap-2"><span className={small ? "text-[13px] text-fg-2" : "font-medium"}>{p.name}</span><span className={cn("figure whitespace-nowrap", small ? "text-sm" : "text-lg")}>{text(g.now)}</span></span>}
      <span role="img" aria-label={g.share === null ? "Nog geen beginpunt" : `${Math.round(at)}% van de weg naar je ${last ? "doel" : "tussendoel"}`} className={cn("relative block rounded-full bg-track", small ? (bare ? "mb-1.5 h-1.5" : "my-1.5 h-1.5") : "my-2 h-2")}>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `max(${at}%, ${small ? 6 : 8}px)`, background: g.reached ? "var(--good)" : p.color }} />
      </span>
      <span className="flex justify-between gap-2 whitespace-nowrap text-2xs text-fg-2">{g.reached ? <span className="ml-auto text-good">Gehaald</span> : <><span>{g.date && `Doel ${planned(g.date, today)}`}</span><span className={small ? undefined : "font-medium text-fg"}>{last ? `doel ${text(g.target)}` : text(g.next)}</span></>}</span>
    </span>
  );
}
/** Je eerstvolgende tussendoel voor spier en vet, naast elkaar. Een tik opent alle stappen en je einddoel. */
export const BodyGoals = ({ goals, today }: { goals: BodyGoal[]; today: string }) => (
  <Link href="/analyse?deel=doelen" data-testid="lichaamsdoel" className="mb-3 block rounded-2xl border bg-card p-4 transition-colors duration-150 hover:bg-raised">
    <span className="mb-3 flex items-center justify-between"><h3 className="leading-snug">{app.bodyTitle}</h3><ChevronRight aria-hidden className="-mr-1 size-4 text-fg-3" strokeWidth={1.75} /></span>
    <span className={cn("grid gap-6", goals.length > 1 && "grid-cols-2")}>{goals.map((g) => <GoalTrack key={g.id} g={g} today={today} />)}</span>
  </Link>
);
/** Alle stappen per doel, met de datum erbij. De laatste stap is je einddoel. */
export const GoalSteps = ({ goals, today }: { goals: BodyGoal[]; today: string }) => (
  <div className="space-y-3">
    {goals.map((g) => { const p = PART[g.id], text = (n: number) => value(n, p.unit, p.digits); return (
      <Card key={g.id} data-testid="stappen"><div className="mb-2"><div className="flex items-baseline justify-between"><h2 className="text-base">{p.name}</h2><span className="text-sm text-fg-2">Nu <span className="figure font-medium text-fg">{text(g.now)}</span></span></div>{g.id === "weight" && g.start !== null && <p className="text-sm text-fg-2">{text(Math.abs(g.target - g.start))} {g.target < g.start ? "vet eraf" : "erbij"}, vanaf {text(g.start)}</p>}</div>
        <ul>{g.steps.map((x) => { const next = !g.reached && x.value === g.next; return (
          <li key={x.value} className={cn("flex min-h-9 items-center gap-3", !next && !x.reached && x.value !== g.target && "text-fg-2")}>
            {x.reached ? <Check role="img" aria-label="Gehaald" strokeWidth={2.5} className="size-3 shrink-0 text-good" /> : <span aria-hidden className="size-3 shrink-0 rounded-full border-2" style={{ borderColor: next ? p.color : "var(--track)", background: next ? p.color : undefined }} />}
            <span className="flex-1">{planned(x.date, today)}{x.value === g.target ? <span className="text-sm text-fg-2"> einddoel</span> : next && <span className="text-sm text-fg-2"> eerstvolgende</span>}</span><span className={cn("figure", (next || x.value === g.target) && "font-medium")}>{text(x.value)}</span>
          </li>); })}</ul></Card>); })}
    <p className="px-1 text-sm text-fg-2">Een stap is gehaald als het gemiddelde van minstens 3 metingen in 2 weken erop zit. De datums schuiven mee als je sneller of langzamer gaat.</p>
  </div>
);
