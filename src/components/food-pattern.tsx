import type { FoodPattern } from "@/lib/domain/food-patterns";
import { Explain } from "./timeline";
import { Card } from "./ui";

/** Eén patroon: twee balken tegenover je doel, en eronder wat je kunt doen. */
export function FoodPatternCard({ p }: { p: FoodPattern }) {
  const max = Math.max(p.goal, ...p.bars.map((b) => b.grams)) * 1.04;
  return (
    <Card data-testid="patroon">
      <div className="flex items-start justify-between gap-2"><h3 className="leading-snug">{p.title}</h3><Explain title={p.title}><p className="text-fg-2">{p.why}</p></Explain></div>
      <ul className="mt-3 space-y-2.5">{p.bars.map((b) => (
        <li key={b.label}><div className="flex justify-between text-sm"><span className="text-fg-2">{b.label}</span><span className="figure">{b.grams} g</span></div>
          <div aria-hidden className="relative mt-1 h-2.5"><span className="block h-full overflow-hidden rounded-[4px] bg-track"><span className="block h-full rounded-[4px]" style={{ width: `${(b.grams / max) * 100}%`, background: b.grams >= p.goal * 0.85 ? "var(--good)" : "var(--enough-low)" }} /></span><span className="absolute -inset-y-1 w-0.5 bg-fg" style={{ left: `${(p.goal / max) * 100}%` }} /></div></li>))}</ul>
      <p className="mt-2 text-right text-2xs text-fg-2">Streepje is je doel, {p.goal} g</p>
      <p className="mt-2 font-medium">{p.step}</p>
    </Card>
  );
}
