import app from "$app/app.config";
import { navLabel } from "@/app-config";
import type { ReactNode } from "react";
import { CoachNotes } from "@/components/coach-notes";
import { GymWeeks } from "@/components/gym-weeks";
import { SetsPerMuscle } from "@/components/muscle-attention";
import { StrengthTrends } from "@/components/strength-trends";
import { Card, Empty, LinkButton, PageHeader, Section } from "@/components/ui";
import { strengthRows } from "@/lib/domain/arm-strength";
import { ASK, reply, type AskId, type Reply } from "@/lib/domain/focus";
import { analyse, type CoachData } from "@/lib/domain/insights";
import { muscleAttention, muscleSources, WEEK_DAYS } from "@/lib/domain/muscle-attention";
import { gymPlan, runPlan } from "@/lib/domain/plan";
import { contradicts } from "@/lib/domain/session-brief";
import { gymVisits } from "@/lib/domain/week-goal";
import { aiAvailable } from "@/server/ai";
import { getContext } from "@/server/context";
import { coachData, coachNotes } from "@/server/queries";

export const metadata = { title: "Coach" };

/** Een vraag met een beeld als antwoord. */
function Answer({ id, a, d }: { id: AskId; a: Reply; d: CoachData }) {
  const verdict = <><p data-testid="oordeel" className="display text-2xl">{a.verdict}</p><p className="mt-1 text-fg-2">{a.text}</p></>;
  let image: ReactNode = null;
  if (id === "genoeg") image = !d.aims.focus.length ? <GymWeeks {...gymVisits(d.activities, d.aims.strength, d.today)} className="border-0 bg-transparent p-0 shadow-none" title="Keer gym per week" /> : <SetsPerMuscle data={muscleAttention(d.activities, d.lifts, d.today, d.aims.focus).strength} week={muscleAttention(d.activities, d.lifts, d.today, d.aims.focus, WEEK_DAYS).strength} from={muscleSources(d.activities, d.lifts, d.today).strength} focus={d.aims.focus} />;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/coach", label: "Coach" }} title={ASK.find((x) => x.id === id)!.q} />
      <div className="space-y-3"><Card>{verdict}{image && <div className="mt-5">{image}</div>}</Card>
        {id === "sterker" && <StrengthTrends title="Per oefening" rows={strengthRows(d)} />}</div>
    </div>
  );
}

/** Wat de coach opvalt in je gegevens. Daaronder vragen met een beeld als antwoord. */
export default async function Coach({ searchParams }: { searchParams: Promise<{ vraag?: string }> }) {
  const ctx = await getContext(), { vraag } = await searchParams, [d, found] = await Promise.all([coachData(ctx), coachNotes(ctx.profileId, ctx.today)]);
  // Een bevinding met een ander advies dan het schema laten we weg.
  const signals = analyse(d), plan = { machines: gymPlan(d, signals).machines, run: runPlan(d, signals) }, notes = found && { ...found, items: found.items.filter((n) => !contradicts(n.step, n.title, plan)) };
  const asks = ASK.flatMap((x) => { const a = reply(x.id, d); return a ? [{ ...x, a }] : []; }), picked = asks.find((x) => x.id === vraag), chat = aiAvailable(ctx);
  if (picked) return <Answer id={picked.id} a={picked.a} d={d} />;
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/analyse", label: navLabel(app, "/analyse") }} title="Coach" />
      {notes && notes.items.length > 0 ? <CoachNotes notes={notes} /> : !asks.length && <Empty title="Nog niets opgevallen" text="Na een paar trainingen staat hier wat er in je gegevens opvalt." />}
      {(asks.length > 0 || chat) && <Section title="Vraag de coach"><div className="flex flex-wrap gap-2">{asks.map((x) => <LinkButton key={x.id} href={`/coach?vraag=${x.id}`}>{x.q}</LinkButton>)}{chat && <LinkButton href="/coach/chat">Eigen vraag</LinkButton>}</div></Section>}
    </div>
  );
}
