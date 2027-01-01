import { and, count, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { schema as s, type Tx } from "@/db";
import type { IncomingSession, IncomingTest, Machine } from "@/lib/domain/commit-parse";
import { dayInZone } from "@/lib/domain/dates";
import { stableId } from "@/lib/uuid";
import { findDuplicate, preferOver, type ImportSummary } from "./activities";
import { sourceId, type Ctx } from "./context";

async function exerciseId(tx: Tx, profileId: string, m: Machine) {
  if (!("name" in m)) {
    const [e] = await tx.select({ id: s.exercises.id }).from(s.exercises).where(and(eq(s.exercises.slug, m.slug), isNull(s.exercises.profileId)));
    if (!e) throw new Error(`Oefening ${m.slug} ontbreekt in de bibliotheek`);
    return e.id;
  }
  const [own] = await tx.select({ id: s.exercises.id }).from(s.exercises).where(and(eq(s.exercises.slug, m.slug), eq(s.exercises.profileId, profileId)));
  if (own) return own.id;
  const id = stableId(`oefening:${profileId}:${m.slug}`), muscles = [...m.primary.map((muscleId) => ({ exerciseId: id, muscleId, role: "primary" })), ...m.secondary.map((muscleId) => ({ exerciseId: id, muscleId, role: "secondary" }))];
  await tx.insert(s.exercises).values({ id, profileId, slug: m.slug, name: m.name, equipment: "Machine", isCompound: muscles.length > 1, incrementKg: 2.5 });
  if (muscles.length) await tx.insert(s.exerciseMuscleGroups).values(muscles);
  return id;
}

/**
 * Haalt eerdere, kortere versies van dezelfde training weg. COMMIT geeft een training een nieuwe code als je na het ophalen
 * nog een oefening deed. Geeft terug of de training mag worden opgeslagen: wat je zelf aanpaste of verwijderde blijft zoals het is.
 */
async function replaceEarlier(tx: Tx, source: string, i: IncomingSession): Promise<boolean> {
  const codes = i.codes.filter((c) => c !== i.externalId);
  if (!codes.length) return true;
  const old = await tx.select({ id: s.activities.id, editedAt: s.activities.editedAt, deletedAt: s.activities.deletedAt, revision: s.workouts.revision, sets: count(s.workoutSets.id) }).from(s.activities)
    .innerJoin(s.workouts, eq(s.workouts.activityId, s.activities.id)).leftJoin(s.workoutExercises, eq(s.workoutExercises.workoutId, s.workouts.id)).leftJoin(s.workoutSets, eq(s.workoutSets.workoutExerciseId, s.workoutExercises.id))
    .where(and(eq(s.activities.sourceId, source), inArray(s.activities.externalId, codes), ne(s.activities.externalId, i.externalId))).groupBy(s.activities.id, s.workouts.id);
  if (old.some((o) => o.editedAt || o.deletedAt || o.revision > 0 || o.sets > i.exercises.reduce((n, e) => n + e.sets.length, 0))) return false;
  for (const o of old) {
    // De nieuwe versie kan al bewaard zijn als dubbele van de oude.
    await tx.update(s.activities).set({ duplicateOf: null }).where(eq(s.activities.duplicateOf, o.id));
    await tx.delete(s.activities).where(eq(s.activities.id, o.id));
  }
  return true;
}

/**
 * Slaat krachttrainingen met sets van een andere app op als afgeronde trainingen. Veilig te herhalen. Wat de gebruiker
 * aanpaste of verwijderde blijft zo. EGYM geeft soms een onvolledige kopie terug, dus alleen een versie met meer sets vervangt de vorige.
 */
export async function importSessions(tx: Tx, ctx: Ctx, kind: string, items: IncomingSession[]): Promise<ImportSummary> {
  const out: ImportSummary = { added: 0, updated: 0, unchanged: 0, duplicates: 0 };
  if (!items.length) return out;
  const source = await sourceId(tx, ctx.profileId, kind);
  const [type] = await tx.select().from(s.activityTypes).where(and(eq(s.activityTypes.slug, "krachttraining"), isNull(s.activityTypes.profileId)));
  for (const i of items) {
    if (!(await replaceEarlier(tx, source, i))) { out.unchanged++; continue; }
    const id = stableId(`activiteit:${source}:${i.externalId}`), workoutId = stableId(`training:${source}:${i.externalId}`);
    const base = { title: i.title, startedAt: i.startedAt, timezone: ctx.tz, localDate: dayInZone(i.startedAt, ctx.tz), durationS: i.durationS };
    const training = { name: i.title, startedAt: i.startedAt, finishedAt: new Date(i.startedAt.getTime() + i.durationS * 1000) };
    const [old] = await tx.select().from(s.activities).where(and(eq(s.activities.sourceId, source), eq(s.activities.externalId, i.externalId)));
    if (old) {
      const [w] = await tx.select({ revision: s.workouts.revision }).from(s.workouts).where(eq(s.workouts.id, workoutId));
      const [{ n }] = await tx.select({ n: count() }).from(s.workoutSets).innerJoin(s.workoutExercises, eq(s.workoutExercises.id, s.workoutSets.workoutExerciseId)).where(eq(s.workoutExercises.workoutId, workoutId));
      if (!w || w.revision > 0 || old.editedAt || old.deletedAt || i.exercises.reduce((t, e) => t + e.sets.length, 0) <= n) { out.unchanged++; continue; }
      await tx.update(s.activities).set(base).where(eq(s.activities.id, old.id));
      await tx.update(s.activityMetrics).set({ calories: i.calories, raw: i.raw }).where(eq(s.activityMetrics.activityId, old.id));
      await tx.update(s.workouts).set(training).where(eq(s.workouts.id, workoutId));
      await tx.delete(s.workoutExercises).where(eq(s.workoutExercises.workoutId, workoutId));
      out.updated++;
    } else {
      const twin = await findDuplicate(tx, ctx.profileId, { category: "strength", startedAt: i.startedAt, durationS: i.durationS, distanceM: null });
      const [mine] = twin ? await tx.select({ id: s.workouts.id }).from(s.workouts).where(eq(s.workouts.activityId, twin)) : [];
      // Hield je dezelfde training zelf bij in Movara, dan wint die. Een horloge kent geen sets en wint dus niet.
      await tx.insert(s.activities).values({ ...base, id, profileId: ctx.profileId, typeId: type.id, sourceId: source, externalId: i.externalId, duplicateOf: mine ? twin : null });
      await tx.insert(s.activityMetrics).values({ activityId: id, calories: i.calories, raw: i.raw });
      if (twin && !mine) await preferOver(tx, id, twin);
      await tx.insert(s.workouts).values({ ...training, id: workoutId, profileId: ctx.profileId, activityId: id, status: "completed" });
      if (mine) out.duplicates++; else out.added++;
    }
    for (const [position, e] of i.exercises.entries()) {
      const weId = stableId(`${workoutId}:${position}`);
      await tx.insert(s.workoutExercises).values({ id: weId, workoutId, exerciseId: await exerciseId(tx, ctx.profileId, e.machine), position });
      await tx.insert(s.workoutSets).values(e.sets.slice(0, 50).map((x, n) => ({ ...x, id: stableId(`${weId}:${n}`), workoutExerciseId: weId, setNumber: n + 1, completed: true })));
    }
  }
  return out;
}

/** Slaat krachtmetingen op. Twee op één dag: de laatste telt, want die komt na een nieuwe poging. */
export async function importTests(tx: Tx, ctx: Ctx, items: IncomingTest[]): Promise<number> {
  const ids = new Map<string, string>(), rows = new Map<string, typeof s.strengthTests.$inferInsert>();
  for (const t of [...items].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const id = ids.get(t.machine.slug) ?? (await exerciseId(tx, ctx.profileId, t.machine)), localDate = dayInZone(t.at, ctx.tz);
    ids.set(t.machine.slug, id); rows.set(`${id}:${localDate}`, { profileId: ctx.profileId, exerciseId: id, localDate, kg: t.kg });
  }
  if (rows.size) await tx.insert(s.strengthTests).values([...rows.values()]).onConflictDoUpdate({ target: [s.strengthTests.profileId, s.strengthTests.exerciseId, s.strengthTests.localDate], set: { kg: sql`excluded.kg` } });
  return rows.size;
}
