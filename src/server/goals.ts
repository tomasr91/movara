import "server-only";
import { inMonth, inWeek, inYear, totals } from "@/lib/domain/activity-stats";
import { movingAverage } from "@/lib/domain/body";
import { performance, round } from "@/lib/domain/strength";
import { CATEGORY_LABEL, type Category } from "@/lib/domain/types";
import { clock, dec, km } from "@/lib/format";
import type { Ctx } from "./context";
import { goals, lifts, sportActivities, weightPoints } from "./queries";

export type GoalView = { id: string; type: "recurring" | "outcome"; title: string; current: number | null; target: number; /** 0..1 richting het doel. */ progress: number; text: string; category: Category | null; deadline: string | null; targetInput: number; unit: string; done: boolean };

/** Berekent de stand van elk doel uit de geregistreerde gegevens. */
export async function goalViews(ctx: Ctx): Promise<GoalView[]> {
  const [g, acts, l, w] = await Promise.all([goals(ctx.profileId), sportActivities(ctx.profileId), lifts(ctx.profileId), weightPoints(ctx.profileId)]), out: GoalView[] = [];
  const period = { week: "per week", month: "per maand", year: "per jaar" } as const;
  for (const r of g.recurring) {
    const rows = { week: inWeek, month: inMonth, year: inYear }[r.period as keyof typeof period](acts, ctx.today).filter((a) => !r.category || a.category === r.category), t = totals(rows);
    const cur = r.metric === "count" ? t.count : r.metric === "hours" ? round(t.seconds / 3600) : round(t.meters / 1000), unit = r.metric === "count" ? "keer" : r.metric === "hours" ? "uur" : "km";
    out.push({ id: r.id, type: "recurring", title: `${r.category ? CATEGORY_LABEL[r.category as Category] : "Alle sporten"}, ${dec(r.target)} ${unit} ${period[r.period as keyof typeof period]}`, current: cur, target: r.target, progress: cur / r.target, text: `${dec(cur)} van ${dec(r.target)} ${unit}`, category: r.category as Category | null, deadline: null, targetInput: r.target, unit, done: cur >= r.target });
  }
  for (const o of g.outcome) {
    let cur: number | null = null, title = "", fmt = (n: number) => dec(n), unit = "kg", down = false;
    if (o.kind === "body_weight") { cur = w.length ? round(movingAverage(w).at(-1)!.value) : null; title = `Lichaamsgewicht naar ${dec(o.target)} kg`; fmt = (n) => `${dec(n)} kg`; down = (o.startValue ?? cur ?? 0) > o.target; }
    if (o.kind === "lift_1rm") {
      const mine = l.filter((x) => x.exerciseId === o.exerciseId), v = mine.map(performance).filter((x): x is number => x !== null), bw = mine[0]?.bodyweight;
      cur = v.length ? round(Math.max(...v)) : null; title = `${o.exerciseName}, ${dec(o.target)} ${bw ? "herhalingen" : "kg geschatte 1RM"}`; fmt = (n) => `${dec(n)}${bw ? "" : " kg"}`; unit = bw ? "herh." : "kg";
    }
    const runs = acts.filter((a) => a.category === "run" && a.distanceM);
    if (o.kind === "run_distance") { cur = runs.length ? Math.max(...runs.map((r) => r.distanceM!)) : null; title = `${km(o.target)} hardlopen`; fmt = km; unit = "m"; }
    if (o.kind === "run_pace") { const p = runs.filter((r) => r.distanceM! >= (o.distanceM ?? 0)).map((r) => r.durationS / (r.distanceM! / 1000)); cur = p.length ? Math.round(Math.min(...p)) : null; title = `${km(o.distanceM ?? 0)} in ${clock(o.target)} /km`; fmt = (n) => `${clock(n)} /km`; unit = "sec/km"; down = true; }
    const done = cur !== null && (down ? cur <= o.target : cur >= o.target), start = o.startValue ?? (down ? null : 0), span = start === null ? 0 : o.target - start;
    const progress = cur === null ? 0 : done ? 1 : span ? Math.max(0, Math.min(0.99, (cur - start!) / span)) : 0;
    out.push({ id: o.id, type: "outcome", title, current: cur, target: o.target, progress, text: cur === null ? "Nog geen gegevens" : `${fmt(cur)} van ${fmt(o.target)}`, category: null, deadline: o.deadline, targetInput: o.target, unit, done });
  }
  return out;
}
