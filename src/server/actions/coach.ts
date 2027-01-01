"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { action } from "../action";

export const clearChat = action(z.object({}), async (_, ctx) => { await db.delete(s.coachMessages).where(eq(s.coachMessages.profileId, ctx.profileId)); });
