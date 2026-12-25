"use client";
import type { ActivityRow } from "@/lib/domain/types";
import { dateRelative, duration, km } from "@/lib/format";
import { nameOf, SOURCE_LABEL } from "@/lib/labels";
import { resolveDuplicate } from "@/server/actions/activities";
import { useAction } from "./client";
import { Button, Card } from "./ui";

const line = (a: ActivityRow) => `${SOURCE_LABEL[a.source]}: ${nameOf(a)}, ${duration(a.durationS)}${a.distanceM ? `, ${km(a.distanceM)}` : ""}`;
export function DuplicateReview({ items, today }: { items: { dup: ActivityRow; original: ActivityRow | null }[]; today: string }) {
  const a = useAction(resolveDuplicate, { success: "Verwerkt" });
  return (
    <Card className="mb-6">
      <h2 className="font-semibold">{items.length === 1 ? "Eén mogelijk dubbele activiteit" : `${items.length} mogelijk dubbele activiteiten`}</h2>
      <p className="text-sm text-fg-2">Ze tellen nog niet mee in je statistieken.</p>
      <ul className="mt-3 divide-y">{items.slice(0, 5).map(({ dup, original }) => (
        <li key={dup.id} className="flex flex-col gap-2 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm"><p className="font-medium">{dateRelative(dup.date, today)}</p>{original && <p className="text-fg-2">{line(original)}</p>}<p className="text-fg-2">{line(dup)}</p></div>
          <div className="flex gap-2"><Button size="sm" disabled={a.pending} onClick={() => a.run({ id: dup.id, keep: false })}>Dubbel verwijderen</Button><Button size="sm" disabled={a.pending} onClick={() => a.run({ id: dup.id, keep: true })}>Beide houden</Button></div>
        </li>))}</ul>
    </Card>
  );
}
