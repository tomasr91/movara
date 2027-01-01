import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteWeight, restoreWeight } from "@/server/actions/body";
import { useAction } from "./client";
import { Button } from "./ui";

/** Voor een meting die niet klopt. Invullen kan niet: je gewicht komt van de weegschaal. Wissen kan direct, omdat het ook direct terug te draaien is. */
export function DeleteWeight({ id }: { id: string }) {
  const back = useAction(restoreWeight, { success: "Meting staat terug" });
  const a = useAction(deleteWeight, { done: (row) => { if (row) toast("Meting verwijderd", { duration: 8000, action: { label: "Ongedaan maken", onClick: () => back.run(row) } }); } });
  return <Button variant="ghost" size="icon" aria-label="Meting verwijderen" disabled={a.pending} onClick={() => a.run({ id })}><Trash2 /></Button>;
}
