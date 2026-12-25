import Link from "next/link";
import type { ActivityRow } from "@/lib/domain/types";
import { dateRelative, duration, km } from "@/lib/format";
import { headline, nameOf } from "@/lib/labels";
import { SportIcon } from "./icons";
import { Badge } from "./ui";

export function ActivityItem({ a, today, badge, showDate = true }: { a: ActivityRow; today: string; badge?: string; showDate?: boolean }) {
  const sub = [showDate && dateRelative(a.date, today), a.title && a.category !== "strength" && a.typeName].filter(Boolean).join(", "), h = headline(a);
  return (
    <Link href={`/activiteiten/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-raised">
      <SportIcon icon={a.icon} category={a.category} />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-medium">{nameOf(a)}</span>{badge && <Badge>{badge}</Badge>}</span><span className="block truncate text-sm text-fg-2">{[sub, h].filter(Boolean).join(" · ")}</span></span>
      <span className="figure shrink-0 text-right text-sm leading-snug">{a.distanceM ? <span className="block text-base">{km(a.distanceM)}</span> : null}<span className={a.distanceM ? "text-fg-2" : "text-base"}>{duration(a.durationS)}</span></span>
    </Link>
  );
}
