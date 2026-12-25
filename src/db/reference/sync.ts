import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { stableId } from "../../lib/uuid";
import * as s from "../schema";
import { ACTIVITY_TYPES } from "./activity-types";
import { EXERCISES, MUSCLES } from "./exercises";
import { FOODS } from "./foods";

/** Zet of ververst de standaardbibliotheken. Veilig om vaker te draaien. */
export async function syncReference(db: PgDatabase<PgQueryResultHKT, typeof s>) {
  await db.transaction(async (tx) => {
    await tx.insert(s.muscleGroups).values(MUSCLES.map((m, i) => ({ ...m, sortOrder: i })))
      .onConflictDoUpdate({ target: s.muscleGroups.id, set: { name: sql`excluded.name`, sortOrder: sql`excluded.sort_order` } });

    await tx.insert(s.activityTypes).values(ACTIVITY_TYPES.map((t, i) => ({
      id: stableId(`sport:${t.slug}`),      slug: t.slug, name: t.name, category: t.category, icon: t.icon, hasDistance: !!t.distance, hasElevation: !!t.elevation,
      paceUnit: t.pace ?? null, isDailyMovement: !!t.daily, sortOrder: i,
    }))).onConflictDoUpdate({
      target: [s.activityTypes.profileId, s.activityTypes.slug],
      set: {
        name: sql`excluded.name`, category: sql`excluded.category`, icon: sql`excluded.icon`, hasDistance: sql`excluded.has_distance`,
        hasElevation: sql`excluded.has_elevation`, paceUnit: sql`excluded.pace_unit`, sortOrder: sql`excluded.sort_order`,
      },
    });

    const rows = await tx.insert(s.exercises).values(EXERCISES.map((e) => ({
      id: stableId(`oefening:${e.slug}`),      slug: e.slug, name: e.name, equipment: e.equipment, isCompound: e.compound, loadType: e.bodyweight ? "bodyweight" : "weight",
      incrementKg: e.increment, instructions: e.steps, alternatives: e.alternatives,
    }))).onConflictDoUpdate({
      target: [s.exercises.profileId, s.exercises.slug],
      set: {
        name: sql`excluded.name`, equipment: sql`excluded.equipment`, isCompound: sql`excluded.is_compound`, loadType: sql`excluded.load_type`,
        incrementKg: sql`excluded.increment_kg`, instructions: sql`excluded.instructions`, alternatives: sql`excluded.alternatives`,
      },
    }).returning({ id: s.exercises.id, slug: s.exercises.slug });
    const ids = new Map(rows.map((r) => [r.slug, r.id]));
    await tx.insert(s.exerciseMuscleGroups).values(EXERCISES.flatMap((e) => [
      ...e.primary.map((m) => ({ exerciseId: ids.get(e.slug)!, muscleId: m, role: "primary" })),
      ...e.secondary.map((m) => ({ exerciseId: ids.get(e.slug)!, muscleId: m, role: "secondary" })),
    ])).onConflictDoUpdate({ target: [s.exerciseMuscleGroups.exerciseId, s.exerciseMuscleGroups.muscleId], set: { role: sql`excluded.role` } });

    await tx.insert(s.foods).values(FOODS.map((f) => ({ ...f, id: stableId(`product:${f.slug}`) }))).onConflictDoUpdate({
      target: s.foods.slug,
      set: {
        name: sql`excluded.name`, protein: sql`excluded.protein`, kcal: sql`excluded.kcal`, carbs: sql`excluded.carbs`, fat: sql`excluded.fat`,
        servingG: sql`excluded.serving_g`, servingLabel: sql`excluded.serving_label`,
      },
    });

    // Het echte profiel. Het demoprofiel ontstaat pas als je de demo vult.
    const [p] = await tx.insert(s.userProfiles).values({ id: stableId("profiel"), isDemo: false }).onConflictDoNothing().returning({ id: s.userProfiles.id });
    if (p) await tx.insert(s.userSettings).values({ profileId: p.id });
  });
}
