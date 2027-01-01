"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { focusChoices, track } from "@/lib/domain/focus";
import { action, UserError } from "../action";
import { evaluationDate } from "../coach";
import { coachData } from "../queries";

const open = (profileId: string) => and(eq(s.coachRecommendations.profileId, profileId), eq(s.coachRecommendations.status, "open"));
/** Begint met één ding en legt de stand van nu vast. Waar je al aan werkte, stopt daarmee. */
export const startFocus = action(z.object({ metric: z.string().max(80) }), async (i, ctx) => {
  const d = await coachData(ctx), c = focusChoices(d).find((x) => x.metric === i.metric);
  if (!c) throw new UserError("Deze keuze past niet meer bij je laatste gegevens. Kies opnieuw.");
  const row = { title: c.title, metric: c.metric, baseline: c.value, startedOn: ctx.today, evaluateOn: evaluationDate(ctx.today) };
  await db.transaction(async (tx) => {
    await tx.update(s.coachRecommendations).set({ status: "stopped" }).where(open(ctx.profileId));
    await tx.insert(s.coachRecommendations).values({ ...row, profileId: ctx.profileId, action: track(d, row)?.step ?? c.title });
  });
});
export const stopFocus = action(z.object({}), async (_, ctx) => { await db.update(s.coachRecommendations).set({ status: "stopped" }).where(open(ctx.profileId)); });
export const clearChat = action(z.object({}), async (_, ctx) => { await db.delete(s.coachMessages).where(eq(s.coachMessages.profileId, ctx.profileId)); });
