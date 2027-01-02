import { useRouter } from "~/navigation";
import { Table2, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/cn";
import { clock, dateShort, dec, monthShort } from "@/lib/format";
import { addMonths, diffDays, monthStart } from "@/lib/domain/dates";
import { PLACES, type WeekMix } from "@/lib/domain/activity-stats";
import { PLACE_COLOR, PLACE_LABEL } from "./icons";
import { Card } from "./ui";

/* Alleen gegevens, geen functies: grafieken krijgen hun eenheid als naam mee. */
export type Unit = "count" | "hours" | "km" | "kg" | "volume" | "pace" | "bpm" | "sets" | "reps" | "g" | "kcal" | "cm" | "min" | "ms" | "score" | "%" | "kmh";
export function fmt(v: number, u: Unit): string {
  if (u === "%") return `${dec(v)}%`;
  if (u === "kmh") return `${dec(v)} km/u`;
  switch (u) {
    case "count": return dec(v, 1); case "hours": return `${dec(v)} u`; case "km": return `${dec(v)} km`; case "kg": return `${dec(v)} kg`; case "volume": return `${dec(v, 0)} kg`;
    case "pace": return `${clock(v)} /km`; case "bpm": return `${dec(v, 0)} bpm`; case "sets": return `${dec(v)} sets`; case "reps": return `${dec(v, 0)} herh.`; case "g": return `${dec(v, 0)} g`; case "kcal": return `${dec(v, 0)} kcal`;
    case "cm": return `${dec(v)} cm`; case "min": return `${dec(v, 0)} min`; case "ms": return `${dec(v, 0)} ms`; case "score": return dec(v);
  }
}
const tick = (v: number, u: Unit) => (u === "pace" ? clock(v) : v >= 10_000 ? `${dec(v / 1000, 0)}k` : dec(v, 2));
/** Ronde aswaarden rond het bereik. Tempo krijgt stappen van hele kwartieren in seconden. */
function ticks(lo: number, hi: number, u: Unit, n = 4): number[] {
  const raw = (hi - lo || Math.abs(hi) * 0.05 || 1) / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = u === "pace" ? ([5, 10, 15, 30, 60, 120, 300].find((s) => s >= raw) ?? 600) : ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw - 1e-9)! * p);
  const s = u === "count" || u === "reps" || u === "sets" || u === "bpm" ? Math.max(1, Math.ceil(step)) : step, out: number[] = [];
  for (let v = Math.floor(lo / s + 1e-9) * s; v < hi + s - 1e-9; v += s) out.push(Math.round(v * 1000) / 1000);
  return out.length < 2 ? [out[0], out[0] + s] : out;
}
const axis = { stroke: "var(--fg-3)", fontSize: 12, tickLine: false, axisLine: false } as const;

type TableData = { head: string[]; rows: (string | number)[][] };
/** Kader voor elke grafiek: titel, optioneel een cijfer, en een tabelweergave. */
export function ChartCard({ title, sub, table, children, className, value, action, tight }: { /** Knoppen naast de tabelknop. */ action?: ReactNode; /** Minder ruimte onder de kop. */ tight?: boolean; title: string; sub?: string; table?: TableData; children: ReactNode; className?: string; value?: ReactNode }) {
  const [asTable, set] = useState(false);
  return (
    <Card className={className}>
      <div className={cn("flex items-start justify-between gap-3", tight ? "mb-1" : "mb-4")}>
        <div className="min-w-0"><h3 className="leading-snug">{title}</h3>{sub && <p className="text-sm text-fg-2">{sub}</p>}{value && <p className="figure mt-1 text-2xl">{value}</p>}</div>
        <div className="-mr-2 -mt-2 flex shrink-0">{action}{table && table.rows.length > 0 && <button type="button" onClick={() => set(!asTable)} aria-pressed={asTable} aria-label={asTable ? "Toon grafiek" : "Toon als tabel"} className="grid size-10 shrink-0 place-items-center rounded-lg text-fg-3 hover:bg-raised hover:text-fg">{asTable ? <X className="size-[18px]" /> : <Table2 className="size-[18px]" strokeWidth={1.75} />}</button>}</div>
      </div>
      {asTable && table ? (
        <div className="max-h-80 overflow-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-fg-2">{table.head.map((h, i) => <th key={h} className={cn("whitespace-nowrap py-2 pr-3 font-medium", i > 0 && "text-right")}>{h}</th>)}</tr></thead>
          <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b last:border-0">{r.map((c, j) => <td key={j} className={cn("whitespace-nowrap py-2 pr-3", j > 0 && "text-right tabular-nums")}>{c}</td>)}</tr>)}</tbody></table></div>
      ) : children}
    </Card>
  );
}
const NoData = ({ children = "Nog geen gegevens in deze periode." }: { children?: ReactNode }) => <div className="grid h-40 place-items-center rounded-xl bg-raised/60 px-6 text-center text-sm text-fg-2">{children}</div>;

