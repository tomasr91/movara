"use client";
import { Camera, HeartPulse, Ruler, Scale as ScaleIcon, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { dateFull } from "@/lib/format";
import { deletePhoto, deleteWeight, savePhoto } from "@/server/actions/body";
import { Choice, ConfirmButton, Field, Input, Select, Sheet, shrinkImage, useAction } from "./client";
import { MeasurementForm, RecoveryForm, WeightForm } from "./forms/body-forms";
import { Button, Card } from "./ui";

export function BodyActions({ today, weight, extra }: { today: string; weight: string; extra: string[] }) {
  const [open, set] = useState<"w" | "m" | "f" | null>(null), close = () => set(null);
  return (
    <div className="mb-5 grid grid-cols-3 gap-2">
      <Button onClick={() => set("w")}><ScaleIcon />Gewicht</Button><Button onClick={() => set("m")}><Ruler />Maten</Button><Button onClick={() => set("f")}><Camera />Foto</Button>
      <Sheet open={open === "w"} onOpenChange={(o) => !o && close()} title="Gewicht vastleggen"><WeightForm today={today} initial={weight} done={close} /></Sheet>
      <Sheet open={open === "m"} onOpenChange={(o) => !o && close()} title="Maten vastleggen" description="Vul alleen in wat je hebt gemeten."><MeasurementForm today={today} extra={extra} done={close} /></Sheet>
      <Sheet open={open === "f"} onOpenChange={(o) => !o && close()} title="Voortgangsfoto"><PhotoForm today={today} done={close} /></Sheet>
    </div>
  );
}
export function RecoveryButton({ today }: { today: string }) { const [o, set] = useState(false); return <Sheet open={o} onOpenChange={set} title="Slaap en herstel" description="Alles is optioneel. Vul in wat je weet." trigger={<Button><HeartPulse />Vastleggen</Button>}><RecoveryForm today={today} done={() => set(false)} /></Sheet>; }
export function DeleteWeight({ id }: { id: string }) { const a = useAction(deleteWeight, { success: "Meting verwijderd" }); return <Button variant="ghost" size="icon" aria-label="Meting verwijderen" disabled={a.pending} onClick={() => a.run({ id })}><Trash2 /></Button>; }

type Pose = "front" | "side" | "back";
const POSE: Record<string, string> = { front: "Voorkant", side: "Zijkant", back: "Achterkant" };
function PhotoForm({ today, done }: { today: string; done: () => void }) {
  const ref = useRef<HTMLInputElement>(null), [src, setSrc] = useState<string | null>(null), [date, setDate] = useState(today), [pose, setPose] = useState<Pose>("front"), [error, setError] = useState<string | null>(null), a = useAction(savePhoto, { success: "Foto bewaard", done });
  return (
    <div className="space-y-4">
      <input ref={ref} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Foto kiezen" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { setError(null); setSrc(await shrinkImage(f)); } catch { setError("Deze foto kan niet worden gelezen."); } }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- lokale voorvertoning */}
      {src && <img src={src} alt="Gekozen foto" className="mx-auto max-h-72 rounded-xl" />}
      <Button className="w-full" onClick={() => ref.current?.click()}><Camera />{src ? "Andere foto" : "Foto kiezen"}</Button>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <Choice label="Houding" value={pose} onChange={setPose} options={(["front", "side", "back"] as const).map((v) => ({ value: v, label: POSE[v] }))} />
      <Field label="Datum" hint="Locatiegegevens worden uit de foto verwijderd.">{(id) => <Input id={id} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      <Button variant="primary" className="w-full" disabled={!src || a.pending} onClick={() => src && a.run({ date, pose, dataUrl: src })}>Bewaren</Button>
    </div>
  );
}

type P = { id: string; date: string; pose: string };
/** Twee momenten naast elkaar, in dezelfde houding. */
export function PhotoCompare({ photos }: { photos: P[] }) {
  const poses = (["front", "side", "back"] as Pose[]).filter((p) => photos.some((x) => x.pose === p)), [pose, setPose] = useState<Pose>(poses[0]), list = photos.filter((p) => p.pose === pose), [pick, setPick] = useState<Record<string, string>>({});
  const del = useAction(deletePhoto, { success: "Foto verwijderd" }), at = (k: "a" | "b", def?: P) => list.find((p) => p.id === pick[k]) ?? def, a = at("a", list.at(-1)), b = at("b", list[0]);
  const side = (k: "a" | "b", p: P | undefined, label: string) => p && (
    <div className="min-w-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- privéfoto achter de login, niet via de beeldoptimalisatie */}
      <img src={`/api/foto/${p.id}`} alt={`${POSE[pose]}, ${dateFull(p.date)}`} className="aspect-[3/4] w-full rounded-xl bg-raised object-cover" loading="lazy" />
      <div className="mt-2 flex gap-1"><Select aria-label={label} value={p.id} onChange={(e) => setPick({ ...pick, [k]: e.target.value })} className="h-10 text-sm">{list.map((x) => <option key={x.id} value={x.id}>{dateFull(x.date)}</option>)}</Select><ConfirmButton variant="ghost" size="icon-sm" className="h-10" aria-label="Foto verwijderen" title="Foto verwijderen?" text="Dit kan niet ongedaan worden gemaakt." confirm="Verwijderen" onConfirm={() => del.run({ id: p.id })}><Trash2 /></ConfirmButton></div>
    </div>);
  return <Card>{poses.length > 1 && <Choice className="mb-4" label="Houding" value={pose} onChange={setPose} options={poses.map((v) => ({ value: v, label: POSE[v] }))} />}<div className="mx-auto grid max-w-xl grid-cols-2 gap-3">{list.length > 1 && side("a", a, "Eerste foto")}{side("b", b, "Tweede foto")}</div></Card>;
}
