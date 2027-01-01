import { ChevronRight } from "lucide-react";
import Link from "~/link";
import type { DayItem } from "@/lib/domain/activity-stats";
import type { ActivityRow } from "@/lib/domain/types";
import { dateRelative, duration, km } from "@/lib/format";
import { headline, nameOf } from "@/lib/labels";
import { SportIcon } from "./icons";
import { Badge } from "./ui";

/** Rechts op elke regel. Opent hij het verslag van die dag, dan hoort een schermlezer dat ook. */
const Open = ({ report }: { report: boolean }) => <>{report && <span className="sr-only">Verslag</span>}<ChevronRight aria-hidden className="size-4 shrink-0 text-fg-3" strokeWidth={1.75} /></>;
const opensReport = (href?: string) => !!href?.startsWith("/verslag");

export function ActivityItem({ a, today, badge, showDate = true, href }: { a: ActivityRow; today: string; badge?: string; showDate?: boolean; /** Standaard de pagina van de activiteit zelf. */ href?: string }) {
  // De soort staat er alleen bij als de naam hem niet al noemt. Met een afstand staat die rechts, en de tijd ernaast in de kleine regel.
  const name = nameOf(a), sub = [showDate && dateRelative(a.date, today), a.title && a.category !== "strength" && !name.toLowerCase().includes(a.typeName.toLowerCase()) && a.typeName].filter(Boolean).join(", ");
  const time = a.loose || (a.category === "strength" && a.setCount) ? null : duration(a.durationS), big = a.distanceM ? km(a.distanceM) : time;
  return (
    <Link data-testid="rij" href={href ?? `/activiteiten/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised">
      <SportIcon icon={a.icon} category={a.category} />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-medium">{name}</span>{badge && <Badge>{badge}</Badge>}</span><span className="block truncate text-sm text-fg-2">{[sub, a.distanceM && time, headline(a)].filter(Boolean).join(" · ")}</span></span>
      {big && <span className="figure shrink-0 whitespace-nowrap text-lg">{big}</span>}
      <Open report={opensReport(href)} />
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
      <Open report={opensReport(href)} />
    </Link>
  );
}
