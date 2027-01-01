"use client";
import { Trash2 } from "lucide-react";
import { deleteWeight } from "@/server/actions/body";
import { useAction } from "./client";
import { Button } from "./ui";

/** Voor een meting die niet klopt. Invullen kan niet: je gewicht komt van de weegschaal. */
export function DeleteWeight({ id }: { id: string }) { const a = useAction(deleteWeight, { success: "Meting verwijderd" }); return <Button variant="ghost" size="icon" aria-label="Meting verwijderen" disabled={a.pending} onClick={() => a.run({ id })}><Trash2 /></Button>; }
