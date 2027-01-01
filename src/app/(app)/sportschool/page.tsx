import { RoundTiles, SessionTips, StartButton, Step, WhyNext } from "@/components/session-brief";
import { Card, Empty, PageHeader, Section } from "@/components/ui";
import { analyse } from "@/lib/domain/insights";
import { looseExercises } from "@/lib/domain/loose-sets";
import { holdOff, nextUp } from "@/lib/domain/next-up";
import { gymPlan, runPlan } from "@/lib/domain/plan";
import { contradicts, gymRounds, tipsForNext } from "@/lib/domain/session-brief";
import { kg } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData, looseSets, sessionTips } from "@/server/queries";

export const metadata = { title: "Naar de gym" };
/** Vóór je begint: waar je op let en wat je gaat doen. Het scherm voor tijdens de training zit achter Start training. */
export default async function GymBrief() {
  const ctx = await getContext(), [d, sets, tips] = await Promise.all([coachData(ctx), looseSets(ctx.profileId), sessionTips(ctx.profileId)]), signals = analyse(d), p = gymPlan(d, signals, looseExercises(sets, ctx.today)), next = nextUp(d, ctx.weekGoal), round = gymRounds(p.machines);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/", label: "Home" }} title="Naar de gym" />
      <WhyNext next={next.key === "gym" ? next : null} hold={holdOff(d, "gym", signals)} />
      <SessionTips tips={tipsForNext(tips, "gym", d.activities, ctx.today).filter((t) => !contradicts(t.title, t.text, { machines: p.machines, run: runPlan(d, signals) }))} />
      <Section title={p.phase === "after" ? "De volgende keer" : "Je training"}>
        {!p.machines.length ? <Empty title="Nog geen apparaten" text="Na een krachttraining met sets staat hier wat je gaat doen." /> : (
          <Card data-testid="samenvatting"><ol className="divide-y">
            <Step n={1} title={round.title} sub={p.how.includes("2x nog") ? undefined : p.how}>{round.rounds.map((r, i) => <div key={i}>{round.rounds.length > 1 && <p className="mt-4 text-sm font-medium">Ronde {i + 1}</p>}<RoundTiles machines={r} sets={i === 0} /></div>)}</Step>
            {p.extras.map((e, i) => <Step key={e.slug + e.name} n={2 + i} title={e.name} sub={e.mine?.weightKg ? `${e.mine.reps} × ${kg(e.mine.weightKg)}${e.mine.perHand ? " per hand" : ""}, tussendoor of erna` : "Tussendoor of erna"} mark={`${e.times}x`} />)}
            {!p.rode && p.cardio.map((t) => (t.key === "ride_blocks" ? <Step key={t.key} n={2 + p.extras.length} title="Fietsen in korte blokken" sub="6 keer 1 minuut hard" mark="25 min" /> : <Step key={t.key} n={2 + p.extras.length} title="Rustig fietsen" mark="15 min" />))}
          </ol></Card>)}
      </Section>
      <StartButton session="gym" href="/sportschool/training" />
    </div>
  );
}
