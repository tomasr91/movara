import { eq } from "drizzle-orm";
import { schema as s, type Tx } from "@/db";
import { runRecords } from "@/lib/domain/activity-stats";
import { trusted } from "@/lib/domain/fitness";
import { liftRecords } from "@/lib/domain/strength";
import { liftSessions, runsWithSplits } from "./queries";

/** Bouwt alle persoonlijke records opnieuw op uit de ruwe gegevens. */
export async function rebuildRecords(tx: Tx, profileId: string) {
  const lifts = await liftSessions(profileId, tx), runs = await runsWithSplits(profileId, tx);
  const rows = [
    ...liftRecords(lifts).map((r) => ({ profileId, exerciseId: r.exerciseId, activityId: r.activityId, kind: r.kind as string, value: r.value, previousValue: r.previous, achievedOn: r.date, detail: r.detail })),
    ...runRecords(trusted(runs)).map((r) => ({ profileId, exerciseId: null, activityId: r.activityId, kind: r.kind, value: r.value, previousValue: r.previous, achievedOn: r.date, detail: r.detail })),
  ];
  await tx.delete(s.personalRecords).where(eq(s.personalRecords.profileId, profileId));
  for (let i = 0; i < rows.length; i += 500) await tx.insert(s.personalRecords).values(rows.slice(i, i + 500));
}
