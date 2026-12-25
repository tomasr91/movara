"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { metric } from "@/lib/domain/insights";
import { action, UserError } from "../action";
import { evaluationDate } from "../coach";
import { coachData } from "../queries";

const Id = z.object({ id: z.uuid() });
export const dismissInsight = action(Id, async (i, ctx) => { await db.update(s.coachInsights).set({ dismissedAt: new Date() }).where(and(eq(s.coachInsights.id, i.id), eq(s.coachInsights.profileId, ctx.profileId))); });

/** Neemt een advies aan en legt de beginwaarde vast, zodat het effect later te beoordelen is. */
export const acceptAdvice = action(Id, async (i, ctx) => {
  const [n] = await db.select().from(s.coachInsights).where(and(eq(s.coachInsights.id, i.id), eq(s.coachInsights.profileId, ctx.profileId)));
  if (!n) throw new UserError("Dit inzicht bestaat niet meer.");
  const open = await db.select({ metric: s.coachRecommendations.metric, title: s.coachRecommendations.title }).from(s.coachRecommendations).where(and(eq(s.coachRecommendations.profileId, ctx.profileId), eq(s.coachRecommendations.status, "open")));
  if (open.some((o) => (n.metric ? o.metric === n.metric : o.title === n.title))) throw new UserError("Je werkt al aan dit advies.");
  if (open.length >= 3) throw new UserError("Je hebt al drie adviezen lopen. Rond er eerst een af.");
  const m = n.metric ? metric(await coachData(ctx), n.metric) : null, evaluateOn = evaluationDate(ctx.today);
  await db.insert(s.coachRecommendations).values({ profileId: ctx.profileId, insightId: n.id, title: n.title, action: n.nextStep, metric: n.metric, baseline: m?.value ?? null, startedOn: ctx.today, evaluateOn });
  return { evaluateOn };
});
const own = (id: string, profileId: string) => and(eq(s.coachRecommendations.id, id), eq(s.coachRecommendations.profileId, profileId));
export const stopAdvice = action(Id, async (i, ctx) => { await db.update(s.coachRecommendations).set({ status: "stopped" }).where(own(i.id, ctx.profileId)); });
export const extendAdvice = action(Id, async (i, ctx) => { await db.update(s.coachRecommendations).set({ status: "open", evaluateOn: evaluationDate(ctx.today) }).where(own(i.id, ctx.profileId)); });
export const clearChat = action(z.object({}), async (_, ctx) => { await db.delete(s.coachMessages).where(eq(s.coachMessages.profileId, ctx.profileId)); });
