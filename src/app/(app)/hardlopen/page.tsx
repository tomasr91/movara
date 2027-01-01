import { RunSummary } from "@/components/run-plan";
import { SessionTips, StartButton, WhyNext } from "@/components/session-brief";
import { PageHeader, Section } from "@/components/ui";
import { analyse } from "@/lib/domain/insights";
import { holdOff, nextUp } from "@/lib/domain/next-up";
import { runPlan } from "@/lib/domain/plan";
import { tipsForNext } from "@/lib/domain/session-brief";
import { getContext } from "@/server/context";
import { coachData, sessionTips } from "@/server/queries";

export const metadata = { title: "Hardlopen" };
/** Vóór je begint: waar je op let en wat je gaat doen. Het scherm voor tijdens de loop zit achter Start training. */
export default async function RunBrief() {
  const ctx = await getContext(), [d, tips] = await Promise.all([coachData(ctx), sessionTips(ctx.profileId)]), next = nextUp(d, ctx.weekGoal), signals = analyse(d);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/", label: "Home" }} title="Hardlopen" />
      <WhyNext next={next.key === "run" ? next : null} hold={holdOff(d, "run", signals)} />
      <SessionTips tips={tipsForNext(tips, "run", d.activities, ctx.today)} />
      <Section title="Je training"><RunSummary p={runPlan(d, signals)} /></Section>
      <StartButton session="run" href="/hardlopen/training" />
    </div>
  );
}
