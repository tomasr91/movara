"use client";
import { SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { PERIODS, PERIOD_LABEL, type Period } from "@/lib/domain/dates";
import { CATEGORY_LABEL } from "@/lib/domain/types";
import { SOURCE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";
import { Choice, Field, Input, Select, Sheet } from "./client";
import { Button } from "./ui";

function useParams() {
  const router = useRouter(), path = usePathname(), q = useSearchParams(), [pending, start] = useTransition();
  const set = (v: Record<string, string | null>) => start(() => {
    const n = new URLSearchParams(q);
    for (const [k, x] of Object.entries(v)) if (x) n.set(k, x); else n.delete(k);
    n.delete("meer"); const s = n.toString(); router.replace(s ? `${path}?${s}` : path, { scroll: false });
  });
  return { q, set, pending };
}

/** Periodekeuze boven grafieken. Staat in de URL, dus deelbaar en terug te vinden. */
export function PeriodFilter({ value, className }: { value: Period; className?: string }) {
  const { set, pending } = useParams();
  return <Choice label="Periode" className={cn("mb-4 transition-opacity", pending && "opacity-60", className)} value={value} onChange={(periode) => set({ periode })} options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />;
}

export function ActivityFilters({ types, sources }: { types: { id: string; name: string; category: string }[]; sources: string[] }) {
  const { q, set, pending } = useParams(), [open, setOpen] = useState(false), n = ["sport", "bron", "van", "tot"].filter((k) => q.get(k)).length;
  const cats = [...new Set(types.map((t) => t.category))];
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Select aria-label="Sport" className={cn("w-auto max-w-[13rem] flex-1 sm:flex-none", pending && "opacity-60")} value={q.get("sport") ?? ""} onChange={(e) => set({ sport: e.target.value })}>
        <option value="">Alle sporten</option>
        <optgroup label="Categorie">{cats.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]}</option>)}</optgroup>
        <optgroup label="Sport">{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
      </Select>
      <Sheet open={open} onOpenChange={setOpen} title="Filters" trigger={<Button><SlidersHorizontal />Filters{n > 0 && <span className="figure">({n})</span>}</Button>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Vanaf">{(id) => <Input id={id} type="date" value={q.get("van") ?? ""} onChange={(e) => set({ van: e.target.value })} />}</Field>
            <Field label="Tot en met">{(id) => <Input id={id} type="date" value={q.get("tot") ?? ""} onChange={(e) => set({ tot: e.target.value })} />}</Field>
          </div>
          <Field label="Bron">{(id) => <Select id={id} value={q.get("bron") ?? ""} onChange={(e) => set({ bron: e.target.value })}><option value="">Alle bronnen</option>{sources.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}</Select>}</Field>
          <Button variant="dark" className="w-full" onClick={() => setOpen(false)}>Toon activiteiten</Button>
        </div>
      </Sheet>
      {n > 0 && <Button variant="ghost" onClick={() => set({ sport: null, bron: null, van: null, tot: null })}>Wissen</Button>}
    </div>
  );
}
