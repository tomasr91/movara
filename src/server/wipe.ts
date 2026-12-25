import "server-only";
import { eq } from "drizzle-orm";
import { schema as s, type Tx } from "@/db";

/**
 * Verwijdert een profiel met alles erin. Trainingen, schema's, activiteiten en maaltijden gaan eerst: die verwijzen naar
 * eigen oefeningen, sporten en producten, en anders weigert de database. De rest volgt via foreign keys.
 */
export async function deleteProfile(tx: Tx, profileId: string) {
  for (const t of [s.workouts, s.workoutPlans, s.activities, s.meals]) await tx.delete(t).where(eq(t.profileId, profileId));
  await tx.delete(s.userProfiles).where(eq(s.userProfiles.id, profileId));
}
