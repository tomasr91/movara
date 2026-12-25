import { Play, Settings, Target } from "lucide-react";
import Link from "next/link";
import { Sparkline } from "@/components/charts";
import { GoalRow } from "@/components/goal-row";
import { catVar, Dot, Mark } from "@/components/icons";
import { ToneIcon } from "@/components/insight";
import { StartButton } from "@/components/start-button";
import { Card, Empty, Lane, LinkButton, More, Section } from "@/components/ui";
import { DemoButton } from "@/components/demo-button";
import { inWeek, series, totals } from "@/lib/domain/activity-stats";
import { movingAverage } from "@/lib/domain/body";
import { addDays, buckets, isoWeek, isoWeekday, weekdayShort, weekStart } from "@/lib/domain/dates";
import { liftsByExercise } from "@/lib/domain/insights";
import { performance } from "@/lib/domain/strength";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/domain/types";
import { clock, dateLong, dateRelative, dec, duration, int, km, signed } from "@/lib/format";
import { headline, nameOf, recordLabel, recordValue } from "@/lib/labels";
import { ensureInsights } from "@/server/coach";
import { getContext } from "@/server/context";
import { goalViews } from "@/server/goals";
import { coachData, latestInsights, nutritionDays, plans, records, weightPoints } from "@/server/queries";

