import type { Notes } from "@/lib/domain/coach-notes";
import { analyse, type CoachData } from "@/lib/domain/insights";
import { gymPlan, runPlan } from "@/lib/domain/plan";
import { contradicts } from "@/lib/domain/session-brief";
import type { Ctx } from "./context";
import { coachNotes } from "./queries";

/** De bevindingen die in beeld mogen. Een bevinding met een ander advies dan het schema laten we weg. */
export async function shownNotes(ctx: Ctx, d: CoachData): Promise<Notes | null> {
  const found = await coachNotes(ctx.profileId, ctx.today);
  if (!found) return null;
  const signals = analyse(d), plan = { machines: gymPlan(d, signals).machines, run: runPlan(d, signals) }, items = found.items.filter((n) => !contradicts(n.step, n.title, plan));
  return items.length ? { ...found, items } : null;
}