const Tip = ({ title, rows, hint }: { title: string; rows: { label: string; value: string; color?: string }[]; hint?: string }) => (
  <div className="rounded-[10px] border bg-card px-3 py-2 text-sm shadow-[0_4px_16px_rgb(0_0_0/0.12)]">
    <p className="mb-1 font-medium">{title}</p>
    {rows.map((r) => <p key={r.label} className="flex items-center gap-2 text-fg-2">{r.color && <span className="size-2.5 rounded-[3px]" style={{ background: r.color }} />}<span>{r.label}</span><span className="figure ml-auto pl-3 text-fg">{r.value}</span></p>)}
    {hint && <p className="mt-1 text-2xs text-fg-3">{hint}</p>}
  </div>
);

/** Sportmomenten per week, gestapeld naar waar je was. */
export function MixBars({ data, height = 190, legend = true }: { data: ({ label: string; long: string } & WeekMix)[]; height?: number; /** Uit als dezelfde kleuren vlak erboven al uitgelegd staan. */ legend?: boolean }) {
  const split = useId();
  if (!data.some((d) => d.total > 0)) return <NoData />;
  const yt = ticks(0, Math.max(...data.map((d) => d.total)), "count"), used = PLACES.filter((p) => data.some((d) => d[p] > 0));
  return (
    <>
      <div style={{ height }} role="img" aria-label={`Staafdiagram met ${data.length} maanden. Gebruik de tabelweergave voor alle waarden.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
          <BarChart data={data} margin={{ top: 4, right: 0, left: -18, bottom: 0 }} barCategoryGap="22%">
            <defs><linearGradient id={split}><stop offset="50%" stopColor={PLACE_COLOR.gym} /><stop offset="50%" stopColor={PLACE_COLOR.cardio} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--grid)" /><XAxis dataKey="label" {...axis} interval={0} /><YAxis {...axis} width={48} ticks={yt} domain={[0, yt.at(-1)!]} tickFormatter={(v) => tick(v, "count")} />
            <Tooltip cursor={{ fill: "var(--raised)" }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload as (typeof data)[number] | undefined; return active && p?.total ? <Tip title={p.long} rows={[...used.filter((k) => p[k] > 0).map((k) => ({ label: PLACE_LABEL[k], value: fmt(p[k], "count"), color: PLACE_COLOR[k] })), { label: "Totaal", value: fmt(p.total, "count") }]} hint="gemiddeld per week" /> : null; }} />
            {used.map((k) => <Bar key={k} dataKey={k} stackId="a" fill={k === "gymCardio" ? `url(#${split})` : PLACE_COLOR[k]} maxBarSize={28} stroke="var(--card)" strokeWidth={2} radius={3} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {legend && <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-fg-2">{used.map((k) => <li key={k} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: PLACE_COLOR[k] }} />{PLACE_LABEL[k]}</li>)}</ul>}
    </>
  );
}

/** Enkele reeks staven, met optioneel een doellijn. */
export function SimpleBars({ data, unit, color = "var(--fg-2)", target, height = 200 }: { data: { key: string; label: string; long: string; value: number; /** Eigen kleur voor deze staaf. */ color?: string }[]; unit: Unit; color?: string; target?: { value: number; label: string }; height?: number }) {
  if (!data.some((d) => d.value > 0)) return <NoData />;
  const yt = ticks(0, Math.max(...data.map((d) => d.value), target?.value ?? 0), unit), left = !!target && data.slice(-3).some((d) => d.value >= target.value) && data[0].value < target.value;
  return (
    <div style={{ height }} role="img" aria-label="Staafdiagram. Gebruik de tabelweergave voor alle waarden.">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
        <BarChart data={data} margin={{ top: 16, right: 0, left: -12, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--grid)" /><XAxis dataKey="label" {...axis} minTickGap={14} {...(data.some((d) => !d.label) && { interval: 0 })} /><YAxis {...axis} width={48} tickFormatter={(v) => tick(v, unit)} ticks={yt} domain={[0, yt.at(-1)!]} />
          <Tooltip cursor={{ fill: "var(--raised)" }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload; return active && p ? <Tip title={p.long} rows={[{ label: "Waarde", value: fmt(p.value, unit), color: p.color ?? color }, ...(target ? [{ label: target.label, value: fmt(target.value, unit) }] : [])]} /> : null; }} />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>{data.map((d) => <Cell key={d.key} fill={d.color ?? color} />)}</Bar>
          {target && <ReferenceLine y={target.value} stroke="var(--fg-2)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `${target.label} ${fmt(target.value, unit)}`, position: left ? "insideTopLeft" : "insideTopRight", fill: "var(--fg-2)", fontSize: 12, dy: -18 }} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

type Layer = { label: string; color: string };
/** Twee waarden in één staaf: `inner` is het deel van `outer` dat vol gekleurd is. */
export function LayerBars({ data, unit, inner, outer, target, height = 200 }: { data: { key: string; label: string; long: string; inner: number; outer: number }[]; unit: Unit; inner: Layer; outer: Layer; target: { value: number; label: string }; height?: number }) {
  if (!data.some((d) => d.outer > 0)) return <NoData />;
  const yt = ticks(0, Math.max(...data.map((d) => d.outer), target.value), unit), rows = data.map((d) => ({ ...d, rest: Math.max(0, d.outer - d.inner) }));
  return (
    <div style={{ height }} role="img" aria-label="Staafdiagram. Gebruik de tabelweergave voor alle waarden.">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
        <BarChart data={rows} margin={{ top: 16, right: 0, left: -12, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--grid)" /><XAxis dataKey="label" {...axis} minTickGap={4} /><YAxis {...axis} width={48} tickFormatter={(v) => tick(v, unit)} ticks={yt} domain={[0, yt.at(-1)!]} />
          <Tooltip cursor={{ fill: "var(--raised)" }} isAnimationActive={false} content={({ active, payload }) => { const p = payload?.[0]?.payload as (typeof rows)[number] | undefined; return active && p?.outer ? <Tip title={p.long} rows={[{ label: inner.label, value: fmt(p.inner, unit), color: inner.color }, { label: outer.label, value: fmt(p.outer, unit), color: outer.color }]} /> : null; }} />
          <Bar dataKey="inner" stackId="a" fill={inner.color} maxBarSize={24} isAnimationActive={false} /><Bar dataKey="rest" stackId="a" fill={outer.color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          <ReferenceLine y={target.value} stroke="var(--fg-2)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `${target.label} ${fmt(target.value, unit)}`, position: "insideTopRight", fill: "var(--fg-2)", fontSize: 12, dy: -18 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** De eerste dag van elke maand in beeld, hooguit zes. Over minder dan anderhalve maand zijn losse datums duidelijker. */
function monthTicks(from: string, to: string): number[] | null {
  if (diffDays(to, from) < 45) return null;
  const out: number[] = [];
  for (let d = addMonths(monthStart(from), 1); d <= to; d = addMonths(d, 1)) out.push(Date.parse(d));
  const every = Math.ceil(out.length / 6);
  return out.filter((_, i) => (out.length - 1 - i) % every === 0);
}
type TrendPoint = { date: string; value: number; raw?: number | null; id?: string };
/** Trendlijn. `raw` toont losse metingen als punten achter het gemiddelde. */
export function Trend({ data, unit, color = "var(--fg-2)", target, reversed, height = 220, valueLabel = "Waarde", rawLabel = "Meting", href }: { data: TrendPoint[]; unit: Unit; color?: string; target?: { value: number; label: string }; reversed?: boolean; height?: number; valueLabel?: string; rawLabel?: string; href?: string }) {
  const router = useRouter();
  if (data.length < 2) return <NoData>{data.length ? "Nog één meting erbij en je ziet hier een trend." : undefined}</NoData>;
  const pts = data.map((d) => ({ ...d, t: Date.parse(d.date) })), all = [...pts.flatMap((p) => [p.value, ...(p.raw != null ? [p.raw] : [])]), ...(target ? [target.value] : [])];
  const lo = Math.min(...all), hi = Math.max(...all), yt = ticks(lo, hi, unit), months = monthTicks(data[0].date, data.at(-1)!.date), dots = pts.length <= 40 && !pts.some((p) => p.raw != null);
  const go = (i: number | string | null | undefined) => { const p = pts[Number(i)]; if (href && p?.id && i != null) router.push(`${href}${p.id}`); };
  return (
    <div style={{ height }} role="img" aria-label={`Lijngrafiek met ${pts.length} metingen. Gebruik de tabelweergave voor alle waarden.`}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height }}>
        <ComposedChart data={pts} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} onClick={(e) => go(e?.activeTooltipIndex)} className={href ? "cursor-pointer" : ""}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} {...axis} minTickGap={months ? 4 : 36} {...(months && { ticks: months })} tickFormatter={(t) => (months ? monthShort : dateShort)(new Date(t).toISOString().slice(0, 10))} />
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

/** Tempo per kilometer rond je gemiddelde: omhoog is sneller. Zo is ook een klein verschil te zien, zonder een as die ergens halverwege begint. */
export function PaceBars({ data }: { data: { km: number; pace: number }[] }) {
  const avg = data.reduce((n, d) => n + d.pace, 0) / data.length, most = Math.max(avg * 0.05, ...data.map((d) => Math.abs(d.pace - avg))), every = Math.ceil(data.length / 8);
  return (
    <div role="img" aria-label="Staafdiagram van je tempo per kilometer. Gebruik de tabelweergave voor alle waarden." className="flex gap-1.5">{data.map((d, i) => { const up = d.pace <= avg, h = (Math.abs(d.pace - avg) / most) * 100, show = i % every === 0; return (
      <div key={d.km} className="min-w-0 flex-1 text-center"><div className="relative h-20"><span className="absolute inset-x-[-3px] top-1/2 border-t border-line-strong" /><span className={cn("absolute inset-x-0 mx-auto min-h-0.5 max-w-7", up ? "bottom-1/2 rounded-t-[4px]" : "top-1/2 rounded-b-[4px]")} style={{ height: `${h / 2}%`, background: up ? "var(--c-run)" : "color-mix(in oklab, var(--c-run) 60%, var(--card))" }} /></div>
        <p className="figure mt-1 text-2xs">{show ? fmt(d.pace, "pace").replace(/ .*/, "") : "\u00a0"}</p><p className="text-2xs text-fg-3">{show ? d.km : ""}</p></div>); })}</div>
  );
}
