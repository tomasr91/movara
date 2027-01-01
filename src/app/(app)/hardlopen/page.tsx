import { RunSummary } from "@/components/run-plan";
import { SessionTips, StartButton, WhyNext } from "@/components/session-brief";
import { PageHeader, Section } from "@/components/ui";
import { analyse } from "@/lib/domain/insights";
import { holdOff, nextUp } from "@/lib/domain/next-up";
import { runPlan } from "@/lib/domain/plan";
import { contradicts, tipsForNext } from "@/lib/domain/session-brief";
import { getContext } from "@/server/context";
import { coachData, sessionTips } from "@/server/queries";

export const metadata = { title: "Hardlopen" };
/** Vóór je begint: waar je op let en wat je gaat doen. Het scherm voor tijdens de loop zit achter Start training. */
export default async function RunBrief() {
  const ctx = await getContext(), [d, tips] = await Promise.all([coachData(ctx), sessionTips(ctx.profileId)]), next = nextUp(d, ctx.weekGoal), signals = analyse(d), p = runPlan(d, signals);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/", label: "Home" }} title="Hardlopen" />
      <WhyNext next={next.key === "run" ? next : null} hold={holdOff(d, "run", signals)} />
      <SessionTips tips={tipsForNext(tips, "run", d.activities, ctx.today).filter((t) => !contradicts(t.title, t.text, { machines: [], run: p }))} />
      <Section title="Je training"><RunSummary p={p} /></Section>
      <StartButton session="run" href="/hardlopen/training" />
    </div>
  );
}
