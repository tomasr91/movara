import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { ActivityItem } from "@/components/activity-row";
import { AnalyseTabs } from "@/components/tabs";
import { Card, KeyValues, LinkButton, PageHeader, Rows, Section, Stat, Stats } from "@/components/ui";
import { inRange, inWeek, totals } from "@/lib/domain/activity-stats";
import { addDays, diffDays, isDay, isoWeek, weekStart } from "@/lib/domain/dates";
import { muscleStats, SETS_LOW } from "@/lib/domain/strength";
import { CATEGORIES, CATEGORY_LABEL, MUSCLE_IDS, MUSCLE_LABEL } from "@/lib/domain/types";
import { dateShort, dec, duration, int, km, pct, signed } from "@/lib/format";
import { recordLabel, recordValue } from "@/lib/labels";
import { getContext } from "@/server/context";
import { coachData, records } from "@/server/queries";

export const metadata = { title: "Weekrapport" };
export default async function Week({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const ctx = await getContext(), { today } = ctx, q = (await searchParams).week, day = isDay(q) && q <= today ? q : today, ws = weekStart(day), we = addDays(ws, 6), pw = addDays(ws, -7), current = we >= today, [d, recs] = await Promise.all([coachData(ctx), records(ctx.profileId)]);
  const rows = inWeek(d.activities, ws), t = totals(rows), p = totals(inRange(d.activities, pw, current ? addDays(pw, diffDays(today, ws)) : addDays(pw, 6))), within = <T extends { date: string }>(xs: T[], a = ws) => xs.filter((x) => x.date >= a && x.date <= addDays(a, 6)), avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const prot = within(d.protein), pr = within(recs).filter((r) => r.previous !== null), w = avg(within(d.weights).map((x) => x.value)), pwv = avg(within(d.weights, pw).map((x) => x.value)), sl = avg(within(d.sleep).map((x) => x.minutes)), ms = muscleStats(within(d.lifts)), used = MUSCLE_IDS.filter((m) => ms[m].sets > 0), diff = (a: number, b: number) => (b ? `${pct(a / b - 1)} t.o.v. ${current ? "vorige week tot nu" : "vorige week"}` : "geen vergelijking");
  // Alleen feiten uit deze week, geen oordeel dat verder gaat dan de cijfers.
  const since = current ? "vorige week tot nu" : "vorige week";
  const lines = [
    t.count ? `Je had ${t.count} ${t.count === 1 ? "sportmoment" : "sportmomenten"} op ${t.days} ${t.days === 1 ? "dag" : "dagen"}, samen ${duration(t.seconds)}.${p.count && !current ? ` Dat is ${Math.abs(t.count - p.count) || "even veel"}${t.count === p.count ? " als" : t.count > p.count ? " meer dan" : " minder dan"} de week ervoor.` : ""}` : "Er staan geen sportmomenten in deze week.",
    prot.length ? `Je eiwit was gemiddeld ${int(avg(prot.map((x) => x.grams))!)} g per dag. Het doel haalde je op ${prot.filter((x) => x.grams >= x.goal).length} van ${prot.length} vastgelegde dagen.` : "Er is geen voeding vastgelegd.",
    pr.length ? `Je zette ${pr.length} ${pr.length === 1 ? "persoonlijk record" : "persoonlijke records"} neer.` : null,
  ].filter((x): x is string => !!x);
  return (
    <>
      <PageHeader title="Weekrapport" /><AnalyseTabs />
      <div className="mb-4 flex items-center justify-between"><LinkButton href={`/analyse/week?week=${pw}`} variant="ghost" size="icon" aria-label="Vorige week" className="-ml-2" scroll={false}><ChevronLeft /></LinkButton><h2 className="text-center text-lg">Week {isoWeek(ws).week}<span className="block text-sm font-normal text-fg-2">{dateShort(ws)} tot en met {dateShort(we)}{current ? ", loopt nog" : ""}</span></h2><LinkButton href={`/analyse/week?week=${addDays(ws, 7)}`} variant="ghost" size="icon" aria-label="Volgende week" className={`-mr-2 ${current ? "invisible" : ""}`} scroll={false}><ChevronRight /></LinkButton></div>
      <Card className="mb-4 space-y-2">{lines.map((l) => <p key={l}>{l}</p>)}</Card>
      <Stats><Stat label="Sportmomenten" value={t.count} note={`${since} ${p.count}`} /><Stat label="Actieve tijd" value={duration(t.seconds)} note={diff(t.seconds, p.seconds)} /><Stat label="Afstand" value={km(t.meters)} note={diff(t.meters, p.meters)} /><Stat label="Trainingsvolume" value={int(t.volumeKg)} unit="kg" note={diff(t.volumeKg, p.volumeKg)} /></Stats>
      <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-4">
        <Section title="Per sport" className="mt-0"><Card>{t.count ? <KeyValues rows={CATEGORIES.filter((c) => t.byCategory[c].count).map((c) => ({ label: CATEGORY_LABEL[c], value: `${t.byCategory[c].count}×, ${t.byCategory[c].meters ? km(t.byCategory[c].meters) : duration(t.byCategory[c].seconds)}` }))} /> : <p className="text-fg-2">Geen activiteiten.</p>}</Card></Section>
        <Section title="Lichaam en herstel" className="mt-0"><Card><KeyValues rows={[{ label: "Gemiddeld gewicht", value: w === null ? "Geen data" : `${dec(w)} kg${pwv !== null ? `, ${signed(w - pwv)}` : ""}` }, { label: "Slaap per nacht", value: sl === null ? "Geen data" : duration(sl * 60) }, { label: "Eiwit per dag", value: prot.length ? `${int(avg(prot.map((x) => x.grams))!)} g` : "Geen data" }]} /></Card></Section>
      </div>
      {used.length > 0 && <Section title="Sets per spiergroep"><Card><KeyValues rows={[...used].sort((a, b) => ms[b].sets - ms[a].sets).map((m) => ({ label: MUSCLE_LABEL[m], value: dec(ms[m].sets) }))} />{!current && <p className="mt-3 text-2xs text-fg-3">Gangbare richtlijn voor spiergroei: minstens {SETS_LOW} per week.</p>}</Card></Section>}
      {pr.length > 0 && <Section title="Records"><Rows>{pr.map((r) => <Link key={r.id} href={`/activiteiten/${r.activityId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span>{r.exerciseName ?? "Hardlopen"}<span className="block text-sm text-fg-2">{recordLabel(r.kind)}</span></span><span className="figure">{recordValue(r.kind, r.value)}</span></Link>)}</Rows></Section>}
      {rows.length > 0 && <Section title="Activiteiten"><Rows>{rows.map((a) => <ActivityItem key={a.id} a={a} today={today} />)}</Rows></Section>}
    </>
  );
}
