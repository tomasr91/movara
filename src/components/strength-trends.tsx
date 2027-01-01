import { strengthGroups, type Measured, type StrengthRows } from "@/lib/domain/arm-strength";
import { cn } from "@/lib/cn";
import { dateShort, dec, pct } from "@/lib/format";
import { ChartCard, Trend } from "./charts";
import { Sheet } from "./client";
import { MachineIcon } from "./machine-picture";
import { Card } from "./ui";

/** Eén oefening klein in beeld. Een tik toont het verloop. */
function Tile({ x: { t, change, fromSets }, same }: { x: Measured; same: boolean }) {
  const digits = fromSets ? 1 : 0;
  return (
    <li><Sheet title={t.name} description={`${fromSets ? "Geschat uit je sets: het" : "Het"} meeste dat je één keer kunt.${t.stalledWeeks ? ` Je beste was ${dec(t.best.value, digits)} kg op ${dateShort(t.best.date)}.` : ""}`} trigger={
      <button type="button" className="flex w-full flex-col items-center rounded-[10px] py-1 text-center hover:bg-raised"><MachineIcon slug={t.slug} className="size-11" /><span className="mt-1 text-2xs leading-tight text-fg-2">{t.name}</span>{!same && <span className="figure text-sm">{pct(change)}</span>}</button>}>
      <ChartCard className="border-0 bg-transparent p-0 shadow-none" title={`Nu ${dec(t.now, digits)} kg`} table={{ head: ["Datum", "Kracht"], rows: [...t.points].reverse().map((p) => [dateShort(p.date), `${dec(p.value, digits)} kg`]) }}><Trend data={t.points} unit="kg" color="var(--c-strength)" height={180} valueLabel="Kracht" /></ChartCard>
    </Sheet></li>
  );
}

/** Word je sterker? De oefeningen in drie groepen, tegenover ongeveer drie maanden geleden. */
export function StrengthTrends({ rows, title = "Word je sterker?" }: { rows: StrengthRows; title?: string }) {
  const g = strengthGroups(rows), groups = [{ name: "Sterker", dot: "bg-good", list: g.better }, { name: "Gelijk", dot: "bg-fg-3", list: g.same }, { name: "Minder sterk", dot: "bg-enough-low", list: g.less }].filter((x) => x.list.length);
  return (
    <Card data-testid="sterker"><h2 className="text-base">{title}</h2>
      {g.total > 0 && <p className="text-sm text-fg-2">Nu tegenover 3 maanden geleden</p>}
      <div className="mt-3 grid grid-cols-4 gap-x-1 gap-y-3">{groups.map((x) => { const half = x.list.length < 3; return <div key={x.name} data-testid="groep" className={half ? "col-span-2" : "col-span-4"}><h3 className="mb-1 flex items-center gap-2 font-medium"><span aria-hidden className={cn("size-2.5 rounded-full", x.dot)} />{x.name}<span className="figure text-fg-2">{x.list.length}</span></h3><ul className={cn("grid gap-x-1 gap-y-2", half ? "grid-cols-2" : "grid-cols-4")}>{x.list.map((m) => <Tile key={m.t.id} x={m} same={x.name === "Gelijk"} />)}</ul></div>; })}</div>
      {g.fresh.length > 0 && <p className="mt-3 text-sm text-fg-2">Nog te nieuw: {g.fresh.map((n) => n.toLowerCase()).join(", ")}.</p>}
    </Card>
  );
}
