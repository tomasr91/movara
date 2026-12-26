import Link from "next/link";
import { InsightActions } from "@/components/coach-client";
import { InsightCard, ToneIcon } from "@/components/insight";
import { CoachTabs } from "@/components/tabs";
import { Card, Empty, LinkButton, PageHeader, Section } from "@/components/ui";
import { topTip } from "@/lib/domain/top-tip";
import { weekTip } from "@/lib/domain/week-tip";
import { ensureInsights } from "@/server/coach";
import { getContext } from "@/server/context";
import { coachData, latestInsights, recommendations } from "@/server/queries";

export const metadata = { title: "Coach" };
export default async function Coach() {
  const ctx = await getContext(); await ensureInsights(ctx);
  const [all, adv, d] = await Promise.all([latestInsights(ctx.profileId), recommendations(ctx.profileId), coachData(ctx)]), open = adv.filter((a) => a.status === "open"), busy = (i: (typeof all)[number]) => open.some((o) => (i.metric ? o.metric === i.metric : o.title === i.title));
  const att = all.filter((i) => i.tone === "attention"), top: typeof all = [];
  // Eerst één punt per onderwerp, zodat de top drie niet over hetzelfde gaat.
  for (const i of att) if (top.length < 3 && !top.some((t) => t.topic === i.topic)) top.push(i);
  for (const i of att) if (top.length < 3 && !top.includes(i)) top.push(i);
  const rest = att.filter((i) => !top.includes(i)), good = all.filter((i) => i.tone !== "attention"), card = (i: (typeof all)[number], act = true) => <InsightCard key={i.id} i={i} actions={act ? <InsightActions id={i.id} busy={busy(i)} /> : undefined} />;
  // De tip over je week staat alleen los als hij iets toevoegt aan de inzichten hieronder.
  const week = weekTip(d.activities, d.lifts, ctx.today), tip = topTip(all, { weight: !!ctx.weight }, week), show = tip === week || !all.length;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Coach" /><CoachTabs />
      {show && <Card className="mb-6"><h2 className="text-sm font-medium text-fg-2">{tip === week ? "Voor je volgende training" : "Om te beginnen"}</h2><Link href={tip.href} className="mt-1 flex gap-3"><ToneIcon tone={tip.tone} /><span><span className="block text-lg font-semibold leading-snug">{tip.title}</span><span className="mt-1 block text-fg-2">{tip.why}</span><span className="mt-2 block font-medium">{tip.step}</span></span></Link></Card>}
      {!all.length ? <Empty title="Nog te weinig gegevens" text="De coach kijkt naar je training, voeding, gewicht en herstel. Na ongeveer vier weken registreren kan hij patronen zien." action={<LinkButton href="/coach/chat">Vragen bekijken</LinkButton>} /> : <>
        {open.length > 0 && <p className="mb-5 text-fg-2">Je werkt aan {open.length} {open.length === 1 ? "advies" : "adviezen"}. <Link href="/coach/adviezen" className="font-medium text-fg underline underline-offset-4">Bekijk voortgang</Link></p>}
        {top.length > 0 && <Section title={top.length === 1 ? "Belangrijkste verbeterpunt" : `${top.length === 2 ? "Twee" : "Drie"} belangrijkste verbeterpunten`}><div className="space-y-3">{top.map((i) => card(i))}</div></Section>}
        {good.length > 0 && <Section title="Gaat goed"><div className="space-y-3">{good.map((i) => card(i, false))}</div></Section>}
        {rest.length > 0 && <details className="mt-8"><summary className="flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-4">{rest.length === 1 ? "Nog één signaal" : `Nog ${rest.length} signalen`}</summary><div className="mt-3 space-y-3">{rest.map((i) => card(i))}</div></details>}
      </>}
      <p className="mt-6 text-sm text-fg-3">Deze inzichten volgen uit vaste rekenregels over je eigen gegevens en worden elke dag opnieuw berekend. Ze vervangen geen arts of fysiotherapeut.</p>
    </div>
  );
}