export default async function Home() {
  const ctx = await getContext(), { today, profileId } = ctx;
  const [d, ps, days, goals, recs, weights] = await Promise.all([coachData(ctx), plans(profileId), nutritionDays(ctx), goalViews(ctx), records(profileId), weightPoints(profileId)]);
  await ensureInsights(ctx);
  const insights = await latestInsights(profileId), acts = d.activities;
  const attention = insights.filter((i) => i.tone === "attention").slice(0, 2), shown = attention.length ? attention : insights.slice(0, 1);

  const planned = ps.filter((p) => p.weekdays.includes(isoWeekday(today))), trainedToday = acts.some((a) => a.date === today && a.category === "strength");
  const next = planned[0] && !trainedToday ? planned[0] : null;
  const last = acts[0], proteinToday = days.find((x) => x.date === today)?.protein ?? 0, goal = ctx.protein.grams;

  const ws = weekStart(today), weekDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i)), week = inWeek(acts, today), t = totals(week);
  const lanes = CATEGORIES.filter((c) => t.byCategory[c].count > 0), maxDay = Math.max(3600, ...weekDays.flatMap((x) => lanes.map((c) => week.filter((a) => a.date === x && a.category === c).reduce((n, a) => n + a.durationS, 0))));
  const weekProtein = days.filter((x) => x.date >= ws && x.date <= today && x.protein > 0), avgProtein = weekProtein.length ? weekProtein.reduce((n, x) => n + x.protein, 0) / weekProtein.length : null;

  const trends: { href: string; label: string; value: string; change: string; note: string; points: number[]; reversed?: boolean; color?: string }[] = [], from = addDays(today, -84);
  const wt = movingAverage(weights).filter((p) => p.date >= from);
  if (wt.length > 2) trends.push({ href: "/analyse/lichaam", label: "Gewicht", value: `${dec(wt.at(-1)!.value)} kg`, change: `${signed(wt.at(-1)!.value - wt[0].value)} kg`, note: "7-daags gemiddelde", points: wt.map((p) => p.value) });
  const main = [...liftsByExercise(d.lifts).values()].filter((h) => h[0].compound && h.at(-1)!.date >= addDays(today, -28)).map((h) => ({ h, p: h.filter((x) => x.date >= from).map(performance).filter((x): x is number => x !== null) })).filter((x) => x.p.length >= 4).sort((a, b) => Math.max(...b.p) - Math.max(...a.p)).slice(0, 2);
  for (const { h, p } of main) trends.push({ href: `/training/oefeningen/${h[0].exerciseId}`, label: h[0].exerciseName, value: h[0].bodyweight ? `${dec(p.at(-1)!, 0)} herh.` : `${dec(p.at(-1)!)} kg`, change: `${signed(((p.at(-1)! - p[0]) / p[0]) * 100, 0)}%`, note: h[0].bodyweight ? "herhalingen" : "geschatte 1RM", points: p, color: catVar("strength") });
  const runs = acts.filter((a) => a.category === "run" && a.distanceM && a.distanceM >= 3000 && a.date >= from).reverse().map((a) => ({ date: a.date, value: a.durationS / (a.distanceM! / 1000) }));
  if (runs.length > 2) { const m = movingAverage(runs, 21); trends.push({ href: "/analyse/hardlopen", label: "Hardlooptempo", value: `${clock(m.at(-1)!.value)} /km`, change: `${signed(m.at(-1)!.value - m[0].value, 0)} sec`, note: "gemiddelde over 3 weken", points: m.map((x) => x.value), reversed: true, color: catVar("run") }); }
  const freq = series(acts, buckets("kwartaal", today), "count").slice(0, -1).map((x) => x.total);
  if (acts.length > 5) trends.push({ href: "/activiteiten/dashboard", label: "Sportmomenten", value: `${dec(freq.slice(-4).reduce((a, b) => a + b, 0) / 4)} /week`, change: signed(freq.slice(-4).reduce((a, b) => a + b, 0) / 4 - freq.slice(0, 4).reduce((a, b) => a + b, 0) / 4), note: "gemiddelde over 4 weken", points: freq });
  const prs = recs.filter((r) => r.previous !== null && r.kind !== "e1rm").slice(0, 4);

  const fresh = !acts.length && !weights.length && !days.length;
  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3"><Mark className="size-8 text-accent lg:hidden" /><div><h1 className="display text-xl leading-tight sm:text-2xl first-letter:uppercase">{dateLong(today)}</h1><p className="text-sm text-fg-2">Week {isoWeek(today).week}</p></div></div>
        <div className="flex lg:hidden"><Link href="/doelen" aria-label="Doelen" className="grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Target className="size-[22px]" strokeWidth={1.75} /></Link><Link href="/instellingen" aria-label="Instellingen" className="-mr-2 grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised"><Settings className="size-[22px]" strokeWidth={1.75} /></Link></div>
      </header>

      {fresh && <div className="mb-6"><Empty title="Begin met je eerste gegevens" text="Leg een activiteit vast, stel een trainingsschema samen of bekijk eerst hoe Movara eruitziet met demo-gegevens." action={<div className="flex flex-wrap justify-center gap-2"><LinkButton href="/training/schema/nieuw" variant="primary">Schema maken</LinkButton><LinkButton href="/activiteiten/nieuw">Activiteit toevoegen</LinkButton>{!ctx.isDemo && <DemoButton />}</div>} /></div>}

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <Card className="lg:row-span-2">
          <h2 className="text-sm font-medium text-fg-2">Vandaag</h2>
          <div className="mt-2 flex items-center justify-between gap-4">
            {next ? <><div className="min-w-0"><p className="display text-[1.625rem] leading-tight">{next.name}</p><p className="text-fg-2">{next.exercises.length} oefeningen, {next.exercises.reduce((n, e) => n + e.sets, 0)} sets</p></div><StartButton planId={next.id}><Play className="size-[18px]" />Start</StartButton></>
              : <div className="min-w-0"><p className="display text-[1.625rem] leading-tight">{trainedToday ? "Training gedaan" : ps.length ? "Geen training gepland" : "Nog geen schema"}</p><p className="text-fg-2">{trainedToday ? "Herstel hoort er ook bij." : ps.length ? nextPlanned(ps, today) : <Link href="/training/schema/nieuw" className="underline underline-offset-4">Maak je eerste trainingsschema</Link>}</p></div>}
          </div>
          <div className="mt-6">
            <div className="mb-2 flex items-baseline justify-between"><Link href="/voeding" className="font-medium">Eiwit</Link><span className="figure"><span className="text-xl">{int(proteinToday)}</span><span className="text-fg-2"> van {goal} g</span></span></div>
            <Lane label="Eiwit vandaag" value={proteinToday} target={goal} />
            <div className="mt-2 flex items-center justify-between gap-3 text-sm text-fg-2"><span>{proteinToday >= goal ? "Doel gehaald" : `Nog ${int(goal - proteinToday)} g`}</span><Link href="/voeding?toevoegen=1" className="-my-2 inline-flex min-h-10 items-center font-medium text-accent-text">Toevoegen</Link></div>
          </div>
          <dl className="mt-3 divide-y border-t">
            <div className="flex items-baseline justify-between gap-4 py-3"><dt className="shrink-0 text-fg-2">Laatste activiteit</dt><dd className="min-w-0 truncate text-right">{last ? <Link href={`/activiteiten/${last.id}`} className="font-medium hover:underline">{nameOf(last)}<span className="font-normal text-fg-2">, {dateRelative(last.date, today).toLowerCase()}</span></Link> : "Nog geen"}</dd></div>
            {last && <div className="flex items-baseline justify-between gap-4 py-3"><dt className="text-fg-2">Resultaat</dt><dd className="figure text-right">{[last.distanceM ? km(last.distanceM) : duration(last.durationS), headline(last)].filter(Boolean).join(", ")}</dd></div>}
            {ctx.weight && <div className="flex items-baseline justify-between gap-4 pt-3"><dt className="text-fg-2">Gewicht</dt><dd className="figure text-right"><Link href="/analyse/lichaam" className="hover:underline">{dec(ctx.weight.kg)} kg</Link><span className="font-normal text-fg-2">, {dateRelative(ctx.weight.date, today).toLowerCase()}</span></dd></div>}
          </dl>
        </Card>

        <Card>
          <div className="flex items-center justify-between"><h2 className="text-sm font-medium text-fg-2">Coach</h2><More href="/coach">Alles</More></div>
          {shown.length ? <ul className="mt-1 divide-y">{shown.map((i) => <li key={i.id} className="py-3 last:pb-0"><Link href="/coach" className="flex gap-3"><ToneIcon tone={i.tone} /><span><span className="block font-semibold leading-snug">{i.title}</span><span className="mt-1 block text-fg-2">{i.nextStep}</span></span></Link></li>)}</ul>
            : <p className="mt-2 text-fg-2">Zodra er een paar weken aan gegevens staan, lees je hier wat opvalt.</p>}
        </Card>
        {goals.length > 0 && <Card><div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-medium text-fg-2">Doelen</h2><More href="/doelen">Alles</More></div><div className="space-y-5">{goals.slice(0, 3).map((g) => <GoalRow key={g.id} g={g} />)}</div></Card>}
      </div>

      <Section title="Deze week" action={<More href="/analyse/week">Weekrapport</More>}>
        <Card>
          {lanes.length ? (
            <div role="table" aria-label="Sport per dag deze week">
              <div role="row" className="mb-1 grid grid-cols-[6.25rem_repeat(7,minmax(0,1fr))_4.25rem] gap-1 text-center text-2xs text-fg-3 sm:grid-cols-[8rem_repeat(7,minmax(0,1fr))_6rem]"><span role="columnheader"><span className="sr-only">Sport</span></span>{weekDays.map((x) => <span role="columnheader" key={x} className={x === today ? "font-semibold text-fg" : ""}>{weekdayShort(x)}</span>)}<span role="columnheader"><span className="sr-only">Totaal</span></span></div>
              {lanes.map((c) => { const b = t.byCategory[c]; return (
                <div role="row" key={c} className="grid grid-cols-[6.25rem_repeat(7,minmax(0,1fr))_4.25rem] items-center gap-1 border-t py-2 sm:grid-cols-[8rem_repeat(7,minmax(0,1fr))_6rem]">
                  <span role="rowheader" className="flex items-center gap-2 truncate font-medium"><Dot category={c} />{CATEGORY_LABEL[c]}</span>
                  {weekDays.map((x) => { const a = week.filter((r) => r.date === x && r.category === c), sec = a.reduce((n, r) => n + r.durationS, 0); return <span role="cell" key={x} className="relative h-8 overflow-hidden rounded-[4px] bg-track/60">{sec > 0 && <Link href={`/activiteiten/${a[0].id}`} aria-label={`${CATEGORY_LABEL[c]}, ${dateLong(x)}, ${duration(sec)}`} className="absolute inset-x-0 bottom-0 rounded-[4px]" style={{ height: `${Math.max(28, (sec / maxDay) * 100)}%`, background: catVar(c) }} />}</span>; })}
                  <span role="cell" className="figure text-right text-sm leading-tight">{b.count}×<span className="block text-2xs font-normal text-fg-2">{b.meters ? km(b.meters) : duration(b.seconds)}</span></span>
                </div>); })}
            </div>
          ) : <p className="py-4 text-center text-fg-2">Deze week staat er nog niets. Je eerste sportmoment verschijnt hier.</p>}
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 sm:grid-cols-4">
            {[["Sportmomenten", String(t.count)], ["Actieve tijd", duration(t.seconds)], ["Trainingsvolume", `${int(t.volumeKg)} kg`], ["Eiwit per dag", avgProtein === null ? "Geen data" : `${int(avgProtein)} g`]].map(([l, v]) => <div key={l}><dt className="text-sm text-fg-2">{l}</dt><dd className="figure text-xl">{v}</dd></div>)}
          </dl>
        </Card>
      </Section>

      {(trends.length > 0 || prs.length > 0) && <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-4">
        {trends.length > 0 && <Section title="Langere termijn" sub="Ontwikkeling in 12 weken" className="mt-0"><div className="divide-y overflow-hidden rounded-2xl border bg-card">{trends.map((x) => (
          <Link key={x.label} href={x.href} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-3 hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{x.label}</span><span className="block truncate text-2xs text-fg-3">{x.note}</span></span><Sparkline values={x.points} color={x.color} reversed={x.reversed} className="w-20 sm:w-[98px]" /><span className="figure min-w-[5.5rem] text-right">{x.value}<span className="block text-sm font-normal text-fg-2">{x.change}</span></span></Link>))}</div></Section>}
        {prs.length > 0 && <Section title="Recente records" className="mt-0"><div className="divide-y overflow-hidden rounded-2xl border bg-card">{prs.map((r) => (
          <Link key={r.id} href={`/activiteiten/${r.activityId}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-raised"><span className="min-w-0"><span className="block truncate font-medium">{r.exerciseName ?? "Hardlopen"}</span><span className="block truncate text-sm text-fg-2">{recordLabel(r.kind)}, {dateRelative(r.date, today).toLowerCase()}</span></span><span className="figure shrink-0 text-right">{recordValue(r.kind, r.value)}<span className="block text-sm font-normal text-fg-2">was {recordValue(r.kind, r.previous!)}</span></span></Link>))}</div></Section>}
      </div>}
    </>
  );
}
function nextPlanned(ps: { name: string; weekdays: number[] }[], today: string) {
  for (let i = 1; i <= 7; i++) { const p = ps.find((x) => x.weekdays.includes(isoWeekday(addDays(today, i)))); if (p) return `${p.name} staat ${i === 1 ? "morgen" : `${dateLong(addDays(today, i)).split(" ")[0]}`} op het programma.`; }
  return "Zet een schema op vaste dagen om het hier te zien.";
}
