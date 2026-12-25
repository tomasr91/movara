import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { aiAvailable, aiError, chatStream } from "@/server/ai";
import { KEY_HOW } from "@/server/keys";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const maxDuration = 120;
/** Streamt het antwoord als regels JSON. Een gesprek wordt pas bewaard als het antwoord compleet is. */
export async function POST(req: Request) {
  const ctx = await getContext();
  // Alleen verzoeken vanaf de eigen pagina.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) return Response.json({ error: "Niet toegestaan" }, { status: 403 });
  if (!aiAvailable(ctx)) return Response.json({ error: `AI staat uit. ${KEY_HOW} en zet AI aan bij Instellingen.` }, { status: 503 });
  const body = z.object({ message: z.string().trim().min(1).max(2000) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Stel een vraag van maximaal 2000 tekens." }, { status: 422 });
  const [data, old] = await Promise.all([coachData(ctx), db.select({ role: s.coachMessages.role, content: s.coachMessages.content }).from(s.coachMessages).where(eq(s.coachMessages.profileId, ctx.profileId)).orderBy(asc(s.coachMessages.createdAt), asc(s.coachMessages.id))]);
  const stream = chatStream(data, [...(old.slice(-20) as { role: "user" | "assistant"; content: string }[]), { role: "user", content: body.data.message }], req.signal), enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(c) {
      const send = (o: object) => { try { c.enqueue(enc.encode(`${JSON.stringify(o)}\n`)); } catch { /* lezer is weg */ } };
      try {
        stream.on("text", (t) => send({ t }));
        const m = await stream.finalMessage(), text = m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
        if (m.stop_reason === "refusal") send({ error: "Op deze vraag kan de coach geen antwoord geven. Stel hem anders." });
        else if (!text.trim()) send({ error: "Er kwam geen antwoord. Probeer het opnieuw." });
        else {
          // De definitieve tekst is leidend, ook als onderweg van model is gewisseld.
          send({ reset: true, t: m.stop_reason === "max_tokens" ? `${text}\n\n(Antwoord afgekapt.)` : text });
          const now = Date.now();
          await db.insert(s.coachMessages).values([{ profileId: ctx.profileId, role: "user", content: body.data.message, createdAt: new Date(now) }, { profileId: ctx.profileId, role: "assistant", content: text, createdAt: new Date(now + 1) }]);
        }
      } catch (e) { if (!req.signal.aborted) { console.error("[ai]", e instanceof Error ? e.message : e); send({ error: aiError(e) }); } }
      finally { try { c.close(); } catch { /* al gesloten */ } }
    },
    cancel() { stream.abort(); },
  }), { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
