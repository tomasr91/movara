import { ChevronDown, TrendingUp, TriangleAlert, type LucideIcon } from "lucide-react";
import { Rows, Section } from "@/components/ui";
import type { analyse } from "@/lib/domain/insights";

type Tip = ReturnType<typeof analyse>[number];
const ICON: Record<Tip["tone"], [LucideIcon, string, string]> = { attention: [TriangleAlert, "text-warn", "Let op"], positive: [TrendingUp, "text-good", "Gaat goed"], neutral: [TrendingUp, "text-fg-2", "Opvallend"] };

/** Wat er uit je resultaten volgt: één regel per punt, met achter een tik wat je eraan doet en waar het op rust. */
export const Tips = ({ items }: { items: Tip[] }) => items.length > 0 && (
  <Section title="Wat je resultaten zeggen"><Rows>{items.map((t) => { const [Icon, color, label] = ICON[t.tone]; return (
    <details key={t.key} name="tip" data-testid="tip" className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-raised [&::-webkit-details-marker]:hidden"><Icon role="img" aria-label={label} className={`size-5 shrink-0 ${color}`} strokeWidth={1.9} /><h3 className="min-w-0 flex-1 font-medium leading-snug">{t.title}</h3><ChevronDown aria-hidden strokeWidth={1.75} className="size-4 shrink-0 text-fg-3 group-open:rotate-180" /></summary>
      <div className="space-y-2 px-4 pb-4 pl-12"><p className="font-medium">{t.nextStep}</p><p className="text-sm text-fg-2">{t.observation} {t.cause}</p></div>
    </details>); })}</Rows></Section>
);
