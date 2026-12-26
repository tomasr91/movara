import { asc, eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { workSets } from "@/lib/domain/strength";
import { getContext } from "@/server/context";
import { lifts, listedActivities, weightPoints } from "@/server/queries";

/** Puntkomma en decimale komma, zodat een Nederlandse spreadsheet het direct goed opent. */
function csv(head: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    if (v === null) return "";
    if (typeof v === "number") return String(v).replace(".", ",");
    // Tekst die met een formuleteken begint, mag geen formule worden.
    const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}
export async function GET(req: Request) {
  const ctx = await getContext(), id = ctx.profileId, kind = new URL(req.url).searchParams.get("soort"), name = `movara${ctx.isDemo ? "-demo" : ""}-${kind ?? "export"}-${ctx.today}`;
  const file = (body: string, type: string, ext: string) => new Response(body, { headers: { "content-type": `${type}; charset=utf-8`, "content-disposition": `attachment; filename="${name}.${ext}"`, "cache-control": "no-store" } });
  if (kind === "activiteiten") return file(csv(["datum", "sport", "categorie", "naam", "duur_min", "afstand_km", "hartslag", "hoogtemeters", "volume_kg", "bron", "sportmoment"], (await listedActivities(id)).filter((a) => !a.duplicateOf).map((a) => [a.date, a.typeName, a.category, a.title, Math.round(a.durationS / 6) / 10, a.distanceM === null ? null : a.distanceM / 1000, a.avgHr, a.elevationM, a.volumeKg, a.source, a.countsAsSport ? "ja" : "nee"])), "text/csv", "csv");
  if (kind === "sets") return file(csv(["datum", "oefening", "set", "gewicht_kg", "herhalingen", "rir"], (await lifts(id)).flatMap((l) => workSets(l).map((x, i) => [l.date, l.exerciseName, i + 1, x.weightKg, x.reps, x.rir]))), "text/csv", "csv");
  if (kind === "voeding") return file(csv(["datum", "product", "gram", "eiwit_g", "kcal", "koolhydraten_g", "vet_g"], (await db.select().from(s.mealEntries).where(eq(s.mealEntries.profileId, id)).orderBy(asc(s.mealEntries.localDate))).map((e) => [e.localDate, e.name, e.grams, e.protein, e.kcal, e.carbs, e.fat])), "text/csv", "csv");
  if (kind === "gewicht") return file(csv(["datum", "kg"], (await weightPoints(id)).map((w) => [w.date, w.value])), "text/csv", "csv");
  if (kind) return Response.json({ error: "Onbekende export" }, { status: 404 });
  const own = <T extends { profileId: unknown }>(t: T) => db.select().from(t as never).where(eq(t.profileId as never, id));
  const [activities, workouts, plans, meals, recs] = await Promise.all([
    db.query.activities.findMany({ where: eq(s.activities.profileId, id), with: { type: { columns: { slug: true, name: true } }, source: { columns: { kind: true } }, metrics: true } }),
    db.query.workouts.findMany({ where: eq(s.workouts.profileId, id), with: { exercises: { with: { sets: true, exercise: { columns: { slug: true, name: true } } } } } }),
    db.query.workoutPlans.findMany({ where: eq(s.workoutPlans.profileId, id), with: { exercises: { with: { exercise: { columns: { slug: true, name: true } } } } } }),
    db.query.meals.findMany({ where: eq(s.meals.profileId, id), with: { items: { with: { food: { columns: { name: true } } } } } }),
    db.query.coachRecommendations.findMany({ where: eq(s.coachRecommendations.profileId, id), with: { evaluations: true } }),
  ]);
  const [settings, types, exercises, foods, entries, dayGoals, weights, sizes, sleep, recovery, steps, goalsA, goalsB, insights, chat, tests, photos] = await Promise.all([
    own(s.userSettings), own(s.activityTypes), own(s.exercises), own(s.foods), own(s.mealEntries), own(s.dailyNutrition), own(s.bodyWeights), own(s.bodyMeasurements), own(s.sleepRecords), own(s.recoveryLogs), own(s.dailyMovement), own(s.activityGoals), own(s.userGoals), own(s.coachInsights), own(s.coachMessages), own(s.strengthTests),
    db.select({ id: s.progressPhotos.id, date: s.progressPhotos.localDate, pose: s.progressPhotos.pose }).from(s.progressPhotos).where(eq(s.progressPhotos.profileId, id)),
  ]);
  const muscles = (exercises as { id: string }[]).length ? await db.select().from(s.exerciseMuscleGroups).where(inArray(s.exerciseMuscleGroups.exerciseId, (exercises as { id: string }[]).map((e) => e.id))) : [];
  return file(JSON.stringify({ app: "movara", version: 1, exportedAt: new Date().toISOString(), demo: ctx.isDemo, profile: ctx.profile, settings, ownSports: types, ownExercises: exercises, ownExerciseMuscles: muscles, ownFoods: foods, activities, workouts, plans, meals, mealEntries: entries, dailyNutrition: dayGoals, bodyWeights: weights, bodyMeasurements: sizes, strengthTests: tests, sleep, recovery, steps, recurringGoals: goalsA, outcomeGoals: goalsB, insights, recommendations: recs, coachMessages: chat, progressPhotos: photos }, null, 1), "application/json", "json");
}
