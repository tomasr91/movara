"use server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s, type Tx } from "@/db";
import { slugify } from "@/db/reference/foods";
import { isDay, zonedToUtc } from "@/lib/domain/dates";
import { parseTrackFile, sportSlug, TrackError } from "@/lib/domain/track-file";
import { CATEGORIES, type Category } from "@/lib/domain/types";
import { action, UserError } from "../action";
import { countsAsSport, findDuplicate, importActivities, type ImportSummary } from "../activities";
import { sourceId, type Ctx } from "../context";
import { ownOrShared } from "../queries";
import { rebuildRecords } from "../records";

const optInt = (min: number, max: number, msg: string) => z.number().min(min, msg).max(max, msg).nullable().default(null).transform((n) => (n === null ? null : Math.round(n)));

const ActivityInput = z.object({
  id: z.uuid().optional(), typeId: z.uuid("Kies een sport."), date: z.string().refine(isDay, "Kies een geldige datum."), time: z.string().regex(/^\d{2}:\d{2}$/, "Vul een geldige starttijd in."),
  durationS: z.number("Vul een duur in.").min(60, "De duur moet minimaal 1 minuut zijn.").max(172_800, "Een activiteit kan maximaal 48 uur duren."),
  distanceKm: z.number().min(0, "Afstand kan niet negatief zijn.").max(1000, "Deze afstand is te groot.").nullable().default(null),
  title: z.string().trim().max(120).default(""), notes: z.string().trim().max(2000).default(""),
  avgHr: optInt(25, 250, "Hartslag moet tussen 25 en 250 liggen."), maxHr: optInt(25, 250, "Hartslag moet tussen 25 en 250 liggen."),
  calories: optInt(0, 30_000, "Controleer de calorieën."), elevationM: optInt(0, 20_000, "Controleer de hoogtemeters."),
}).refine((a) => a.avgHr === null || a.maxHr === null || a.maxHr >= a.avgHr, "De maximale hartslag kan niet lager zijn dan de gemiddelde.");

async function ownActivity(tx: Pick<Tx, "select">, ctx: Ctx, id: string) {
  const [a] = await tx.select().from(s.activities).where(and(eq(s.activities.id, id), eq(s.activities.profileId, ctx.profileId)));
  if (!a) throw new UserError("Deze activiteit bestaat niet meer.");
  return a;
}

export const saveActivity = action(ActivityInput, async (i, ctx) => db.transaction(async (tx) => {
  const [type] = await tx.select().from(s.activityTypes).where(and(eq(s.activityTypes.id, i.typeId), ownOrShared(s.activityTypes.profileId, ctx.profileId)));
  if (!type) throw new UserError("Kies een sport.");
  const old = i.id ? await ownActivity(tx, ctx, i.id) : null, tz = old?.timezone ?? ctx.tz;
  const startedAt = zonedToUtc(i.date, i.time, tz);
  if (startedAt.getTime() > Date.now() + 3_600_000) throw new UserError("De starttijd ligt in de toekomst.");
  const distanceM = type.hasDistance && i.distanceKm ? Math.round(i.distanceKm * 1000) : null, durationS = Math.round(i.durationS);
  const row = { typeId: type.id, title: i.title || null, notes: i.notes || null, startedAt, localDate: i.date, durationS, distanceM, countsAsSport: countsAsSport(type, { durationS, distanceM }, ctx) };
  const metrics = { avgHr: i.avgHr, maxHr: i.maxHr, calories: i.calories, elevationM: type.hasElevation ? i.elevationM : null };
  let id = i.id;
  if (old) {
    await tx.update(s.activities).set({ ...row, editedAt: new Date() }).where(eq(s.activities.id, old.id));
  } else {
    const duplicateOf = await findDuplicate(tx, ctx.profileId, { category: type.category as Category, startedAt, durationS, distanceM });
    if (duplicateOf) throw new UserError("Er staat al een vergelijkbare activiteit op dit moment.");
    const [a] = await tx.insert(s.activities).values({ ...row, profileId: ctx.profileId, timezone: tz, sourceId: await sourceId(tx, ctx.profileId, "manual") }).returning({ id: s.activities.id });
    id = a.id;
  }
  await tx.insert(s.activityMetrics).values({ activityId: id!, ...metrics }).onConflictDoUpdate({ target: s.activityMetrics.activityId, set: metrics });
  await rebuildRecords(tx, ctx.profileId);
  return { id: id!, counts: row.countsAsSport };
}));

