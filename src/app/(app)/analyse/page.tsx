import { Activity, Dumbbell, Footprints, HeartPulse, PersonStanding, Scale, Timer, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { BodyMap } from "@/components/body-map";
import { ToneIcon } from "@/components/insight";
import { AnalyseTabs } from "@/components/tabs";
import { Card, More, PageHeader, Rows, Section } from "@/components/ui";
import { averagePerWeek, inMonth, inRange, totals } from "@/lib/domain/activity-stats";
import { movingAverage, weeklySlope } from "@/lib/domain/body";
import { addDays } from "@/lib/domain/dates";
import { analyse, improvements, liftsByExercise } from "@/lib/domain/insights";
import { progress, SETS_LOW, stagnation, weeklyMuscleSets } from "@/lib/domain/strength";
import { MUSCLE_IDS, MUSCLE_LABEL } from "@/lib/domain/types";
import { dec, duration, int, km, signed } from "@/lib/format";
import { avgSteps } from "@/server/body";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Analyse" };
export default async function Analyse() {
  const ctx = await getContext(), { today } = ctx, d = await coachData(ctx), w = weeklyMuscleSets(d.lifts, today), steps = await avgSteps(ctx);
  const active = [...liftsByExercise(d.lifts).values()].filter((h) => h.at(-1)!.date > addDays(today, -28)), up = active.filter((h) => (progress(h, today)?.change ?? 0) >= 0.02 && !stagnation(h)?.stalled).length, still = active.filter((h) => stagnation(h)?.stalled).length;
  const month = totals(inMonth(d.activities, today)), slope = weeklySlope(d.weights.filter((x) => x.date > addDays(today, -35))), wt = movingAverage(d.weights).at(-1), sleep = d.sleep.filter((s) => s.date > addDays(today, -7)), low = MUSCLE_IDS.filter((m) => w[m].sets < SETS_LOW), last4 = inRange(d.activities, addDays(today, -27), today);
  const rows: { href: string; icon: LucideIcon; label: string; text: string }[] = [
    { href: "/analyse/kracht", icon: Dumbbell, label: "Kracht", text: active.length ? `${up} van ${active.length} oefeningen vooruit, ${still} ${still === 1 ? "staat" : "staan"} stil` : "Nog geen krachttraining in de laatste vier weken" },
    { href: "/analyse/hardlopen", icon: Timer, label: "Hardlopen", text: month.byCategory.run.count ? `${km(month.byCategory.run.meters)} in ${month.byCategory.run.count} keer deze maand` : "Deze maand nog niet gelopen" },
    { href: "/activiteiten/dashboard", icon: Activity, label: "Sportfrequentie en verdeling", text: last4.length ? `${dec(averagePerWeek(last4, addDays(today, -27), today))} sportmomenten per week in de laatste vier weken` : "Nog geen activiteiten in de laatste vier weken" },
    { href: "/analyse/lichaam", icon: Scale, label: "Gewicht en maten", text: wt ? `${dec(wt.value)} kg gemiddeld${slope ? `, ${signed(slope.perWeek, 2)} kg per week` : ""}` : "Nog geen gewicht vastgelegd" },
    { href: "/analyse/herstel", icon: HeartPulse, label: "Slaap en herstel", text: sleep.length ? `${duration((sleep.reduce((n, s) => n + s.minutes, 0) / sleep.length) * 60)} slaap gemiddeld deze week` : "Nog geen slaap vastgelegd" },
    { href: "/activiteiten/sport/walk", icon: Footprints, label: "Wandelen", text: `${month.byCategory.walk.count ? `${km(month.byCategory.walk.meters)} in ${month.byCategory.walk.count} wandelingen deze maand` : "Deze maand nog geen wandeling"}${steps ? `, ${int(steps)} stappen per dag` : ""}` },
  ];
  return (
    <>
      <PageHeader title="Analyse" /><AnalyseTabs />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card><div className="flex items-center justify-between"><h2 className="font-semibold">Spiergroepen</h2><More href="/analyse/spiergroepen">Alles</More></div><p className="text-sm text-fg-2">Sets per week, gemiddelde van vier weken</p><div className="mx-auto my-4 max-w-64"><BodyMap label="Sets per spiergroep" level={Object.fromEntries(MUSCLE_IDS.map((m) => [m, Math.min(1, w[m].sets / 15)]))} /></div>
          <p className="text-fg-2">{!d.lifts.length ? "Na je eerste trainingen kleurt dit figuur mee met je sets." : low.length ? `Onder ${SETS_LOW} sets per week: ${low.map((m) => MUSCLE_LABEL[m].toLowerCase()).join(", ")}.` : `Alle spiergroepen krijgen minstens ${SETS_LOW} sets per week.`}</p></Card>
        <Rows>{rows.map(({ href, icon: I, label, text }) => <Link key={href} href={href} className="flex min-h-[4.5rem] items-center gap-3 px-4 py-3 hover:bg-raised"><I className="size-5 shrink-0 text-fg-3" strokeWidth={1.75} /><span className="min-w-0"><span className="block font-medium">{label}</span><span className="block text-sm text-fg-2">{text}</span></span></Link>)}</Rows>
      </div>
      <Section title="Belangrijkste verbeterpunten" action={<More href="/coach">Coach</More>}>{improvements(analyse(d)).length ? <Rows>{improvements(analyse(d)).map((i) => <Link key={i.key} href="/coach" className="flex gap-3 px-4 py-3 hover:bg-raised"><ToneIcon tone={i.tone} /><span><span className="block font-medium">{i.title}</span><span className="text-sm text-fg-2">{i.observation}</span></span></Link>)}</Rows> : <p className="flex items-center gap-2 text-fg-2"><PersonStanding className="size-5" strokeWidth={1.75} />Er springt op dit moment niets uit.</p>}</Section>
    </>
  );
}
