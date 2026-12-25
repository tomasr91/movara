import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { bearerOk } from "@/lib/auth";
import { isDay } from "@/lib/domain/dates";
import { sportSlug } from "@/lib/domain/track-file";
import { importActivities } from "@/server/activities";
import { loadContext, sourceId } from "@/server/context";
import { rebuildRecords } from "@/server/records";

/** Ontvangt gegevens van Apple Opdrachten of een Health Connect-app. Zie docs/INTEGRATIES.md. */
const day = z.string().refine(isDay, "Datum moet JJJJ-MM-DD zijn");
const Body = z.object({
  source: z.enum(["apple_health", "health_connect", "api"]).default("api"),
  activities: z.array(z.object({
    id: z.string().min(1).max(200), sport: z.string().max(80), start: z.iso.datetime({ offset: true }), duration_s: z.number().positive().max(172_800), distance_m: z.number().min(0).max(1_000_000).nullish(),
    title: z.string().max(120).nullish(), avg_hr: z.number().min(25).max(250).nullish(), max_hr: z.number().min(25).max(250).nullish(), calories: z.number().min(0).max(30_000).nullish(), elevation_m: z.number().min(0).max(20_000).nullish(),
  })).max(1000).default([]),
  weights: z.array(z.object({ date: day, kg: z.number().min(25).max(350) })).max(1000).default([]),
  sleep: z.array(z.object({ date: day, minutes: z.number().int().min(0).max(1440) })).max(1000).default([]),
  steps: z.array(z.object({ date: day, steps: z.number().int().min(0).max(200_000) })).max(1000).default([]),
});

export async function POST(req: Request) {
  if (!(await bearerOk(req.headers.get("authorization"), process.env.IMPORT_TOKEN))) return Response.json({ error: "Ongeldig token" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Ongeldige invoer", issues: parsed.error.issues.slice(0, 5).map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 422 });
  const b = parsed.data, ctx = await loadContext(false), profileId = ctx.profileId, r0 = (x: number | null | undefined) => (x === null || x === undefined ? null : Math.round(x));
  const activities = await db.transaction(async (tx) => {
    const source = await sourceId(tx, profileId, b.source);
    const sum = await importActivities(tx, ctx, b.source, b.activities.map((a) => ({
      externalId: a.id, typeSlug: sportSlug(a.sport), title: a.title ?? null, startedAt: new Date(a.start), durationS: Math.max(1, Math.round(a.duration_s)), distanceM: r0(a.distance_m) || null,
      avgHr: r0(a.avg_hr), maxHr: r0(a.max_hr), calories: r0(a.calories), elevationM: r0(a.elevation_m), raw: a,
    })));
    // Zelf ingevulde waarden winnen; stappen zijn een dagtotaal en worden bijgewerkt.
    if (b.weights.length) await tx.insert(s.bodyWeights).values(b.weights.map((w) => ({ profileId, localDate: w.date, weightKg: w.kg }))).onConflictDoNothing();
    if (b.sleep.length) await tx.insert(s.sleepRecords).values(b.sleep.map((x) => ({ profileId, localDate: x.date, minutes: x.minutes }))).onConflictDoNothing();
    for (const x of b.steps) await tx.insert(s.dailyMovement).values({ profileId, localDate: x.date, steps: x.steps }).onConflictDoUpdate({ target: [s.dailyMovement.profileId, s.dailyMovement.localDate], set: { steps: x.steps } });
    await tx.update(s.activitySources).set({ status: "ok", lastSyncAt: sql`now()` as never, lastError: null, lastResult: `${sum.added} nieuw, ${sum.duplicates} mogelijk dubbel` }).where(eq(s.activitySources.id, source));
    await rebuildRecords(tx, profileId);
    return sum;
  });
  return Response.json({ ok: true, activities, weights: b.weights.length, sleep: b.sleep.length, steps: b.steps.length });
}
