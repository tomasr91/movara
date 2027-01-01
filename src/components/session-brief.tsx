import { ArrowDown, ArrowUp, Play } from "lucide-react";
import type { ReactNode } from "react";
import type { MachineAdvice } from "@/lib/domain/plan";
import type { Session, SessionTip } from "@/lib/domain/session-brief";
import { cn } from "@/lib/cn";
import { markStarted } from "~/started";
import { MachineIcon } from "./machine-picture";
import { Card, LinkButton, Section } from "./ui";

/** Waar je deze keer op let. Claude schrijft dit na elke training, zie docs/INTEGRATIES.md. */
export const SessionTips = ({ tips }: { tips: SessionTip[] }) => tips.length > 0 && (
  <Section title="Let deze keer op"><Card><ol className="space-y-4">{tips.map((t, i) => (
    <li key={t.key} data-testid="vooraf-tip" className="flex gap-3"><span aria-hidden className="figure grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm text-accent-text">{i + 1}</span><div className="min-w-0"><p className="font-semibold leading-snug">{t.title}</p><p className="mt-0.5 text-fg-2">{t.text}</p></div></li>))}</ol></Card></Section>
);
/** Waarom deze training nu het handigst is voor je doelen, of waarom je er beter mee wacht. `next` is er alleen als dit de volgende training is. */
export const WhyNext = ({ next, hold }: { next: { reason: string; helps: string } | null; hold: string | null }) => {
  if (!next && !hold) return null;
  const why = hold ?? next!.reason;
  return <p data-testid="waarom" className={cn("mb-5 rounded-2xl px-4 py-3", hold ? "border border-enough-low bg-card" : "bg-accent-soft")}><span className="font-semibold">{hold ? "Nu liever niet: " : "Nu het handigst: "}</span>{why[0].toLowerCase() + why.slice(1)}.{next && !hold && ` ${next.helps}.`}</p>;
};
export const StartButton = ({ session, href }: { session: Session; href: string }) => <div className="pointer-events-none sticky bottom-20 z-10 mt-5 lg:bottom-6"><LinkButton href={href} variant="primary" size="lg" className="pointer-events-auto w-full shadow-[0_6px_20px_rgb(0_0_0/0.18)]" onClick={() => markStarted(session)}><Play />Start training</LinkButton></div>;

/** Eén stap van de training, met de volgorde ervoor. */
export const Step = ({ n, title, sub, mark, children }: { n: number; title: string; sub?: string; mark?: ReactNode; children?: ReactNode }) => (
  <li className="py-4 first:pt-0 last:pb-0"><div className="flex items-start gap-3"><span aria-hidden className="figure grid size-7 shrink-0 place-items-center rounded-full bg-raised text-sm">{n}</span><div className="min-w-0 flex-1"><h3 className="font-semibold leading-7">{title}</h3>{sub && <p className="text-sm text-fg-2">{sub}</p>}</div>{mark && <span className="figure whitespace-nowrap text-lg leading-7">{mark}</span>}</div>{children}</li>
);
/** De apparaten van een ronde, klein, met wat je per set doet. Een pijl staat er alleen als het gewicht verandert. */
export const RoundTiles = ({ machines, sets }: { machines: MachineAdvice[]; sets?: boolean }) => (
  <ul className="mt-3 grid grid-cols-4 gap-x-1 gap-y-4">{machines.map((m) => { const changed = m.move === "lighter" || m.move === "heavier"; return (
    <li key={m.id} className="flex min-w-0 flex-col items-center text-center"><MachineIcon slug={m.id} className="size-12" /><span className="mt-1 text-2xs leading-tight text-fg-2">{m.name}</span>
      {sets && <span className={cn("figure mt-auto flex items-center whitespace-nowrap pt-0.5 text-2xs", changed && "text-accent-text")}>{changed && (m.move === "lighter" ? <ArrowDown aria-label="Lichter" className="size-3" /> : <ArrowUp aria-label="Zwaarder" className="size-3" />)}{m.set}</span>}</li>); })}</ul>
);
