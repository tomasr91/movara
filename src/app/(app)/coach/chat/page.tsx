import { asc, eq } from "drizzle-orm";
import Link from "~/link";
import { Chat } from "@/components/coach-client";
import { Card, PageHeader } from "@/components/ui";
import { db, schema as s } from "@/db";
import { aiAvailable } from "@/server/ai";
import { getContext } from "@/server/context";
import { KEY_HOW } from "@/server/keys";

export const metadata = { title: "Eigen vraag" };
/** Een vrije vraag, beantwoord door AI. Staat alleen in beeld als je daar een sleutel voor hebt. */
export default async function ChatPage() {
  const ctx = await getContext(), ai = aiAvailable(ctx);
  const msgs = ai ? (await db.select({ role: s.coachMessages.role, content: s.coachMessages.content }).from(s.coachMessages).where(eq(s.coachMessages.profileId, ctx.profileId)).orderBy(asc(s.coachMessages.createdAt), asc(s.coachMessages.id))).slice(-40) as { role: "user" | "assistant"; content: string }[] : [];
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/coach", label: "Lange termijn" }} title="Eigen vraag" />
      {ai ? <Chat initial={msgs} /> : <Card><p className="text-fg-2">Hiervoor gebruikt Movara de AI van Anthropic. Dat staat nu uit. {KEY_HOW} en laat AI aan staan bij <Link href="/instellingen" className="underline underline-offset-4">Instellingen</Link>.</p></Card>}
    </div>
  );
}
