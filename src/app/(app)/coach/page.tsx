import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { ChoiceCard, FollowCard } from "@/components/coach";
import { CoachNotes } from "@/components/coach-notes";
import { StartFocus, StopFocus } from "@/components/coach-client";
import { SetsPerMuscle } from "@/components/muscle-attention";
import { StrengthTrends } from "@/components/strength-trends";
import { Card, Empty, LinkButton, PageHeader, Section } from "@/components/ui";
import { strengthRows } from "@/lib/domain/arm-strength";
import { addDays } from "@/lib/domain/dates";
import { ASK, focusChoices, reply, result, type AskId, type Choice, type Reply } from "@/lib/domain/focus";
import type { CoachData } from "@/lib/domain/insights";
import { muscleAttention, muscleSources } from "@/lib/domain/muscle-attention";
import { aiAvailable } from "@/server/ai";
import { currentFocus, evaluateFocus } from "@/server/coach";
import { getContext } from "@/server/context";
import { coachData, coachNotes, recommendations } from "@/server/queries";

export const metadata = { title: "Coach" };

const CHOOSE = "Kies één ding voor de komende 3 weken";
/** Een vraag met een beeld als antwoord. */
function Answer({ id, a, d, work }: { id: AskId; a: Reply; d: CoachData; /** Spier om aan te beginnen, zolang je nog niets volgt. */ work: Choice | null }) {
  const verdict = <><p data-testid="oordeel" className="display text-2xl">{a.verdict}</p><p className="mt-1 text-fg-2">{a.text}</p></>;
  let image: ReactNode = null;
  if (id === "genoeg") image = <SetsPerMuscle data={muscleAttention(d.activities, d.lifts, d.today, d.aims.focus).strength} from={muscleSources(d.activities, d.lifts, d.today).strength} />;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/coach", label: "Coach" }} title={ASK.find((x) => x.id === id)!.q} />
      <div className="space-y-3"><Card>{verdict}{image && <div className="mt-5">{image}</div>}</Card>
        {id === "sterker" && <StrengthTrends rows={strengthRows(d)} />}
        {id === "genoeg" && work && <StartFocus metric={work.metric}><span className="flex items-center justify-between font-semibold">Werk 3 weken aan: {work.title.toLowerCase()}<ChevronRight aria-hidden className="size-5 text-fg-3" strokeWidth={1.75} /></span></StartFocus>}</div>
    </div>
  );
}

/** Eén ding voor drie weken: kiezen, volgen en dan de uitkomst. Daaronder vragen met een beeld als antwoord. */
export default async function Coach({ searchParams }: { searchParams: Promise<{ vraag?: string; kies?: string }> }) {
  const ctx = await getContext(), { vraag, kies } = await searchParams; await evaluateFocus(ctx);
  const [d, focus, all, notes] = await Promise.all([coachData(ctx), currentFocus(ctx), recommendations(ctx.profileId), coachNotes(ctx.profileId, ctx.today)]), choices = focusChoices(d).filter((c) => c.metric !== focus?.metric);
  const asks = ASK.flatMap((x) => { const a = reply(x.id, d); return a ? [{ ...x, a }] : []; }), picked = asks.find((x) => x.id === vraag);
  if (picked) return Answer({ id: picked.id, a: picked.a, d, work: focus ? null : (choices.find((c) => c.metric.startsWith("sets:")) ?? null) });
  const seen = !kies && notes?.items.length ? notes : null, pick = !focus || !!kies, last = focus ? undefined : all.find((r) => r.status === "evaluated" && r.evaluations.at(-1)!.evaluatedOn > addDays(ctx.today, -14)), ev = last?.evaluations.at(-1);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={focus && kies ? { href: "/coach", label: "Coach" } : { href: "/analyse", label: "Analyse" }} title={focus && kies ? "Kies iets anders" : "Coach"} sub={pick && choices.length > 0 && !seen ? CHOOSE : undefined} />
      {seen && <CoachNotes notes={seen} />}
      {seen && <h2 className="mb-3 mt-9 text-xl">{pick ? CHOOSE : "Waar je aan werkt"}</h2>}
      {last && ev && <p data-testid="uitkomst" className="mb-4 rounded-2xl border bg-card px-4 py-3 font-medium">{result(last.title, last.metric, last.baseline, ev.value)}.</p>}
      {pick ? <>{choices.length > 0 ? <div className="space-y-3">{choices.map((c, i) => <ChoiceCard key={c.metric} c={c} best={i === 0 && !focus} />)}</div> : <Empty title={focus ? "Er is nu niets anders" : "Nog niets om aan te werken"} text={focus ? "Movara ziet verder geen duidelijk punt." : "Na een paar trainingen met sets staat hier waar je winst kunt halen."} />}
        {focus && <div className="mt-3 text-center"><StopFocus>Stoppen met {focus.title.toLowerCase()}</StopFocus></div>}</>
        : <><FollowCard t={focus} /><div className="mt-2 text-center"><LinkButton href="/coach?kies=1" variant="ghost">Kies iets anders</LinkButton></div></>}
      {!kies && asks.length > 0 && <Section title="Vraag de coach"><div className="flex flex-wrap gap-2">{asks.map((x) => <LinkButton key={x.id} href={`/coach?vraag=${x.id}`}>{x.q}</LinkButton>)}{aiAvailable(ctx) && <LinkButton href="/coach/chat">Eigen vraag</LinkButton>}</div></Section>}
    </div>
  );
}