export const deleteActivity = action(z.object({ id: z.uuid(), restore: z.boolean().default(false) }), async (i, ctx) => db.transaction(async (tx) => {
  await ownActivity(tx, ctx, i.id);
  await tx.update(s.activities).set({ deletedAt: i.restore ? null : new Date() }).where(eq(s.activities.id, i.id));
  // Wat als dubbel van deze activiteit gold, telt nu zelf mee.
  if (!i.restore) await tx.update(s.activities).set({ duplicateOf: null }).where(and(eq(s.activities.duplicateOf, i.id), eq(s.activities.profileId, ctx.profileId)));
  await rebuildRecords(tx, ctx.profileId);
}));

/** Dubbele activiteit beoordelen: beide houden, of de kopie weggooien. */
export const resolveDuplicate = action(z.object({ id: z.uuid(), keep: z.boolean() }), async (i, ctx) => db.transaction(async (tx) => {
  await ownActivity(tx, ctx, i.id);
  await tx.update(s.activities).set(i.keep ? { duplicateOf: null, duplicateReviewed: true } : { deletedAt: new Date() }).where(eq(s.activities.id, i.id));
  await rebuildRecords(tx, ctx.profileId);
}));

export const addActivityType = action(z.object({
  name: z.string().trim().min(2, "Geef de sport een naam.").max(40), category: z.enum(CATEGORIES), hasDistance: z.boolean(),
}), async (i, ctx) => {
  const slug = slugify(i.name);
  const [exists] = await db.select({ id: s.activityTypes.id }).from(s.activityTypes).where(and(eq(s.activityTypes.slug, slug), ownOrShared(s.activityTypes.profileId, ctx.profileId), isNull(s.activityTypes.archivedAt)));
  if (exists) throw new UserError("Deze sport bestaat al.");
  const pace = { strength: null, run: "min_km", walk: "km_h", ride: "km_h", swim: "min_100m", other: "km_h" }[i.category], icon = { strength: "strength", run: "run", walk: "walk", ride: "bike", swim: "swim", other: "activity" }[i.category];
  const [t] = await db.insert(s.activityTypes).values({ profileId: ctx.profileId, slug, name: i.name, category: i.category, icon, hasDistance: i.hasDistance, hasElevation: i.hasDistance && i.category !== "swim", paceUnit: i.hasDistance ? pace : null, sortOrder: 90 })
    .onConflictDoUpdate({ target: [s.activityTypes.profileId, s.activityTypes.slug], set: { archivedAt: null, name: i.name } }).returning({ id: s.activityTypes.id });
  return t;
});

export const importFiles = action(z.array(z.object({ name: z.string().max(300), xml: z.string().max(7_000_000, "Dit bestand is te groot.") })).min(1).max(20), async (files, ctx) => {
  const total: ImportSummary & { failed: { name: string; reason: string }[] } = { added: 0, updated: 0, unchanged: 0, duplicates: 0, failed: [] };
  for (const f of files) {
    try {
      const tracks = parseTrackFile(f.xml);
      const r = await db.transaction((tx) => importActivities(tx, ctx, "file", tracks.map((t) => ({
        // Dezelfde opname geeft altijd dezelfde sleutel, ook met een andere bestandsnaam.
        externalId: `${t.startedAt.toISOString()}:${t.durationS}`, typeSlug: sportSlug(t.sport, t.sport ? "" : `${t.name ?? ""} ${f.name}`), title: t.name?.slice(0, 120) ?? null, startedAt: t.startedAt, durationS: Math.min(t.durationS, 172_800),
        distanceM: t.distanceM || null, avgHr: t.avgHr, maxHr: t.maxHr, calories: t.calories, elevationM: t.elevationM, splits: t.splits, route: t.route, raw: { file: f.name, sport: t.sport },
      }))));
      for (const k of ["added", "updated", "unchanged", "duplicates"] as const) total[k] += r[k];
    } catch (e) {
      if (!(e instanceof TrackError)) console.error("[import]", e);
      total.failed.push({ name: f.name, reason: e instanceof TrackError ? e.message : "Verwerken is niet gelukt." });
    }
  }
  await db.transaction((tx) => rebuildRecords(tx, ctx.profileId));
  return total;
});
