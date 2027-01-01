"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { action } from "../action";

export const deleteWeight = action(z.object({ id: z.uuid() }), async (i, ctx) => { await db.delete(s.bodyWeights).where(and(eq(s.bodyWeights.id, i.id), eq(s.bodyWeights.profileId, ctx.profileId))); });
