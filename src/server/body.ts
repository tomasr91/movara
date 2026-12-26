import "server-only";
import { and, asc, eq, gt, lt, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema as s } from "@/db";
import { addDays } from "@/lib/domain/dates";
import type { Ctx } from "./context";

export const measurements = cache(async (profileId: string) => {
  const rows = await db.select({ kind: s.bodyMeasurements.kind, date: s.bodyMeasurements.localDate, value: s.bodyMeasurements.valueCm }).from(s.bodyMeasurements).where(eq(s.bodyMeasurements.profileId, profileId)).orderBy(asc(s.bodyMeasurements.localDate)), by = new Map<string, { date: string; value: number }[]>();
  for (const r of rows) (by.get(r.kind) ?? by.set(r.kind, []).get(r.kind)!).push({ date: r.date, value: r.value });
  return by;
});
export async function avgSteps(ctx: Ctx, from = addDays(ctx.today, -29), to = ctx.today) {
  const [r] = await db.select({ v: sql<number | null>`avg(${s.dailyMovement.steps})::float8` }).from(s.dailyMovement).where(and(eq(s.dailyMovement.profileId, ctx.profileId), gt(s.dailyMovement.localDate, from), lt(s.dailyMovement.localDate, to)));
  return r?.v ?? null;
}
