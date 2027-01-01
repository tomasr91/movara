import { ChevronRight } from "lucide-react";
import Link from "~/link";
import type { DayItem } from "@/lib/domain/activity-stats";
import type { ActivityRow } from "@/lib/domain/types";
import { dateRelative, duration, km } from "@/lib/format";
import { headline, nameOf } from "@/lib/labels";
import { SportIcon } from "./icons";
import { Badge } from "./ui";

/** Rechts op een regel die het verslag van die dag opent, zodat je ziet dat het erachter zit. */
const ToReport = () => <span className="flex shrink-0 items-center gap-0.5 text-sm font-medium text-accent-text">Verslag<ChevronRight aria-hidden className="size-4" /></span>;
const opensReport = (href?: string) => !!href?.startsWith("/verslag");

export function ActivityItem({ a, today, badge, showDate = true, href }: { a: ActivityRow; today: string; badge?: string; showDate?: boolean; /** Standaard de pagina van de activiteit zelf. */ href?: string }) {
  const sub = [showDate && dateRelative(a.date, today), a.title && a.category !== "strength" && a.typeName].filter(Boolean).join(", "), h = headline(a);
  return (
    <Link data-testid="rij" href={href ?? `/activiteiten/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised">
      <SportIcon icon={a.icon} category={a.category} />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-medium">{nameOf(a)}</span>{badge && <Badge>{badge}</Badge>}</span><span className="block truncate text-sm text-fg-2">{[sub, h].filter(Boolean).join(" · ")}</span></span>
      <span className="figure shrink-0 text-right text-sm leading-snug">{a.distanceM ? <span className="block text-base">{km(a.distanceM)}</span> : null}<span className={a.distanceM ? "text-fg-2" : "text-base"}>{a.loose || (a.category === "strength" && a.setCount) ? null : duration(a.durationS)}</span></span>
      {opensReport(href) && <ToReport />}
    </Link>
  );
}

const DID: Partial<Record<ActivityRow["category"], string>> = { ride: "fietsen", run: "hardlopen", walk: "wandelen", swim: "zwemmen" };
/** Alles van één gymbezoek in één regel. */
export function GymItem({ item, href }: { item: Extract<DayItem, { kind: "gym" }>; href: string }) {
  const parts = [item.sets > 0 && `${item.sets} ${item.sets === 1 ? "set" : "sets"}`, ...item.cardio.map((a) => `${duration(a.durationS)} ${DID[a.category] ?? a.typeName.toLowerCase()}`)].filter(Boolean);
  return (
    <Link data-testid="rij" href={href} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised">
      <SportIcon icon="strength" category="strength" />
      <span className="min-w-0 flex-1"><span className="block font-medium">Gym</span><span className="block truncate text-sm text-fg-2">{parts.join(" en ")}</span></span>
      {opensReport(href) ? <ToReport /> : <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" />}
    </Link>
  );
}
