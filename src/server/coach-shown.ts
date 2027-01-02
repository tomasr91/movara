import type { CoachView, Notes } from "@/lib/domain/coach-notes";
import { analyse, type CoachData } from "@/lib/domain/insights";
import { gymPlan, runPlan } from "@/lib/domain/plan";
import { contradicts } from "@/lib/domain/session-brief";
import type { Ctx } from "./context";
import { coachNotes } from "./queries";

/** De bevindingen die in beeld mogen. Een bevinding met een ander advies dan het schema laten we weg. */
export async function shownNotes(ctx: Ctx, d: CoachData): Promise<CoachView> {
  const found = await coachNotes(ctx.profileId, ctx.today);
  if (!found.week && !found.long) return found;
  const signals = analyse(d), plan = { machines: gymPlan(d, signals).machines, run: runPlan(d, signals) };
  const fits = (x: Notes | null) => { const items = x?.items.filter((n) => !contradicts(n.step, n.title, plan) && !(n.now && contradicts(n.now, n.title, plan))) ?? []; return x && items.length ? { ...x, items } : null; };
  return { week: fits(found.week), long: fits(found.long) };
}
