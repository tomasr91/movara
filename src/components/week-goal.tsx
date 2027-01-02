import Link from "~/link";
import { useState } from "react";
import type { WeekGoal as Goal } from "@/lib/domain/week-goal";
import { saveWeekGoal } from "@/server/actions/settings";
import { Choice, Sheet, useAction } from "./client";
import { Button } from "./ui";

const PARTS = [["strength", "Kracht"], ["cardio", "Cardio"]] as const;

/** De stand van je week op Home. Een tik opent het weekdoel. */
export function WeekGoal({ done, goal, low }: { done: Goal; goal: Goal; /** Alles op één regel, als Home anders net niet op het scherm past. */ low?: boolean }) {
  const [open, setOpen] = useState(false), shown = PARTS.filter(([k]) => goal[k] > 0);
  return (
    <>
      <button type="button" aria-label={`Weekdoel aanpassen. ${shown.map(([k, l]) => `${l} ${done[k]} van ${goal[k]}`).join(", ")}`} onClick={() => setOpen(true)} className="-mx-2 grid w-[calc(100%+1rem)] auto-cols-fr grid-flow-col gap-3 rounded-[10px] px-2 py-1 text-left hover:bg-raised">
        {shown.map(([k, l]) => <span key={k} className={low ? "flex items-baseline gap-2" : ""}><span className="block text-sm text-fg-2">{l}</span><span className={done[k] >= goal[k] ? "text-good" : ""}><span className="figure text-[1.625rem] leading-tight">{done[k]}</span> <span className={done[k] >= goal[k] ? "" : "text-fg-2"}>van {goal[k]}</span></span></span>)}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="Je weekdoel" description="Hoe vaak wil je per week trainen?"><Form goal={goal} close={() => setOpen(false)} /></Sheet>
    </>
  );
}
function Form({ goal, close }: { goal: Goal; close: () => void }) {
  const [v, set] = useState(goal), a = useAction(saveWeekGoal, { success: "Weekdoel bijgewerkt", done: close });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run(v); }}>
      {PARTS.map(([k, l]) => <div key={k}><p className="mb-1.5 text-sm font-medium">{l}</p><Choice label={l} value={v[k]} onChange={(n) => set({ ...v, [k]: n })} options={[...new Set([0, 1, 2, 3, 4, 5, goal[k]])].map((n) => ({ value: n, label: String(n) }))} /></div>)}
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || v.strength + v.cardio === 0}>Opslaan</Button>
      <p className="text-sm text-fg-3">Cardio telt vanaf 15 minuten op een dag. Kort infietsen dus niet. <Link href="/instellingen/doelen" className="underline underline-offset-4">Andere doelen</Link></p>
    </form>
  );
}
