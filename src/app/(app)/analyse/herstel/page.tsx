import { RecoveryButton } from "@/components/body-client";
import { ChartCard, SimpleBars, Trend, type Unit } from "@/components/charts";
import { PeriodFilter } from "@/components/filters";
import { AnalyseTabs } from "@/components/tabs";
import { Badge, Card, Empty, PageHeader, Section, Stat, Stats } from "@/components/ui";
import { movingAverage } from "@/lib/domain/body";
import { addDays, buckets, parsePeriod } from "@/lib/domain/dates";
import { relations } from "@/lib/domain/recovery";
import { dateShort, dec, duration } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Herstel" };
const STRENGTH = { none: "Geen verband", weak: "Zwak verband", moderate: "Matig verband", strong: "Sterk verband" };
export default async function Recovery({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const ctx = await getContext(), { today } = ctx, d = await coachData(ctx), period = parsePeriod((await searchParams).periode, "maand"), head = <><PageHeader title="Herstel" actions={<RecoveryButton today={today} />} /><AnalyseTabs /></>;
  if (!d.sleep.length && !d.recovery.length) return <>{head}<Empty title="Nog geen herstelgegevens" text="Slaap, vermoeidheid, spierpijn, rusthartslag en HRV zijn allemaal optioneel. Vul in wat je hebt, of laat een horloge het aanleveren." /></>;
  const bs = buckets(period, today, d.sleep[0]?.date), from = bs[0].start, avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null), since = (n: number) => addDays(today, -n);
  const sleep = bs.map((b) => ({ key: b.key, label: b.label, long: b.long, value: Math.round(avg(d.sleep.filter((s) => s.date >= b.start && s.date <= b.end).map((s) => s.minutes)) ?? 0) })), log = (k: "recovery" | "fatigue" | "soreness" | "restingHr" | "hrvMs") => d.recovery.filter((r) => r[k] !== null).map((r) => ({ date: r.date, value: r[k]! }));
  const now = (k: Parameters<typeof log>[0], n = 7) => avg(log(k).filter((x) => x.date > since(n)).map((x) => x.value)), s7 = avg(d.sleep.filter((s) => s.date > since(7)).map((s) => s.minutes)), s28 = avg(d.sleep.filter((s) => s.date > since(28)).map((s) => s.minutes));
  const chart = (k: Parameters<typeof log>[0], title: string, unit: Unit, sub: string) => { const pts = log(k), ma = movingAverage(pts), data = pts.map((p, i) => ({ date: p.date, raw: p.value, value: ma[i].value })).filter((p) => p.date >= from); return data.length > 1 ? <ChartCard key={k} title={title} sub={sub} table={{ head: ["Datum", "Waarde", "Gemiddeld"], rows: [...data].reverse().map((p) => [dateShort(p.date), dec(p.raw), dec(p.value)]) }}><Trend data={data} unit={unit} color="var(--c-other)" valueLabel="7 dagen" height={180} /></ChartCard> : null; };
  return (
    <>
      {head}
      <Stats>{s7 !== null && <Stat label="Slaap" value={duration(s7 * 60)} note={`7 dagen${s28 !== null ? `, 4 weken ${duration(s28 * 60)}` : ""}`} />}{([["recovery", "Hersteld gevoel", " van 5"], ["restingHr", "Rusthartslag", "bpm"], ["hrvMs", "HRV", "ms"]] as const).map(([k, l, u]) => { const v = now(k), o = now(k, 28); return v === null ? null : <Stat key={k} label={l} value={dec(v, k === "recovery" ? 1 : 0)} unit={u} note={o === null ? "7 dagen" : `7 dagen, 4 weken ${dec(o, k === "recovery" ? 1 : 0)}`} />; })}</Stats>
      <Section title="Verloop"><PeriodFilter value={period} /><div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Slaap" sub="Gemiddeld aantal uren per nacht" table={{ head: ["Periode", "Slaap"], rows: sleep.map((s) => [s.long, s.value ? duration(s.value * 60) : ""]) }}><SimpleBars data={sleep} unit="sleep" color="var(--c-other)" height={180} /></ChartCard>
        {chart("recovery", "Hersteld gevoel", "score", "Schaal van 1 tot 5")}{chart("fatigue", "Vermoeidheid", "score", "Schaal van 1 tot 5")}{chart("soreness", "Spierpijn", "score", "Schaal van 1 tot 5")}{chart("restingHr", "Rusthartslag", "bpm", "Lijn is het 7-daags gemiddelde")}{chart("hrvMs", "HRV", "ms", "Lijn is het 7-daags gemiddelde")}
      </div></Section>
      <Section title="Verbanden" sub="Samenhang in jouw gegevens, geen bewijs van oorzaak"><div className="grid gap-4 lg:grid-cols-3">{relations(d).map((r) => <Card key={r.id}><div className="flex flex-wrap items-center justify-between gap-2"><h3>{r.title}</h3>{r.c && <Badge>{STRENGTH[r.c.strength]}</Badge>}</div><p className="mt-2 text-fg-2">{r.text}</p>{r.c && <p className="mt-2 text-2xs text-fg-3">{r.n} dagen vergeleken, r = {dec(r.c.r, 2)}</p>}</Card>)}</div></Section>
      <p className="mt-6 text-sm text-fg-3">Dit is geen medisch advies. Blijf je moe, of wijkt je hartslag langere tijd af, bespreek dat dan met je huisarts.</p>
    </>
  );
}
