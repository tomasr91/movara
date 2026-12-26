"use client";
import { useState } from "react";
import type { Attention } from "@/lib/domain/muscle-attention";
import type { StrengthTrend } from "@/lib/domain/strength-tests";
import { MUSCLE_LABEL } from "@/lib/domain/types";
import { dec, duration } from "@/lib/format";
import { BodyMap } from "./body-map";
import { Choice } from "./client";
import { StrengthTrends } from "./strength-trends";
import { Card, LinkButton } from "./ui";

export type Tab = "cardio" | "strength";
const EMPTY = {
  cardio: { text: "In de laatste vier weken staat er nog geen cardio.", href: "/activiteiten/nieuw", label: "Activiteit toevoegen" },
  strength: { text: "In de laatste vier weken staan er nog geen sets. Die komen binnen via COMMIT.", href: "/instellingen/integraties", label: "COMMIT koppelen" },
};
export const skippedText = (tab: Tab, n: number) => tab === "strength" ? `${n} ${n === 1 ? "krachttraining" : "krachttrainingen"} zonder sets ${n === 1 ? "telt" : "tellen"} niet mee.` : `${n} ${n === 1 ? "activiteit is" : "activiteiten zijn"} niet aan spieren toe te wijzen.`;
export const amount = (tab: Tab, v: number) => !v ? "–" : tab === "cardio" ? duration(v) : `${dec(v)} ${v === 1 ? "set" : "sets"}`;

/** Het spierfiguur met daaronder per spiergroep hoeveel aandacht die kreeg, voor cardio en kracht apart. */
export function MuscleAttention({ trends, ...p }: Record<Tab, Attention> & { trends: StrengthTrend[] }) {
  const [tab, setTab] = useState<Tab>(trends.length || (!p.cardio.counted && p.strength.counted) ? "strength" : "cardio"), d = p[tab], e = EMPTY[tab];
  return (
    <div className="mx-auto max-w-xl">
      <BodyMap className="mx-auto max-w-[22rem]" label={`Aandacht per spiergroep, ${tab === "cardio" ? "cardio" : "kracht"}`} level={Object.fromEntries(d.muscles.map((m) => [m.id, m.level]))} />
      <Choice label="Soort training" className="my-5" value={tab} onChange={setTab} options={[{ value: "cardio", label: "Cardio" }, { value: "strength", label: "Kracht" }]} />
      {tab === "strength" && trends.length > 0 && <StrengthTrends items={trends} />}
      {d.counted ? <Card>
        <ul className="space-y-3">{d.muscles.map((m) => <li key={m.id} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-3"><span className="font-medium">{MUSCLE_LABEL[m.id]}</span><span aria-hidden className="h-2.5 overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px] bg-accent" style={{ width: `${m.level * 100}%` }} /></span><span className="figure text-right">{amount(tab, m.value)}</span></li>)}</ul>
        <p className="mt-4 text-2xs text-fg-3">Laatste vier weken. {tab === "cardio" ? "Een schatting: je tijd telt zwaarder voor spieren die bij die sport meer doen." : "Een set telt half voor spieren die meehelpen."}{d.skipped > 0 && ` ${skippedText(tab, d.skipped)}`}</p>
      </Card> : <div className="rounded-2xl border border-dashed border-line-strong px-5 py-8 text-center text-fg-2"><p>{e.text}{d.skipped > 0 && ` ${skippedText(tab, d.skipped)}`}</p><LinkButton href={e.href} className="mt-4">{e.label}</LinkButton></div>}
    </div>
  );
}
