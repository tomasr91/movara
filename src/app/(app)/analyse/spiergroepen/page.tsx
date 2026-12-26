import Link from "next/link";
import { BodyMap } from "@/components/body-map";
import { ChartCard, SimpleBars } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { AnalyseTabs } from "@/components/tabs";
import { Card, Empty, KeyValues, Lane, LinkButton, PageHeader, Rows, Section } from "@/components/ui";
import { cn } from "@/lib/cn";
import { addDays, buckets, isoWeek, parsePeriod, PERIOD_DESCRIPTION } from "@/lib/domain/dates";
import { liftsByExercise } from "@/lib/domain/insights";
import { muscleStats, progress, SETS_HIGH, SETS_LOW, setZone, weeklyMuscleSets } from "@/lib/domain/strength";
import { MUSCLE_IDS, MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";
import { dec, int, pct } from "@/lib/format";
import { getContext } from "@/server/context";
import { lifts } from "@/server/queries";

export const metadata = { title: "Spiergroepen" };
const ZONE = { none: "Geen sets", low: "Weinig", below: "Onder richtlijn", target: "Binnen richtlijn", high: "Veel" } as const;
export default async function Muscles({ searchParams }: { searchParams: Promise<{ spier?: string; periode?: string }> }) {
  const ctx = await getContext(), { today } = ctx, q = await searchParams, l = await lifts(ctx.profileId), period = parsePeriod(q.periode), head = <><PageHeader title="Spiergroepen" /><AnalyseTabs /></>;
  if (!l.length) return <>{head}<Empty title="Nog geen sets" text="Per spiergroep zie je hier straks je sets, frequentie en ontwikkeling." action={<LinkButton href="/instellingen/integraties" variant="primary">COMMIT koppelen</LinkButton>} /></>;
  const w = weeklyMuscleSets(l, today), prev = weeklyMuscleSets(l, addDays(today, -28)), m: MuscleId = MUSCLE_IDS.includes(q.spier as MuscleId) ? (q.spier as MuscleId) : [...MUSCLE_IDS].sort((a, b) => w[a].sets - w[b].sets)[0];
  const bs = buckets(period, today, l[0].date), hist = bs.map((b) => { const s = muscleStats(l.filter((x) => x.date >= b.start && x.date <= b.end))[m]; return { key: b.key, label: b.label, long: b.long, sets: Math.round(s.sets * 10) / 10, volume: Math.round(s.volume) }; });
  const weekly = period === "maand" || period === "kwartaal", ex = [...liftsByExercise(l.filter((x) => x.primary.includes(m) || x.secondary.includes(m))).values()].filter((h) => h.at(-1)!.date > addDays(today, -84)).map((h) => ({ e: h[0], n: h.filter((x) => x.date > addDays(today, -28)).length, p: progress(h, today) })).sort((a, b) => Number(b.e.primary.includes(m)) - Number(a.e.primary.includes(m)) || b.n - a.n);
  const dev = ex.filter((x) => x.e.primary.includes(m) && x.p).map((x) => x.p!.change), avg = dev.length ? dev.reduce((a, b) => a + b, 0) / dev.length : null;
  return (
    <>
      {head}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr] lg:items-start">
        <Card><div className="mx-auto max-w-72"><BodyMap label="Sets per spiergroep per week" level={Object.fromEntries(MUSCLE_IDS.map((x) => [x, Math.min(1, w[x].sets / 15)]))} /></div><div className="mt-4 flex items-center justify-center gap-2 text-2xs text-fg-3">0<span className="h-2.5 w-28 rounded-[3px]" style={{ background: "linear-gradient(90deg, color-mix(in oklab, var(--accent) 22%, var(--track)), var(--accent))" }} />15 sets per week</div></Card>
        <Card className="p-2 sm:p-2"><ul>{[...MUSCLE_IDS].sort((a, b) => w[b].sets - w[a].sets).map((x) => <li key={x}><Link href={`/analyse/spiergroepen?spier=${x}${q.periode ? `&periode=${period}` : ""}#detail`} aria-current={x === m ? "true" : undefined} className={cn("grid grid-cols-[6.5rem_1fr_2.75rem] items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-raised", x === m && "bg-raised")}><span className="font-medium">{MUSCLE_LABEL[x]}</span><Lane label={MUSCLE_LABEL[x]} value={Math.min(w[x].sets, SETS_HIGH)} target={SETS_LOW} className="h-2.5" color="var(--c-strength)" /><span className="figure text-right">{dec(w[x].sets)}</span></Link></li>)}</ul><p className="px-3 pb-2 pt-3 text-2xs text-fg-3">Sets per week, gemiddelde van vier volle weken. De streep staat op {SETS_LOW} sets; {SETS_LOW} tot {SETS_HIGH} is een gangbare richtlijn voor spiergroei. Een set telt half voor spieren die meehelpen.</p></Card>
      </div>
      <div id="detail" className="mt-8 scroll-mt-6"><Section title={MUSCLE_LABEL[m]} sub={ZONE[setZone(w[m].sets)]}>
        <Card className="mb-4"><KeyValues rows={[{ label: "Sets per week", value: <>{dec(w[m].sets)}<span className="font-normal text-fg-2">, eerder {dec(prev[m].sets)}</span></> }, { label: "Waarvan direct", value: dec(w[m].direct) }, { label: "Trainingen per week", value: dec(w[m].frequency) }, { label: "Volume per week", value: `${int(w[m].volume)} kg` }, { label: "Krachtontwikkeling, 12 weken", value: avg === null ? "Te weinig data" : pct(avg) }]} /></Card>
        <PeriodFilter value={period} />
        <div className="grid gap-4 lg:grid-cols-2"><ChartCard title="Sets" sub={PERIOD_DESCRIPTION[period]} table={{ head: ["Periode", "Sets"], rows: hist.map((h) => [h.long, dec(h.sets)]) }}><SimpleBars data={hist.map((h) => ({ ...h, value: h.sets }))} unit="sets" color="var(--c-strength)" target={weekly ? { value: SETS_LOW, label: "Richtlijn" } : undefined} /></ChartCard><ChartCard title="Volume" sub={PERIOD_DESCRIPTION[period]} table={{ head: ["Periode", "Kg"], rows: hist.map((h) => [h.long, int(h.volume)]) }}><SimpleBars data={hist.map((h) => ({ ...h, value: h.volume }))} unit="volume" color="var(--c-strength)" /></ChartCard></div>
        <h3 className="mb-2 mt-6 font-semibold">Oefeningen</h3>{!ex.length ? <p className="text-fg-2">Geen oefening in de laatste twaalf weken. <Link href="/training/oefeningen" className="underline underline-offset-4">Zoek er een in de bibliotheek</Link>.</p> : <Rows>{ex.map(({ e, n, p }) => <Link key={e.exerciseId} href={`/training/oefeningen/${e.exerciseId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{e.exerciseName}</span><span className="text-sm text-fg-2">{e.primary.includes(m) ? "Direct" : "Helpt mee"}, {n}× in vier weken</span></span><span className="figure">{p ? pct(p.change) : ""}</span></Link>)}</Rows>}
      </Section></div>
      <p className="mt-6 text-sm text-fg-3">Week {isoWeek(today).week} telt nog niet mee in de gemiddelden. Movara meet training, geen spiermassa.</p>
    </>
  );
}
