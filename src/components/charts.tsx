"use client";
import { useRouter } from "next/navigation";
import { Table2, X } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/cn";
import { CATEGORIES, CATEGORY_LABEL, type Category } from "@/lib/domain/types";
import { clock, dateRelative, dateShort, dec, duration, km } from "@/lib/format";
import { Sheet } from "./client";
import { catVar, Dot, SportIcon } from "./icons";
import { Card } from "./ui";

/* Alleen gegevens, geen functies: grafieken krijgen hun eenheid als naam mee. */
export type Unit = "count" | "hours" | "km" | "kg" | "volume" | "pace" | "bpm" | "sets" | "reps" | "g" | "kcal" | "cm" | "min" | "ms" | "score" | "sleep";
export function fmt(v: number, u: Unit): string {
  switch (u) {
    case "count": return dec(v, 1); case "hours": return `${dec(v)} u`; case "km": return `${dec(v)} km`; case "kg": return `${dec(v)} kg`; case "volume": return `${dec(v, 0)} kg`;
    case "pace": return `${clock(v)} /km`; case "bpm": return `${dec(v, 0)} bpm`; case "sets": return `${dec(v)} sets`; case "reps": return `${dec(v, 0)} herh.`; case "g": return `${dec(v, 0)} g`; case "kcal": return `${dec(v, 0)} kcal`;
    case "cm": return `${dec(v)} cm`; case "min": return `${dec(v, 0)} min`; case "ms": return `${dec(v, 0)} ms`; case "score": return dec(v); case "sleep": return duration(v * 60);
  }
}
const tick = (v: number, u: Unit) => (u === "pace" ? clock(v) : u === "sleep" ? `${dec(v / 60)}` : v >= 10_000 ? `${dec(v / 1000, 0)}k` : dec(v, 2));
/** Ronde aswaarden rond het bereik. Tempo krijgt stappen van hele kwartieren in seconden. */
function ticks(lo: number, hi: number, u: Unit, n = 4): number[] {
  const raw = (hi - lo || Math.abs(hi) * 0.05 || 1) / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = u === "pace" ? ([5, 10, 15, 30, 60, 120, 300].find((s) => s >= raw) ?? 600) : u === "sleep" ? ([30, 60, 120, 180].find((s) => s >= raw) ?? 240) : ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw - 1e-9)! * p);
  const s = u === "count" || u === "reps" || u === "sets" || u === "bpm" ? Math.max(1, Math.ceil(step)) : step, out: number[] = [];
  for (let v = Math.floor(lo / s + 1e-9) * s; v < hi + s - 1e-9; v += s) out.push(Math.round(v * 1000) / 1000);
  return out.length < 2 ? [out[0], out[0] + s] : out;
}
const axis = { stroke: "var(--fg-3)", fontSize: 12, tickLine: false, axisLine: false } as const;

