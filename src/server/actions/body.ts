"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s, type Tx } from "@/db";
import { isDay } from "@/lib/domain/dates";
import { stableId } from "@/lib/uuid";
import { action, UserError } from "../action";

const day = z.string().refine(isDay, "Kies een geldige datum.");
const scale = z.number().int().min(1).max(5).nullable();

const kilos = z.number("Vul je gewicht in.").min(25, "Controleer je gewicht.").max(350, "Controleer je gewicht.");
const putWeight = (tx: Pick<Tx, "insert">, profileId: string, date: string, kg: number) =>
  tx.insert(s.bodyWeights).values({ id: stableId(`gewicht:${profileId}:${date}`), profileId, localDate: date, weightKg: kg }).onConflictDoUpdate({ target: [s.bodyWeights.profileId, s.bodyWeights.localDate], set: { weightKg: kg } });

export const saveWeight = action(z.object({ date: day, kg: kilos }), async (i, ctx) => {
  if (i.date > ctx.today) throw new UserError("Deze datum ligt in de toekomst.");
  await putWeight(db, ctx.profileId, i.date, i.kg);
});
/** Legt je gewicht van vandaag vast en laat het eiwitdoel daaruit volgen. Hetzelfde gewicht is geen nieuwe meting. */
export const saveProteinWeight = action(z.object({ kg: kilos }), async ({ kg }, ctx) => db.transaction(async (tx) => {
  if (kg !== ctx.weight?.kg) await putWeight(tx, ctx.profileId, ctx.today, kg);
  if (ctx.settings.proteinMode !== "auto") await tx.update(s.userSettings).set({ proteinMode: "auto" }).where(eq(s.userSettings.profileId, ctx.profileId));
}));
export const deleteWeight = action(z.object({ id: z.uuid() }), async (i, ctx) => { await db.delete(s.bodyWeights).where(and(eq(s.bodyWeights.id, i.id), eq(s.bodyWeights.profileId, ctx.profileId))); });

export const saveMeasurements = action(z.object({ date: day, values: z.array(z.object({ kind: z.string().trim().min(1).max(40), cm: z.number().min(5, "Controleer de maten.").max(300, "Controleer de maten.") })).min(1, "Vul minstens één maat in.").max(12) }), async (i, ctx) => db.transaction(async (tx) => {
  for (const v of i.values) await tx.insert(s.bodyMeasurements).values({ id: stableId(`maat:${ctx.profileId}:${v.kind}:${i.date}`), profileId: ctx.profileId, localDate: i.date, kind: v.kind, valueCm: v.cm })
    .onConflictDoUpdate({ target: [s.bodyMeasurements.profileId, s.bodyMeasurements.kind, s.bodyMeasurements.localDate], set: { valueCm: v.cm } });
}));

export const saveRecovery = action(z.object({
  date: day, sleepMin: z.number().int().min(0).max(1440, "Controleer je slaapduur.").nullable(), quality: scale, fatigue: scale, soreness: scale, recovery: scale,
  restingHr: z.number().int().min(25, "Controleer je rusthartslag.").max(200, "Controleer je rusthartslag.").nullable(), hrvMs: z.number().int().min(1, "Controleer je HRV.").max(400, "Controleer je HRV.").nullable(),
}), async (i, ctx) => db.transaction(async (tx) => {
  const { date, sleepMin, quality, ...log } = i, key = { profileId: ctx.profileId, localDate: date };
  if (sleepMin === null && Object.values(log).every((v) => v === null)) throw new UserError("Vul minstens één waarde in.");
  if (sleepMin !== null) await tx.insert(s.sleepRecords).values({ ...key, minutes: sleepMin, quality }).onConflictDoUpdate({ target: [s.sleepRecords.profileId, s.sleepRecords.localDate], set: { minutes: sleepMin, quality } });
  if (Object.values(log).some((v) => v !== null)) await tx.insert(s.recoveryLogs).values({ ...key, ...log }).onConflictDoUpdate({ target: [s.recoveryLogs.profileId, s.recoveryLogs.localDate], set: log });
}));
