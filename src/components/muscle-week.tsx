import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Attention } from "@/lib/domain/muscle-attention";
import { MUSCLE_LABEL, type MuscleId } from "@/lib/domain/types";
import { cn } from "@/lib/cn";
import { EnoughBar, EnoughFigure, EnoughLegend } from "./enough";
import { amount, skippedText, type Tab } from "./muscle-attention";

type View = Tab | "both";
const TABS = [{ value: "cardio", label: "Cardio" }, { value: "strength", label: "Kracht" }] as const;
const EMPTY = { both: "Nog niets in deze dagen.", cardio: "Nog geen cardio in deze dagen.", strength: "Nog geen sets in deze dagen. Die komen binnen via COMMIT." };
/** De spier onder de vinger, of anders de dichtstbijzijnde: sommige vlakken zijn smaller dan een vingertop. */
function muscleAt(x: number, y: number): MuscleId | null {
  for (let r = 0; r <= 20; r += 4) for (let a = 0; a < (r ? 12 : 1); a++) {
    const id = document.elementFromPoint(x + r * Math.cos((a * Math.PI) / 6), y + r * Math.sin((a * Math.PI) / 6))?.getAttribute("data-muscle");
    if (id) return id as MuscleId;
  }
  return null;
}

/** Rustig spierfiguur voor Home: cardio en kracht samen, of één van beide als je die knop indrukt. De cijfers staan alleen in beeld zolang je een spier ingedrukt houdt, of met de muis aanwijst. */
export function MuscleWeek({ small, ...p }: Record<View, Attention> & { /** Iets kleiner, als er op Home nog een kaart boven staat. */ small?: boolean }) {
  const [tab, setTab] = useState<View>("both"), [tip, setTip] = useState<{ id: MuscleId; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null), timer = useRef<number | undefined>(undefined), d = p[tab];
  const hide = () => { clearTimeout(timer.current); setTip(null); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (cx: number, cy: number) => {
    const id = muscleAt(cx, cy), r = box.current?.getBoundingClientRect();
    if (!id || !r) return setTip(null);
    setTip({ id, x: Math.min(Math.max(cx - r.left, 112), r.width - 112), y: cy - r.top - 20 });
  };
  // Even wachten bij aanraken, zodat er niets opflitst als je alleen langs scrolt.
  const down = (e: PointerEvent) => { if (e.pointerType === "mouse") return; const { clientX, clientY } = e; clearTimeout(timer.current); timer.current = window.setTimeout(() => show(clientX, clientY), 150); };
  const row = (t: Tab, id: MuscleId) => p[t].muscles.find((m) => m.id === id)!;
  return (
    <div>
      <div ref={box} className="relative select-none [-webkit-touch-callout:none]" onPointerDown={down} onPointerMove={(e) => { if (e.pointerType === "mouse") show(e.clientX, e.clientY); }} onPointerUp={(e) => { if (e.pointerType !== "mouse") hide(); }} onPointerCancel={hide} onPointerLeave={hide} onContextMenu={(e) => e.preventDefault()}>
        <EnoughFigure data={d} className={cn("mx-auto", small ? "max-w-[12.75rem]" : "max-w-[17rem]")} active={tip?.id} label={`Aandacht per spiergroep in de laatste 7 dagen, ${tab === "both" ? "cardio en kracht samen" : tab === "cardio" ? "cardio" : "kracht"}`} />
        {tip && <div role="tooltip" className="pointer-events-none absolute z-20 w-56 -translate-x-1/2 -translate-y-full rounded-xl border border-line-strong bg-card p-3 shadow-[0_8px_24px_rgb(0_0_0/0.14)]" style={{ left: tip.x, top: tip.y }}>
          <p className="mb-2 font-semibold">{MUSCLE_LABEL[tip.id]}</p>
          <div className="space-y-1.5 text-sm">{TABS.map((t) => { const m = row(t.value, tip.id); return <div key={t.value} className="grid grid-cols-[3.25rem_1fr_4.25rem] items-center gap-2"><span className="text-fg-2">{t.label}</span><EnoughBar level={m.level} className="h-2" /><span className="figure text-right">{amount(t.value, m)}</span></div>; })}</div>
        </div>}
      </div>
      <EnoughLegend className="mt-3" />
      <div role="group" aria-label="Alleen tonen" className={cn("grid grid-cols-2 gap-2", small ? "mt-3" : "mt-4")}>{TABS.map((t) => <button key={t.value} type="button" aria-pressed={tab === t.value} onClick={() => setTab(tab === t.value ? "both" : t.value)} className={cn("h-10 rounded-[10px] border border-line-strong text-sm font-medium text-fg-2 transition-colors duration-150 hover:bg-raised", tab === t.value && "border-fg bg-fg text-card hover:bg-fg")}>{t.label}</button>)}</div>
      <p className="mt-2 text-center text-2xs text-fg-3 empty:hidden">{d.counted ? "" : EMPTY[tab]}{TABS.filter((t) => (tab === "both" || tab === t.value) && p[t.value].skipped).map((t) => ` ${skippedText(t.value, p[t.value].skipped)}`)}</p>
      {d.counted > 0 && <ul className="sr-only">{d.muscles.map((m) => <li key={m.id}>{MUSCLE_LABEL[m.id]}: {TABS.filter((t) => (tab === "both" || tab === t.value) && row(t.value, m.id).value).map((t) => `${amount(t.value, row(t.value, m.id)).toLowerCase()} ${t.label.toLowerCase()}`).join(", ") || "niets"}</li>)}</ul>}
    </div>
  );
}
