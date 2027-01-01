import { and, eq, gte, inArray, isNull, lte, ne, notExists, sql } from "drizzle-orm";
import { schema as s, type Tx } from "@/db";
import { isDuplicate, walkCounts } from "@/lib/domain/activity-stats";
import { dayInZone } from "@/lib/domain/dates";
import type { Category } from "@/lib/domain/types";
import type { HrZones, Split } from "@/db/schema";
import { stableId } from "@/lib/uuid";
import { sourceId, type Ctx } from "./context";

export type IncomingActivity = {
  externalId: string; typeSlug: string; title: string | null; startedAt: Date; durationS: number; distanceM: number | null;
  avgHr: number | null; maxHr: number | null; calories: number | null; elevationM: number | null;
  splits?: Split[] | null; vo2max?: number | null; hrZones?: HrZones | null; gpsOff?: boolean | null; route?: [number, number][] | null; raw?: unknown;
};

/** Zoekt een bestaande activiteit die dezelfde sessie lijkt te zijn. */
export async function findDuplicate(tx: Tx, profileId: string, a: { id?: string; category: Category; startedAt: Date; durationS: number; distanceM: number | null }) {
  const near = await tx.select({ id: s.activities.id, startedAt: s.activities.startedAt, durationS: s.activities.durationS, distanceM: s.activities.distanceM, category: s.activityTypes.category })
    .from(s.activities).innerJoin(s.activityTypes, eq(s.activityTypes.id, s.activities.typeId))
    .where(and(
      eq(s.activities.profileId, profileId), isNull(s.activities.deletedAt), isNull(s.activities.duplicateOf), a.id ? ne(s.activities.id, a.id) : undefined,
      // Twee trainingen die je zelf in Movara deed, zijn nooit elkaars dubbele.
      a.id ? notExists(tx.select({ id: s.workouts.id }).from(s.workouts).where(eq(s.workouts.activityId, s.activities.id))) : undefined,
      // Losse sets horen bij een training en zijn er nooit een kopie van.
      sql`coalesce(${s.activities.externalId}, '') not like 'sets:%'`,
      gte(s.activities.startedAt, new Date(a.startedAt.getTime() - 86_400_000)), lte(s.activities.startedAt, new Date(a.startedAt.getTime() + a.durationS * 1000)),
    ));
  return near.find((n) => isDuplicate({ id: "nieuw", ...a }, { ...n, category: n.category as Category }))?.id ?? null;
}

/** Dezelfde sessie van twee bronnen: `id` (met sets) wint en neemt hartslag en calorieën over van de ander. */
export async function preferOver(tx: Tx, id: string, twin: string) {
  const [m] = await tx.select().from(s.activityMetrics).where(eq(s.activityMetrics.activityId, twin));
  if (m) await tx.update(s.activityMetrics).set({ avgHr: m.avgHr, maxHr: m.maxHr, calories: m.calories }).where(eq(s.activityMetrics.activityId, id));
  await tx.update(s.activities).set({ duplicateOf: id }).where(eq(s.activities.id, twin));
}

export function countsAsSport(type: { category: string; isDailyMovement: boolean }, a: { durationS: number; distanceM: number | null }, ctx: Ctx) {
  if (type.isDailyMovement) return false;
  return type.category !== "walk" || walkCounts(a, { minutes: ctx.settings.walkMinMinutes, km: ctx.settings.walkMinKm });
}

export type ImportSummary = { added: number; updated: number; unchanged: number; duplicates: number };

/**
 * Slaat activiteiten van een externe bron op. Handmatig gecorrigeerde en
 * verwijderde activiteiten blijven zoals de gebruiker ze heeft achtergelaten.
 */
