import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { isDay } from "@/lib/domain/dates";
import { action } from "../action";

/** Geeft de meting terug, zodat je het wissen ongedaan kunt maken. */
export const deleteWeight = action(z.object({ id: z.uuid() }), async (i, ctx) => (await db.delete(s.bodyWeights).where(and(eq(s.bodyWeights.id, i.id), eq(s.bodyWeights.profileId, ctx.profileId))).returning())[0] ?? null);

const num = z.number().nullable();
/** Zet een gewiste meting terug. Kwam er intussen een nieuwe voor die dag, dan blijft die staan. */
export const restoreWeight = action(z.object({ id: z.uuid(), localDate: z.string().refine(isDay), weightKg: z.number(), fatPct: num, leanKg: num, boneKg: num, waterKg: num, bmrKcal: num, createdAt: z.date() }), async (i, ctx) => { await db.insert(s.bodyWeights).values({ ...i, profileId: ctx.profileId }).onConflictDoNothing(); });
