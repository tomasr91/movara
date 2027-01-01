import { useState } from "react";
import { dateShort, dec, inputNum, parseNum } from "@/lib/format";
import { saveFitnessGoal } from "@/server/actions/settings";
import { Field, Input, NumberInput, Sheet, useAction } from "./client";
import { Button } from "./ui";

export type Aim = { target: number; deadline: string | null };

/** Het conditiedoel onder de VO2 max-lijn. Een tik past het aan. */
export function FitnessGoal({ goal, now }: { goal: Aim | null; now: number }) {
  const [open, setOpen] = useState(false), left = goal ? Math.round((goal.target - now) * 10) / 10 : 0;
  return (
    <div className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t pt-3">
      <p>{goal ? <><span className="font-medium">Doel: {dec(goal.target)}{goal.deadline && ` vóór ${dateShort(goal.deadline)}`}</span><span className="block text-sm text-fg-2">{left > 0 ? `Nog ${dec(left)} erbij` : "Gehaald"}</span></> : <span className="text-fg-2">Nog geen doel</span>}</p>
      <Sheet open={open} onOpenChange={setOpen} title="Je conditiedoel" description="Kijk naar de lijn over een paar weken, want één meting is een schatting." trigger={<Button size="sm" aria-label={goal ? "Conditiedoel aanpassen" : undefined}>{goal ? "Aanpassen" : "Doel stellen"}</Button>}><Form goal={goal} now={now} close={() => setOpen(false)} /></Sheet>
    </div>
  );
}
function Form({ goal, now, close }: { goal: Aim | null; now: number; close: () => void }) {
  const [v, set] = useState(inputNum(goal?.target ?? Math.ceil(now) + 1)), [day, setDay] = useState(goal?.deadline ?? ""), a = useAction(saveFitnessGoal, { success: "Doel bijgewerkt", done: close }), n = parseNum(v);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n) a.run({ target: n, deadline: day || null }); }}>
      <Field label="VO2 max">{(id) => <NumberInput id={id} unit="" value={v} onChange={(e) => set(e.target.value)} />}</Field>
      <Field label="Vóór, optioneel">{(id) => <Input id={id} type="date" value={day} onChange={(e) => setDay(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || !n}>Opslaan</Button>
    </form>
  );
}
