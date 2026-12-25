import "server-only";
import { and, eq, lte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { addDays } from "@/lib/domain/dates";
import { analyse, judge, metric } from "@/lib/domain/insights";
import { stableId } from "@/lib/uuid";
import type { Ctx } from "./context";
import { coachData } from "./queries";

/**
 * Ververst de inzichten van vandaag als de gegevens veranderd zijn, en beoordeelt adviezen waarvan de
 * evaluatiedatum bereikt is. Oudere inzichten blijven als historie staan.
 */
export async function ensureInsights(ctx: Ctx): Promise<number> {
  const mine = and(eq(s.coachInsights.profileId, ctx.profileId), eq(s.coachInsights.generatedOn, ctx.today), eq(s.coachInsights.origin, "rules"));
  const data = await coachData(ctx), found = analyse(data);
  const [stored, due] = await Promise.all([
    db.select({ key: s.coachInsights.key, observation: s.coachInsights.observation }).from(s.coachInsights).where(mine),
    db.select().from(s.coachRecommendations).where(and(eq(s.coachRecommendations.profileId, ctx.profileId), eq(s.coachRecommendations.status, "open"), lte(s.coachRecommendations.evaluateOn, ctx.today))),
  ]);
  const print = (xs: { key: string; observation: string }[]) => xs.map((x) => `${x.key}|${x.observation}`).sort().join("\n");
  if (!due.length && print(stored) === print(found)) return found.length;
  await db.transaction(async (tx) => {
    // Wegstemmen geldt twee weken voor hetzelfde signaal.
    const hidden = new Set((await tx.select({ key: s.coachInsights.key }).from(s.coachInsights)
      .where(and(eq(s.coachInsights.profileId, ctx.profileId), sql`${s.coachInsights.dismissedAt} > now() - interval '14 days'`))).map((r) => r.key));
    const keep = new Set(found.map((f) => f.key));
    for (const old of await tx.select({ id: s.coachInsights.id, key: s.coachInsights.key }).from(s.coachInsights).where(mine)) if (!keep.has(old.key)) await tx.delete(s.coachInsights).where(eq(s.coachInsights.id, old.id));
    for (const i of found) {
      await tx.insert(s.coachInsights).values({ ...i, id: stableId(`inzicht:${ctx.profileId}:${i.key}:${ctx.today}`), profileId: ctx.profileId, generatedOn: ctx.today, dismissedAt: hidden.has(i.key) ? new Date() : null })
        .onConflictDoUpdate({ target: [s.coachInsights.profileId, s.coachInsights.key, s.coachInsights.generatedOn], set: { ...i } });
    }
    for (const r of due) {
      const m = r.metric ? metric(data, r.metric) : null;
      await tx.insert(s.coachEvaluations).values({ recommendationId: r.id, evaluatedOn: ctx.today, value: m?.value ?? null, outcome: judge(r.baseline, m) });
      await tx.update(s.coachRecommendations).set({ status: "evaluated" }).where(eq(s.coachRecommendations.id, r.id));
    }
  });
  return found.length;
}
export const EVALUATE_AFTER_DAYS = 21;
export const evaluationDate = (today: string) => addDays(today, EVALUATE_AFTER_DAYS);
