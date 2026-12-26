"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { PERIODS, PERIOD_LABEL, type Period } from "@/lib/domain/dates";
import { cn } from "@/lib/cn";
import { Choice } from "./client";

function useParams() {
  const router = useRouter(), path = usePathname(), q = useSearchParams(), [pending, start] = useTransition();
  const set = (v: Record<string, string | null>) => start(() => {
    const n = new URLSearchParams(q);
    for (const [k, x] of Object.entries(v)) if (x) n.set(k, x); else n.delete(k);
    const s = n.toString(); router.replace(s ? `${path}?${s}` : path, { scroll: false });
  });
  return { q, set, pending };
}

/** Periodekeuze boven grafieken. Staat in de URL, dus deelbaar en terug te vinden. */
export function PeriodFilter({ value, className }: { value: Period; className?: string }) {
  const { set, pending } = useParams();
  return <Choice label="Periode" className={cn("mb-4 transition-opacity", pending && "opacity-60", className)} value={value} onChange={(periode) => set({ periode })} options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />;
}
