"use client";
import { Archive, Copy, Ellipsis, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { archivePlan, duplicatePlan } from "@/server/actions/training";
import { Sheet, useAction } from "./client";
import { Button, Rows } from "./ui";

export function PlanMenu({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false), router = useRouter(), close = () => setOpen(false);
  const dup = useAction(duplicatePlan, { success: "Kopie gemaakt", done: (d) => { close(); router.push(`/training/schema/${d.id}`); } }), arch = useAction(archivePlan, { success: "Naar archief verplaatst", done: close });
  const row = "flex min-h-12 w-full items-center gap-3 rounded-[10px] px-2 text-left font-medium hover:bg-raised [&_svg]:size-5";
  return (
    <Sheet open={open} onOpenChange={setOpen} title={name} trigger={<Button variant="ghost" size="icon" aria-label={`Opties voor ${name}`} className="-mr-2 -mt-2"><Ellipsis /></Button>}>
      <div className="-mx-2">
        <button type="button" className={row} onClick={() => { close(); router.push(`/training/schema/${id}`); }}><Pencil strokeWidth={1.75} />Bewerken</button>
        <button type="button" className={row} disabled={dup.pending} onClick={() => dup.run({ id })}><Copy strokeWidth={1.75} />Dupliceren</button>
        <button type="button" className={row} disabled={arch.pending} onClick={() => arch.run({ id })}><Archive strokeWidth={1.75} />Archiveren</button>
      </div>
    </Sheet>
  );
}
export function ArchivedPlans({ items }: { items: { id: string; name: string }[] }) {
  const a = useAction(archivePlan, { success: "Schema staat terug" });
  return <Rows>{items.map((p) => <div key={p.id} className="flex items-center justify-between px-4 py-2"><span>{p.name}</span><Button variant="ghost" size="sm" disabled={a.pending} onClick={() => a.run({ id: p.id, restore: true })}>Terugzetten</Button></div>)}</Rows>;
}
