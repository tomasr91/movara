import "server-only";
import { and, eq, lte } from "drizzle-orm";
import { cache } from "react";
import { db, schema as s } from "@/db";
import { addDays } from "@/lib/domain/dates";
import { FOCUS_WEEKS, focusValue, track } from "@/lib/domain/focus";
import { judge, metric } from "@/lib/domain/insights";
import type { Ctx } from "./context";
import { coachData, recommendations } from "./queries";

/** Beoordeelt wat je koos zodra de drie weken om zijn. Geeft terug hoeveel dat er waren. */
export async function evaluateFocus(ctx: Ctx): Promise<number> {
  const due = await db.select().from(s.coachRecommendations).where(and(eq(s.coachRecommendations.profileId, ctx.profileId), eq(s.coachRecommendations.status, "open"), lte(s.coachRecommendations.evaluateOn, ctx.today)));
  if (!due.length) return 0;
  const data = await coachData(ctx);
  await db.transaction(async (tx) => {
    for (const r of due) {
      const m = r.metric ? metric(data, r.metric) : null, value = focusValue(data, r);
      await tx.insert(s.coachEvaluations).values({ recommendationId: r.id, evaluatedOn: ctx.today, value, outcome: judge(r.baseline, m && { ...m, value }) });
      await tx.update(s.coachRecommendations).set({ status: "evaluated" }).where(eq(s.coachRecommendations.id, r.id));
    }
  });
  return due.length;
}
export const evaluationDate = (today: string) => addDays(today, FOCUS_WEEKS * 7);

/** Waar je nu aan werkt, met hoe het gaat. */
export const currentFocus = cache(async (ctx: Ctx) => {
  const open = (await recommendations(ctx.profileId)).filter((r) => r.status === "open" && r.evaluateOn > ctx.today);
  if (!open.length) return null;
  const d = await coachData(ctx);
  for (const r of open) { const t = track(d, r); if (t) return { id: r.id, ...t }; }
  return null;
});
