import { Check } from "lucide-react";
import { dateFull } from "@/lib/format";
import type { GoalView } from "@/server/goals";
import { catVar } from "./icons";
import { Lane } from "./ui";

export function GoalRow({ g }: { g: GoalView }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3"><span className="font-medium">{g.title}</span><span className="figure inline-flex shrink-0 items-center gap-1 text-sm text-fg-2">{g.done && <Check className="size-4 text-good" aria-label="Gehaald" />}{g.text}</span></div>
      <Lane label={g.title} value={g.progress * 100} target={100} color={g.category ? catVar(g.category) : undefined} />
      {g.deadline && <p className="mt-1.5 text-2xs text-fg-3">Streefdatum {dateFull(g.deadline)}</p>}
    </div>
  );
}
