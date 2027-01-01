import "server-only";
import { addDays } from "@/lib/domain/dates";
import type { FoodDay } from "@/lib/domain/food-patterns";
import { hasDinner } from "@/lib/domain/food-plan";
import type { Ctx } from "./context";
import { entriesSince } from "./nutrition";
import { nutritionDays } from "./queries";

/** Wat je per dag at, met het doel van die dag, over de laatste zes weken. */
export async function foodDays(ctx: Ctx): Promise<FoodDay[]> {
  const [days, eaten] = await Promise.all([nutritionDays(ctx), entriesSince(ctx.profileId, addDays(ctx.today, -42))]);
  return days.flatMap((d) => { const items = eaten.filter((e) => e.date === d.date); return items.length ? [{ date: d.date, goal: d.goal, items, dinner: hasDinner(items, d.date, ctx.tz) }] : []; });
}
