import { ArrowDown, ArrowUp, ChevronRight, HeartPulse, Repeat2, Route, Snail, type LucideIcon } from "lucide-react";
import type { SportTip } from "@/lib/domain/sport-tip";
import { Sheet } from "./client";
import { TipMachines } from "./machine-picture";
import { Card } from "./ui";

const TipText = ({ t }: { t: SportTip }) => <><p className="font-semibold leading-snug">{t.title}</p><p className="mt-1 text-fg-2">{t.why}</p><p className="mt-1 font-medium">{t.step}</p><TipMachines slugs={t.machines} /></>;
export const TipList = ({ tips }: { tips: SportTip[] }) => <Card><ul className="space-y-4">{tips.map((t) => <li key={t.key}><TipText t={t} /></li>)}</ul></Card>;

const ICONS: [RegExp, LucideIcon][] = [[/longer/, Route], [/harder/, ArrowUp], [/less|calm|tired/, ArrowDown], [/more/, Repeat2], [/easy|easier|even/, Snail]];
/** Een tip op één regel met een icoon. De uitleg staat achter een tik. */
export function TipLine({ t, icon }: { t: { key: string; title: string; why: string; step?: string }; icon?: LucideIcon }) {
  const Icon = icon ?? ICONS.find(([k]) => k.test(t.key))?.[1] ?? HeartPulse;
  return (
    <Sheet title={t.title} trigger={<button type="button" data-testid="tipregel" className="flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 text-left hover:bg-raised"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text"><Icon className="size-[18px]" strokeWidth={2} /></span><span className="min-w-0 flex-1 font-semibold leading-tight">{t.title}</span><ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" /></button>}>
      <p className="text-fg-2">{t.why}</p>{t.step && <p className="mt-2 font-medium">{t.step}</p>}
    </Sheet>
  );
}
