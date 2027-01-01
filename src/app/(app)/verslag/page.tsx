import { Fragment } from "react";
import { ChevronDown } from "lucide-react";
import { ActivityItem } from "@/components/activity-row";
import { CardioReport, FactLine, NextSteps, ReportNotes, StrengthReport } from "@/components/report";
import { RunInsights } from "@/components/run-insights";
import { NextRun } from "@/components/run-plan";
import { Empty, LinkButton, PageHeader, Rows } from "@/components/ui";
import { isDay } from "@/lib/domain/dates";
import { reportView } from "@/lib/domain/report-view";
import { lastDay } from "@/lib/domain/sport-tip";
import { dateShort } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData, listedActivities, reportNotes } from "@/server/queries";

export const metadata = { title: "Verslag" };
/** Verslag in beeld van één dag, ook waar een pushmelding naartoe wijst. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<{ dag?: string }> }) {
  const ctx = await getContext(), q = await searchParams, d = await coachData(ctx), day = isDay(q.dag) && q.dag <= ctx.today ? q.dag : lastDay(d), v = day ? reportView(d, day) : null, acts = v ? (await listedActivities(ctx.profileId)).filter((a) => a.date === day && !a.duplicateOf) : [], notes = v ? await reportNotes(ctx.profileId, day!) : [];
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: !day || day === ctx.today ? "/activiteiten" : `/activiteiten?dag=${day}`, label: "Activiteiten" }} title={v ? (v.strength && v.cardio.length ? "Je training" : v.report.title) : "Verslag"} actions={day && <span className="pb-1 text-sm text-fg-2">{day === ctx.today ? "Vandaag" : dateShort(day)}</span>} />
      {!v ? <Empty title="Nog geen verslag" text="Van deze dag staat er nog geen training in Movara. Kwam de melding net binnen, dan verschijnt hij zo vanzelf." action={<LinkButton href="/activiteiten">Naar activiteiten</LinkButton>} /> : <div className="-mt-1 space-y-3">
        {v.busy && <p role="status" className="rounded-xl bg-raised px-3 py-2 text-sm text-fg-2">Nog bezig? Wat je nu nog doet, komt er vanzelf bij.</p>}
        {v.fact && <FactLine fact={v.fact} />}
        <ReportNotes items={notes} />
        {v.strength && <StrengthReport v={v.strength} won={v.report.won.filter((t) => v.cardio.length === 0 || !/run|ride/.test(t.key))} />}
        {v.nextRun && <NextRun p={v.nextRun} />}
        {v.cardio.map((c, i) => <Fragment key={c.id}><CardioReport v={c} won={i ? [] : v.report.won.filter((t) => !v.strength || /run|ride/.test(t.key))} />{c.analysis && <RunInsights a={c.analysis} aim={d.aims.vo2max} />}</Fragment>)}
        <NextSteps items={v.next} />
        <details className="group pt-2"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1 text-sm font-medium text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden">Details en aanpassen<ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" /></summary>
          <Rows className="mt-1">{acts.map((a) => <ActivityItem key={a.id} a={a} today={ctx.today} showDate={false} />)}</Rows></details>
      </div>}
    </div>
  );
}
