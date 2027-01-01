import { ChevronRight, Dumbbell, Settings } from "lucide-react";
import Link from "~/link";
import { justStarted } from "~/started";
import { DemoButton } from "@/components/demo-button";
import { Mark, Runner } from "@/components/icons";
import { Card, LinkButton, Section } from "@/components/ui";
import { Updated } from "@/components/updated";
import { WeekGoal } from "@/components/week-goal";
import { bodyRows, movingAverage } from "@/lib/domain/body";
import { addDays, diffDays } from "@/lib/domain/dates";
import { analyse, perTopic } from "@/lib/domain/insights";
import { holdOff, nextUp } from "@/lib/domain/next-up";
import { raceView } from "@/lib/domain/race";
import { trainingReport } from "@/lib/domain/report";
import { lastDay } from "@/lib/domain/sport-tip";
import { lastWeek } from "@/lib/domain/week-goal";
import { dateDay, dateRelative, dec, signed } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData, weightPoints } from "@/server/queries";
import { RaceCard } from "../components/race-card";
import { Tips } from "../components/tips";

/** Zoveel tips tegelijk. Meer wordt een lijst die niemand leest. */
const TIPS = 3;

/** Home gaat over je resultaten: je loopdoel, wat eruit volgt, je gewicht en je laatste training. */
export default async function Home() {
  const ctx = await getContext(), { today } = ctx, [d, weights] = await Promise.all([coachData(ctx), weightPoints(ctx.profileId)]), signals = analyse(d), fresh = !d.activities.length && !weights.length;
  const next = nextUp(d, ctx.weekGoal), now = !fresh && !holdOff(d, next.key, signals), busy = { gym: justStarted("gym"), run: justStarted("run") };
  const line = movingAverage(weights), kilos = line.at(-1), old = kilos && line.filter((p) => p.date <= addDays(kilos.date, -28)).at(-1), fat = bodyRows(weights, today).find((r) => r.id === "fat");
  const day = lastDay(d), report = day ? trainingReport(d, day) : null;
  return (
    <div className="mx-auto max-w-xl">
      <header className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><Mark className="size-8 text-accent lg:hidden" /><h1 className="display text-xl leading-tight first-letter:uppercase">{dateDay(today)}</h1></div>
        <div className="flex items-center gap-2">{!ctx.isDemo && <Updated today={today} tz={ctx.tz} />}<Link href="/instellingen" aria-label="Instellingen" className="-mr-2 grid size-11 place-items-center rounded-[10px] text-fg-2 hover:bg-raised lg:hidden"><Settings className="size-[22px]" strokeWidth={1.75} /></Link></div>
      </header>

      {d.aims.race && <RaceCard v={raceView(d.activities, today, d.aims.race)} />}

      {fresh ? (
        <Section title="Zo komen je resultaten binnen" className="mt-6">
          <Card><ol className="space-y-4">{[["Koppel je gegevens", "Dan is er een kopie en kan er worden opgehaald.", "/instellingen/gegevens"], ["Zet Garmin en COMMIT aan", "Je loops en krachttrainingen komen dan vanzelf.", "/instellingen/integraties"], ["Koppel je weegschaal", "Voor je gewicht en vetpercentage.", "/instellingen/integraties"]].map(([title, text, to], i) => (
            <li key={title}><Link href={to} className="flex items-center gap-3"><span aria-hidden className="figure grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm text-accent-text">{i + 1}</span><span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-fg-2">{text}</span></span><ChevronRight aria-hidden className="size-4 text-fg-3" /></Link></li>))}</ol>
          </Card>{!ctx.isDemo && <div className="mt-3 flex justify-center"><DemoButton>Bekijk met voorbeeldgegevens</DemoButton></div>}
        </Section>
      ) : <>
        <nav aria-label="Je volgende training" className="mt-5 grid grid-cols-2 gap-2">{([["run", "/hardlopen", "Hardlopen", <Runner key="i" />], ["gym", "/sportschool", "Gym", <Dumbbell key="i" strokeWidth={1.75} />]] as const).map(([key, to, name, icon]) => { const first = now && key === next.key; return (
          <LinkButton key={to} href={busy[key] ? `${to}/training` : to} size="lg" aria-label={first ? `${name}, aangeraden voor je volgende keer` : undefined} className={`relative h-14 ${first ? "border-accent" : ""}`}>{icon}{name}{first && <span className="absolute -top-2.5 rounded-full bg-accent px-2 text-2xs font-semibold leading-4 text-accent-fg">Volgende</span>}</LinkButton>); })}</nav>

        <div className="mt-7"><Tips items={perTopic(signals, TIPS)} /></div>

        <div className="mt-7 grid grid-cols-2 gap-3">
          <Link href="/analyse?deel=gewicht" data-testid="gewicht" className="flex flex-col rounded-2xl border bg-card p-4 hover:bg-raised"><h2 className="text-sm font-medium text-fg-2">Gewicht</h2>
            {kilos ? <><span className="figure mt-1 text-3xl leading-tight">{dec(kilos.value)}<span className="ml-1 text-base font-normal text-fg-2">kg</span></span><span className="text-sm text-fg-2">{old ? `${signed(kilos.value - old.value)} kg in ${Math.round(diffDays(kilos.date, old.date) / 7)} weken` : "gemiddeld in 7 dagen"}</span>{fat && <span className="mt-auto pt-2 text-sm text-fg-2">Vet <span className="figure text-fg">{dec(fat.now)}%</span></span>}</> : <span className="mt-1 text-sm text-fg-2">Nog geen meting</span>}</Link>
          <section aria-label="Laatste 7 dagen" className="rounded-2xl border bg-card p-4"><h2 className="mb-1 text-sm font-medium text-fg-2">Laatste 7 dagen</h2><WeekGoal done={lastWeek(d.activities, today)} goal={ctx.weekGoal} /></section>
        </div>

        {report && <Link href={`/verslag?dag=${day}`} data-testid="laatste" className="mt-3 flex items-center gap-3 rounded-2xl border bg-card p-4 hover:bg-raised"><span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-3"><h2 className="text-sm font-medium text-fg-2">Laatste training</h2><span className="text-sm text-fg-2">{dateRelative(day, today)}</span></span>
          {report.results.map((r) => <span key={r.label + r.value} className="mt-1 block"><span className="font-semibold">{r.label}</span> <span className="figure">{r.value}</span>{r.notes[0] && <span className="block text-sm text-fg-2">{r.notes[0]}</span>}</span>)}</span><ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" /></Link>}
      </>}
    </div>
  );
}
