import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db, schema as s } from "@/db";
import { movingAverage, proteinGoal } from "@/lib/domain/body";
import { dayInZone } from "@/lib/domain/dates";
import type { Goal } from "@/lib/domain/types";
import { stableId } from "@/lib/uuid";
import { requireSession } from "./session";

export const MODE_COOKIE = "movara_mode";

/** Laadt een profiel met instellingen. Ook bruikbaar buiten een verzoek (cron, import). */
export async function loadContext(isDemo: boolean) {
  let [row] = await db.select().from(s.userProfiles).innerJoin(s.userSettings, eq(s.userSettings.profileId, s.userProfiles.id)).where(eq(s.userProfiles.isDemo, isDemo));
  if (!row && isDemo) [row] = await db.select().from(s.userProfiles).innerJoin(s.userSettings, eq(s.userSettings.profileId, s.userProfiles.id)).where(eq(s.userProfiles.isDemo, false));
  if (!row) throw new Error("Geen profiel gevonden. Draai eerst: npm run db:migrate");
  const profile = row.user_profiles, settings = row.user_settings;
  const scale = await db.select({ kg: s.bodyWeights.weightKg, date: s.bodyWeights.localDate }).from(s.bodyWeights).where(eq(s.bodyWeights.profileId, profile.id)).orderBy(desc(s.bodyWeights.localDate)).limit(7), w = scale[0];
  // Het eiwitdoel volgt het gemiddelde van een week. Anders schommelt het mee met elke weging.
  const week = movingAverage(scale.map((x) => ({ date: x.date, value: x.kg }))).at(-1)?.value ?? null;
  const goal = profile.primaryGoal as Goal;
  return {
    profile, settings, goal, profileId: profile.id, isDemo: profile.isDemo, tz: settings.timezone, today: dayInZone(new Date(), settings.timezone),
    weight: w ?? null, weekWeight: week, weekGoal: { strength: settings.weekStrength, cardio: settings.weekCardio },
    protein: proteinGoal({ mode: settings.proteinMode, manualG: settings.proteinManualG, perKg: settings.proteinPerKg, goal, weightKg: week }),
  };
}
export type Ctx = Awaited<ReturnType<typeof loadContext>>;

export const getContext = cache(async (): Promise<Ctx> => {
  await requireSession();
  return loadContext((await cookies()).get(MODE_COOKIE)?.value === "demo");
});

/** Id van een bron (handmatig, bestand, Garmin...), aangemaakt bij eerste gebruik. */
export async function sourceId(tx: Pick<typeof db, "insert" | "select">, profileId: string, kind: string) {
  await tx.insert(s.activitySources).values({ id: stableId(`bron:${profileId}:${kind}`), profileId, kind }).onConflictDoNothing();
  const [r] = await tx.select({ id: s.activitySources.id }).from(s.activitySources).where(and(eq(s.activitySources.profileId, profileId), eq(s.activitySources.kind, kind)));
  return r.id;
}
