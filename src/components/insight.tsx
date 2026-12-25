import { ChevronDown, CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";
import type { Insight } from "@/lib/domain/insights";
import { cn } from "@/lib/cn";
import { KeyValues } from "./ui";

const CONF = { low: "Laag", medium: "Redelijk", high: "Hoog" } as const;
export const ToneIcon = ({ tone }: { tone: string }) => tone === "attention" ? <CircleAlert className="mt-0.5 size-5 shrink-0 text-accent-text" strokeWidth={1.75} aria-label="Aandachtspunt" /> : tone === "positive" ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-good" strokeWidth={1.75} aria-label="Gaat goed" /> : <Info className="mt-0.5 size-5 shrink-0 text-fg-3" strokeWidth={1.75} aria-hidden />;

type Shown = Omit<Insight, "priority" | "topic" | "metric" | "key" | "confidence" | "tone"> & { confidence: string; tone: string };
/** Vaste opbouw van elk inzicht: waarneming, gegevens, oorzaak, betrouwbaarheid, vervolgstap. */
export function InsightCard({ i, open, actions }: { i: Shown; open?: boolean; actions?: ReactNode }) {
  return (
    <details open={open} className="group rounded-2xl border bg-card">
      <summary className="flex list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden"><ToneIcon tone={i.tone} /><span className="min-w-0 flex-1"><span className="block font-semibold">{i.title}</span><span className="mt-0.5 block text-fg-2">{i.observation}</span></span><ChevronDown className="mt-0.5 size-5 shrink-0 text-fg-3 transition-transform duration-150 group-open:rotate-180" /></summary>
      <div className="space-y-4 px-4 pb-4 pl-12">
        <Block label="Gegevens"><KeyValues rows={i.evidence} /></Block>
        <Block label="Mogelijke oorzaak"><p>{i.cause}</p></Block>
        <Block label="Betrouwbaarheid"><p><span className={cn("font-medium", i.confidence === "low" && "text-warn")}>{CONF[i.confidence as keyof typeof CONF]}.</span> {i.confidenceReason}</p></Block>
        <Block label="Volgende stap"><p className="font-medium">{i.nextStep}</p></Block>
        {actions}
      </div>
    </details>
  );
}
const Block = ({ label, children }: { label: string; children: ReactNode }) => <div><h4 className="mb-1 text-sm font-medium text-fg-2">{label}</h4>{children}</div>;
