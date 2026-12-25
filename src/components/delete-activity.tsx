"use client";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteActivity } from "@/server/actions/activities";
import { useAction } from "./client";
import { Button } from "./ui";

/** Verwijderen kan direct, omdat het ook direct terug te draaien is. */
export function DeleteActivity({ id }: { id: string }) {
  const router = useRouter();
  const back = useAction(deleteActivity, { success: "Activiteit staat terug" });
  const a = useAction(deleteActivity, { done: () => { router.push("/activiteiten"); toast("Activiteit verwijderd", { duration: 8000, action: { label: "Ongedaan maken", onClick: () => back.run({ id, restore: true }) } }); } });
  return <Button variant="danger" disabled={a.pending} onClick={() => a.run({ id })} aria-label="Verwijderen"><Trash2 /></Button>;
}
