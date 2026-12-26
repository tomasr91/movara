"use client";
import { HeartPulse, Ruler, Scale as ScaleIcon, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteWeight } from "@/server/actions/body";
import { Sheet, useAction } from "./client";
import { MeasurementForm, RecoveryForm, WeightForm } from "./forms/body-forms";
import { Button } from "./ui";

export function BodyActions({ today, weight, extra }: { today: string; weight: string; extra: string[] }) {
  const [open, set] = useState<"w" | "m" | null>(null), close = () => set(null);
  return (
    <div className="mb-5 grid grid-cols-2 gap-2">
      <Button onClick={() => set("w")}><ScaleIcon />Gewicht</Button><Button onClick={() => set("m")}><Ruler />Maten</Button>
      <Sheet open={open === "w"} onOpenChange={(o) => !o && close()} title="Gewicht vastleggen"><WeightForm today={today} initial={weight} done={close} /></Sheet>
      <Sheet open={open === "m"} onOpenChange={(o) => !o && close()} title="Maten vastleggen" description="Vul alleen in wat je hebt gemeten."><MeasurementForm today={today} extra={extra} done={close} /></Sheet>
    </div>
  );
}
export function RecoveryButton({ today }: { today: string }) { const [o, set] = useState(false); return <Sheet open={o} onOpenChange={set} title="Slaap en herstel" description="Alles is optioneel. Vul in wat je weet." trigger={<Button><HeartPulse />Vastleggen</Button>}><RecoveryForm today={today} done={() => set(false)} /></Sheet>; }
export function DeleteWeight({ id }: { id: string }) { const a = useAction(deleteWeight, { success: "Meting verwijderd" }); return <Button variant="ghost" size="icon" aria-label="Meting verwijderen" disabled={a.pending} onClick={() => a.run({ id })}><Trash2 /></Button>; }
