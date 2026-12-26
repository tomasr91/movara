"use client";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { recalculate, syncGarminNow, wipeData } from "@/server/actions/settings";
import { Field, Input, Select, Sheet, useAction } from "./client";
import { Button } from "./ui";

export function GarminSync() {
  const [days, set] = useState("30"), a = useAction(syncGarminNow, { success: (r) => r });
  return <div className="flex gap-2"><Select aria-label="Periode" value={days} onChange={(e) => set(e.target.value)}><option value="7">Laatste week</option><option value="30">Laatste 30 dagen</option><option value="180">Laatste half jaar</option><option value="730">Laatste twee jaar</option></Select><Button variant="primary" disabled={a.pending} onClick={() => a.run({ days: Number(days) })}><RefreshCw className={a.pending ? "animate-spin" : ""} />{a.pending ? "Bezig" : "Synchroniseren"}</Button></div>;
}
export function Recalculate() { const a = useAction(recalculate, { success: "Records opnieuw berekend" }); return <Button disabled={a.pending} onClick={() => a.run({})}>Opnieuw berekenen</Button>; }
export function Wipe({ demo }: { demo: boolean }) {
  const [open, setOpen] = useState(false), [t, set] = useState(""), a = useAction(wipeData, { success: "Alles is gewist", done: () => { setOpen(false); set(""); } });
  return (
    <Sheet open={open} onOpenChange={setOpen} title={demo ? "Demo-gegevens wissen?" : "Al je gegevens wissen?"} description={demo ? "Je eigen gegevens blijven staan. De demo wordt opnieuw gevuld als je hem weer opent." : "Activiteiten, trainingen, voeding, metingen en al het andere verdwijnen definitief. Maak eerst een export."} trigger={<Button variant="danger">{demo ? "Demo wissen" : "Alles wissen"}</Button>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run({ confirm: t as "WIS ALLES" }); }}><Field label="Typ WIS ALLES om te bevestigen">{(id) => <Input id={id} autoComplete="off" value={t} onChange={(e) => set(e.target.value)} />}</Field><Button type="submit" variant="danger" className="w-full" disabled={a.pending || t !== "WIS ALLES"}>Definitief wissen</Button></form>
    </Sheet>
  );
}