export type DrillRow = { id: string; date: string; name: string; typeName: string; category: Category; icon: string; durationS: number; distanceM: number | null };
export type Drill = { title: string; rows: DrillRow[] } | null;
export function DrillSheet({ drill, today, onClose }: { drill: Drill; today: string; onClose: () => void }) {
  return (
    <Sheet open={!!drill} onOpenChange={(o) => !o && onClose()} title={drill?.title ?? ""} description={drill ? `${drill.rows.length} ${drill.rows.length === 1 ? "activiteit" : "activiteiten"}` : undefined}>
      {drill && !drill.rows.length && <p className="py-6 text-center text-fg-2">Geen activiteiten in deze periode.</p>}
      <ul className="-mx-2">{drill?.rows.map((r) => (
        <li key={r.id}><Link href={`/activiteiten/${r.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-raised">
          <SportIcon icon={r.icon} category={r.category} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.name}</span><span className="text-sm text-fg-2">{dateRelative(r.date, today)}</span></span>
          <span className="figure text-right text-sm">{duration(r.durationS)}{r.distanceM ? <span className="block text-fg-2">{km(r.distanceM)}</span> : null}</span>
        </Link></li>))}</ul>
    </Sheet>
  );
}

export type TableData = { head: string[]; rows: (string | number)[][] };
/** Kader voor elke grafiek: titel, optioneel een cijfer, en een tabelweergave. */
export function ChartCard({ title, sub, table, children, className, value }: { title: string; sub?: string; table?: TableData; children: ReactNode; className?: string; value?: ReactNode }) {
  const [asTable, set] = useState(false);
  return (
    <Card className={className}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="leading-snug">{title}</h3>{sub && <p className="text-sm text-fg-2">{sub}</p>}{value && <p className="figure mt-1 text-2xl">{value}</p>}</div>
        {table && table.rows.length > 0 && <button type="button" onClick={() => set(!asTable)} aria-pressed={asTable} aria-label={asTable ? "Toon grafiek" : "Toon als tabel"} className="-mr-2 -mt-2 grid size-10 shrink-0 place-items-center rounded-lg text-fg-3 hover:bg-raised hover:text-fg">{asTable ? <X className="size-[18px]" /> : <Table2 className="size-[18px]" strokeWidth={1.75} />}</button>}
      </div>
      {asTable && table ? (
        <div className="max-h-80 overflow-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-fg-2">{table.head.map((h, i) => <th key={h} className={cn("whitespace-nowrap py-2 pr-3 font-medium", i > 0 && "text-right")}>{h}</th>)}</tr></thead>
          <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b last:border-0">{r.map((c, j) => <td key={j} className={cn("whitespace-nowrap py-2 pr-3", j > 0 && "text-right tabular-nums")}>{c}</td>)}</tr>)}</tbody></table></div>
      ) : children}
    </Card>
  );
}
export const NoData = ({ children = "Nog geen gegevens in deze periode." }: { children?: ReactNode }) => <div className="grid h-40 place-items-center rounded-xl bg-raised/60 px-6 text-center text-sm text-fg-2">{children}</div>;
export const Legend = ({ items }: { items: Category[] }) => <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-fg-2">{items.map((c) => <li key={c} className="inline-flex items-center gap-1.5"><Dot category={c} />{CATEGORY_LABEL[c]}</li>)}</ul>;

const Tip = ({ title, rows, hint }: { title: string; rows: { label: string; value: string; color?: string }[]; hint?: string }) => (
  <div className="rounded-[10px] border bg-card px-3 py-2 text-sm shadow-[0_4px_16px_rgb(0_0_0/0.12)]">
    <p className="mb-1 font-medium">{title}</p>
    {rows.map((r) => <p key={r.label} className="flex items-center gap-2 text-fg-2">{r.color && <span className="size-2.5 rounded-[3px]" style={{ background: r.color }} />}<span>{r.label}</span><span className="figure ml-auto pl-3 text-fg">{r.value}</span></p>)}
    {hint && <p className="mt-1 text-2xs text-fg-3">{hint}</p>}
  </div>
);

type StackPoint = { key: string; label: string; long: string; total: number } & Partial<Record<Category, number>>;
/** Gestapelde staven per sport. Klikken opent de onderliggende activiteiten. */
export function SportBars({ data, unit, drill, today, height = 220 }: { data: StackPoint[]; unit: Unit; drill?: (DrillRow & { bucket: string })[]; today: string; height?: number }) {
  const [open, setOpen] = useState<Drill>(null), used = CATEGORIES.filter((c) => data.some((d) => (d[c] ?? 0) > 0));
  if (!used.length) return <NoData />;
  const pick = (i: number | string | null | undefined) => { const p = data[Number(i)]; if (p && drill && i !== null && i !== undefined) setOpen({ title: p.long, rows: drill.filter((r) => r.bucket === p.key) }); };
  return (
    <>
      <div style={{ height }} role="img" aria-label={`Staafdiagram met ${data.length} periodes. Gebruik de tabelweergave voor alle waarden.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
          <BarChart data={data} margin={{ top: 4, right: 0, left: -18, bottom: 0 }} onClick={(e) => pick(e?.activeTooltipIndex)} className={drill ? "cursor-pointer" : ""} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--grid)" /><XAxis dataKey="label" {...axis} minTickGap={14} /><YAxis {...axis} width={48} tickFormatter={(v) => tick(v, unit)} allowDecimals={unit !== "count"} />
            <Tooltip cursor={{ fill: "var(--raised)" }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload as StackPoint | undefined; return active && p ? <Tip title={p.long} rows={[...used.filter((c) => (p[c] ?? 0) > 0).map((c) => ({ label: CATEGORY_LABEL[c], value: fmt(p[c]!, unit), color: catVar(c) })), ...(used.length > 1 ? [{ label: "Totaal", value: fmt(p.total, unit) }] : [])]} hint={drill && p.total ? "Tik voor de activiteiten" : undefined} /> : null; }} />
            {used.map((c) => <Bar key={c} dataKey={c} stackId="a" fill={catVar(c)} maxBarSize={24} stroke="var(--card)" strokeWidth={2} radius={3} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {used.length > 1 && <Legend items={used} />}
      <DrillSheet drill={open} today={today} onClose={() => setOpen(null)} />
    </>
  );
}

/** Enkele reeks staven, met optioneel een doellijn. */
export function SimpleBars({ data, unit, color = "var(--accent)", target, height = 200 }: { data: { key: string; label: string; long: string; value: number }[]; unit: Unit; color?: string; target?: { value: number; label: string }; height?: number }) {
  if (!data.some((d) => d.value > 0)) return <NoData />;
  const yt = ticks(0, Math.max(...data.map((d) => d.value), target?.value ?? 0), unit);
  return (
    <div style={{ height }} role="img" aria-label="Staafdiagram. Gebruik de tabelweergave voor alle waarden.">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
        <BarChart data={data} margin={{ top: 16, right: 0, left: -12, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--grid)" /><XAxis dataKey="label" {...axis} minTickGap={14} /><YAxis {...axis} width={48} tickFormatter={(v) => tick(v, unit)} ticks={yt} domain={[0, yt.at(-1)!]} />
          <Tooltip cursor={{ fill: "var(--raised)" }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload; return active && p ? <Tip title={p.long} rows={[{ label: "Waarde", value: fmt(p.value, unit), color }, ...(target ? [{ label: target.label, value: fmt(target.value, unit) }] : [])]} /> : null; }} />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          {target && <ReferenceLine y={target.value} stroke="var(--fg-2)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `${target.label} ${fmt(target.value, unit)}`, position: "insideTopRight", fill: "var(--fg-2)", fontSize: 12, dy: -18 }} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type TrendPoint = { date: string; value: number; raw?: number | null; id?: string };
/** Trendlijn. `raw` toont losse metingen als punten achter het gemiddelde. */
export function Trend({ data, unit, color = "var(--accent)", target, reversed, height = 220, valueLabel = "Waarde", rawLabel = "Meting", href }: { data: TrendPoint[]; unit: Unit; color?: string; target?: { value: number; label: string }; reversed?: boolean; height?: number; valueLabel?: string; rawLabel?: string; href?: string }) {
  const router = useRouter();
  if (data.length < 2) return <NoData>{data.length ? "Nog één meting erbij en je ziet hier een trend." : undefined}</NoData>;
  const pts = data.map((d) => ({ ...d, t: Date.parse(d.date) })), all = [...pts.flatMap((p) => [p.value, ...(p.raw != null ? [p.raw] : [])]), ...(target ? [target.value] : [])];
  const lo = Math.min(...all), hi = Math.max(...all), yt = ticks(lo, hi, unit), dots = pts.length <= 40 && !pts.some((p) => p.raw != null);
  const go = (i: number | string | null | undefined) => { const p = pts[Number(i)]; if (href && p?.id && i != null) router.push(`${href}${p.id}`); };
  return (
    <div style={{ height }} role="img" aria-label={`Lijngrafiek met ${pts.length} metingen. Gebruik de tabelweergave voor alle waarden.`}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
        <ComposedChart data={pts} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} onClick={(e) => go(e?.activeTooltipIndex)} className={href ? "cursor-pointer" : ""}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} {...axis} minTickGap={36} tickFormatter={(t) => dateShort(new Date(t).toISOString().slice(0, 10))} />
          <YAxis {...axis} width={52} reversed={reversed} domain={[yt[0], yt.at(-1)!]} ticks={yt} tickFormatter={(v) => tick(unit === "pace" ? Math.round(v) : v, unit)} />
          <Tooltip cursor={{ stroke: "var(--line-strong)" }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload; return active && p ? <Tip title={dateShort(p.date)} rows={[{ label: valueLabel, value: fmt(p.value, unit), color }, ...(p.raw != null ? [{ label: rawLabel, value: fmt(p.raw, unit) }] : [])]} hint={href && p.id ? "Tik om te openen" : undefined} /> : null; }} />
          {pts.some((p) => p.raw != null) && <Line dataKey="raw" stroke="none" dot={{ r: 2, fill: "var(--fg-3)", stroke: "none", opacity: 0.55 }} activeDot={false} isAnimationActive={false} />}
          {!reversed && <Area dataKey="value" stroke="none" fill={color} fillOpacity={0.08} baseValue={yt[0]} isAnimationActive={false} activeDot={false} />}
          <Line dataKey="value" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dot={dots ? { r: 3.5, fill: color, stroke: "var(--card)", strokeWidth: 2 } : false} activeDot={{ r: 5, fill: color, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
          {target && <ReferenceLine y={target.value} stroke="var(--fg-2)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `${target.label} ${fmt(target.value, unit)}`, position: "insideTopLeft", fill: "var(--fg-2)", fontSize: 12 }} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Sportverdeling: gerangschikte balken met één getal per rij. */
export function ShareList({ items, today }: { items: { id: string; name: string; category: Category; count: number; rows: DrillRow[] }[]; today: string }) {
  const [open, setOpen] = useState<Drill>(null), total = items.reduce((n, i) => n + i.count, 0), max = Math.max(1, ...items.map((i) => i.count));
  if (!total) return <NoData />;
  return (
    <>
      <ul className="-mx-2 space-y-0.5">{items.map((i) => (
        <li key={i.id}><button type="button" onClick={() => setOpen({ title: i.name, rows: i.rows })} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-1.5 text-left hover:bg-raised">
          <span className="truncate">{i.name}</span><span className="figure text-sm">{i.count}<span className="ml-2 inline-block w-9 text-right font-normal text-fg-2">{Math.round((i.count / total) * 100)}%</span></span>
          <span className="col-span-2 h-2 overflow-hidden rounded-[3px] bg-track"><span className="block h-full rounded-r-[3px]" style={{ width: `${(i.count / max) * 100}%`, background: catVar(i.category) }} /></span>
        </button></li>))}</ul>
      <DrillSheet drill={open} today={today} onClose={() => setOpen(null)} />
    </>
  );
}

export function Sparkline({ values, color = "var(--fg-3)", reversed, className }: { values: number[]; color?: string; reversed?: boolean; className?: string }) {
  if (values.length < 2) return <span className={className} />;
  const lo = Math.min(...values), hi = Math.max(...values), r = hi - lo || 1, pts = values.map((v, i) => { const y = (v - lo) / r; return [2 + (i / (values.length - 1)) * 92, 3 + (reversed ? y : 1 - y) * 22]; });
  return <svg viewBox="0 0 98 28" className={cn("h-7 w-[98px]", className)} aria-hidden><polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r="3" fill={color} /></svg>;
}
