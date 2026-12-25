import { asc, eq } from "drizzle-orm";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Chat } from "@/components/coach-client";
import { InsightCard } from "@/components/insight";
import { CoachTabs } from "@/components/tabs";
import { Card, KeyValues, PageHeader, Rows, Section } from "@/components/ui";
import { db, schema as s } from "@/db";
import { answer, QUESTIONS } from "@/lib/domain/insights";
import { aiAvailable } from "@/server/ai";
import { KEY_HOW } from "@/server/keys";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Vraag de coach" };
export default async function ChatPage({ searchParams }: { searchParams: Promise<{ vraag?: string }> }) {
  const ctx = await getContext(), id = (await searchParams).vraag, picked = QUESTIONS.find((x) => x.id === id) ?? null, a = picked ? answer(picked.id, await coachData(ctx)) : null, ai = aiAvailable(ctx);
  const msgs = ai ? (await db.select({ role: s.coachMessages.role, content: s.coachMessages.content }).from(s.coachMessages).where(eq(s.coachMessages.profileId, ctx.profileId)).orderBy(asc(s.coachMessages.createdAt), asc(s.coachMessages.id))).slice(-40) as { role: "user" | "assistant"; content: string }[] : [];
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Coach" /><CoachTabs />
      {picked && a && <div className="mb-8" id="antwoord"><h2 className="display text-xl leading-snug">{picked.q}</h2><p className="mt-2 text-base">{a.text}</p>
        {a.facts.length > 0 && <Card className="mt-4"><KeyValues rows={a.facts} /></Card>}
        {a.insights.length > 0 && <div className="mt-4 space-y-3">{a.insights.map((i, n) => <InsightCard key={i.key} i={i} open={n === 0} />)}</div>}</div>}
      <Section title={picked ? "Andere vragen" : "Vragen over jouw gegevens"} sub="Antwoord volgt direct uit je registraties"><Rows>{QUESTIONS.filter((x) => x !== picked).map((x) => <Link key={x.id} href={`/coach/chat?vraag=${x.id}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 hover:bg-raised">{x.q}<ChevronRight className="size-4 shrink-0 text-fg-3" /></Link>)}</Rows></Section>
      <Section title="Eigen vraag" sub={ai ? "Beantwoord door AI, met een berekende samenvatting van je gegevens" : undefined}>{ai ? <Chat initial={msgs} /> : <Card><p className="text-fg-2">Voor vrije vragen gebruikt Movara de AI van Anthropic. Dat staat nu uit. {KEY_HOW} en laat AI aan staan bij <Link href="/instellingen" className="underline underline-offset-4">Instellingen</Link>. De vragen hierboven werken altijd.</p></Card>}</Section>
    </div>
  );
}
