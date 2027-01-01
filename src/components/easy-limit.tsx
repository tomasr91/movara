import { Pencil } from "lucide-react";
import { useState } from "react";
import { parseNum } from "@/lib/format";
import { saveEasyHr } from "@/server/actions/settings";
import { Field, NumberInput, Sheet, useAction } from "./client";
import { Button } from "./ui";

/** Onder welke hartslag je rustig loopt. Een tik past het aan. */
export function EasyLimit({ limit, own }: { limit: number; own: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen} title="Je grens voor rustig lopen" trigger={<button type="button" aria-label={`Rustig, onder ${limit}. Grens aanpassen`} className="-ml-2 flex min-h-10 items-center gap-1.5 rounded-lg px-2 font-medium hover:bg-raised">Rustig, onder {limit}<Pencil aria-hidden className="size-3.5 text-fg-3" strokeWidth={1.75} /></button>}>
      <Form limit={limit} own={own} close={() => setOpen(false)} />
    </Sheet>
  );
}
function Form({ limit, own, close }: { limit: number; own: boolean; close: () => void }) {
  const [v, set] = useState(String(limit)), a = useAction(saveEasyHr, { success: "Grens bijgewerkt", done: close }), n = parseNum(v);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (n) a.run({ easyHr: n }); }}>
      <p className="text-fg-2">Doe de praattest: loop steeds iets sneller, tot je geen hele zinnen meer kunt zeggen. De hartslag die je dan ziet, is je grens.</p>
      <Field label="Rustig onder">{(id) => <NumberInput id={id} unit="slagen" value={v} onChange={(e) => set(e.target.value)} />}</Field>
      <Button type="submit" variant="primary" className="w-full" disabled={a.pending || !n}>Opslaan</Button>
      {own && <Button type="button" variant="ghost" className="w-full" disabled={a.pending} onClick={() => a.run({ easyHr: null })}>Zones van Garmin volgen</Button>}
    </form>
  );
}
