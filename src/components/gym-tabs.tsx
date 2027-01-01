import { useState, type ReactNode } from "react";
import { Choice } from "./client";

/** Kracht en cardio achter Gym. Beide blijven bestaan, zodat een lopende timer doorgaat als je wisselt. */
export function GymTabs({ strength, cardio }: { strength: ReactNode; cardio: ReactNode }) {
  const [tab, setTab] = useState<"strength" | "cardio">("strength");
  return (
    <>
      <Choice label="Onderdeel" value={tab} onChange={setTab} options={[{ value: "strength", label: "Kracht" }, { value: "cardio", label: "Cardio" }]} className="mb-4" />
      <div hidden={tab !== "strength"}>{strength}</div><div hidden={tab !== "cardio"}>{cardio}</div>
    </>
  );
}
