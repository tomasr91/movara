import app from "$app/app.config";
import { RACE_KIND } from "../lib/domain/aims";
import { stableId } from "../lib/uuid";
import * as s from "./schema";
import type { Tx } from "./index";

/** Instellingen en doelen waar een nieuw profiel mee begint. Per app verschillend, zie `start` in app.config.ts. */
export async function startProfile(tx: Pick<Tx, "insert">, profileId: string) {
  const { race, focus, goal: _, ...week } = app.start;
  await tx.insert(s.userSettings).values({ profileId, ...week, focusMuscles: focus });
  // Een vaste id, zodat twee toestellen niet elk een eigen doel maken.
  if (race) await tx.insert(s.userGoals).values({ id: stableId(`doel:${profileId}:${RACE_KIND}`), profileId, kind: RACE_KIND, target: race.pace, distanceM: race.km * 1000 });
}
export const startGoal = app.start.goal;