export async function importActivities(tx: Tx, ctx: Ctx, kind: string, items: IncomingActivity[]): Promise<ImportSummary> {
  const out: ImportSummary = { added: 0, updated: 0, unchanged: 0, duplicates: 0 };
  if (!items.length) return out;
  const source = await sourceId(tx, ctx.profileId, kind);
  const types = new Map((await tx.select().from(s.activityTypes).where(isNull(s.activityTypes.profileId))).map((t) => [t.slug, t]));
  for (const i of items) {
    const long = i.typeSlug === "wandelen" && (i.distanceM ?? 0) >= ctx.settings.longWalkKm * 1000;
    const type = types.get(long ? "lange-wandeling" : i.typeSlug) ?? types.get("overig")!;
    const base = {
      typeId: type.id, title: i.title, startedAt: i.startedAt, timezone: ctx.tz, localDate: dayInZone(i.startedAt, ctx.tz), durationS: i.durationS, distanceM: i.distanceM,
      countsAsSport: countsAsSport(type, i, ctx),
    };
    const metrics = { avgHr: i.avgHr, maxHr: i.maxHr, calories: i.calories, elevationM: i.elevationM, splits: i.splits ?? null, vo2max: i.vo2max ?? null, hrZones: i.hrZones ?? null, gpsOff: i.gpsOff ?? null, route: i.route ?? null, raw: i.raw ?? null };
    const [existing] = await tx.select().from(s.activities).where(and(eq(s.activities.sourceId, source), eq(s.activities.externalId, i.externalId)));
    if (existing) {
      const same = existing.durationS === i.durationS && existing.distanceM === i.distanceM && existing.title === i.title && existing.startedAt.getTime() === i.startedAt.getTime();
      if (existing.editedAt || existing.deletedAt || same) {
        // Kilometers, zones en VO2 max kunnen later binnenkomen dan de activiteit zelf, en raken niet aan wat je zelf aanpaste.
        const extra = Object.fromEntries((["splits", "vo2max", "hrZones", "gpsOff"] as const).flatMap((k) => (metrics[k] ? [[k, metrics[k]]] : [])));
        if (!existing.deletedAt && Object.keys(extra).length) await tx.update(s.activityMetrics).set(extra).where(eq(s.activityMetrics.activityId, existing.id));
        out.unchanged++; continue;
      }
      await tx.update(s.activities).set(base).where(eq(s.activities.id, existing.id));
      await tx.update(s.activityMetrics).set(metrics).where(eq(s.activityMetrics.activityId, existing.id));
      out.updated++;
      continue;
    }
    const duplicateOf = await findDuplicate(tx, ctx.profileId, { category: type.category as Category, startedAt: i.startedAt, durationS: i.durationS, distanceM: i.distanceM });
    const [a] = await tx.insert(s.activities).values({ ...base, id: stableId(`activiteit:${source}:${i.externalId}`), profileId: ctx.profileId, sourceId: source, externalId: i.externalId, duplicateOf }).returning({ id: s.activities.id });
    await tx.insert(s.activityMetrics).values({ activityId: a.id, ...metrics });
    if (duplicateOf) out.duplicates++; else out.added++;
  }
  return out;
}

/** Na het wijzigen van de wandeldrempels: opnieuw bepalen wat meetelt. */
export async function recountWalks(tx: Tx, ctx: Ctx) {
  const rows = await tx.select({ id: s.activities.id, durationS: s.activities.durationS, distanceM: s.activities.distanceM, counts: s.activities.countsAsSport, category: s.activityTypes.category, isDailyMovement: s.activityTypes.isDailyMovement })
    .from(s.activities).innerJoin(s.activityTypes, eq(s.activityTypes.id, s.activities.typeId)).where(and(eq(s.activities.profileId, ctx.profileId), eq(s.activityTypes.category, "walk")));
  for (const v of [true, false]) {
    const ids = rows.filter((r) => r.counts !== v && countsAsSport(r, r, ctx) === v).map((r) => r.id);
    if (ids.length) await tx.update(s.activities).set({ countsAsSport: v }).where(inArray(s.activities.id, ids));
  }
}
