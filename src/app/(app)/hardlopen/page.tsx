import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { TipLine } from "@/components/plan";
import { RunToday } from "@/components/run-plan";
import { PageHeader, Section } from "@/components/ui";
import { analyse } from "@/lib/domain/insights";
import { nextUp } from "@/lib/domain/next-up";
import { runPlan } from "@/lib/domain/plan";
import { dateRelative } from "@/lib/format";
import { getContext } from "@/server/context";
import { coachData } from "@/server/queries";

export const metadata = { title: "Hardlopen" };
export default async function Run() {
  const ctx = await getContext(), d = await coachData(ctx), p = runPlan(d, analyse(d));
  const next = nextUp(d, ctx.weekGoal);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader back={{ href: "/", label: "Home" }} title="Hardlopen" sub={next.key === "run" ? `Volgende. ${next.reason}.` : undefined} />
      {p.first && <div className="mb-3"><TipLine t={p.first} /></div>}
      
      <RunToday p={p} own={!!d.easyHr} />
      {p.last && <Link href={`/verslag?dag=${p.last.date}`} className="mt-3 flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-4 py-2.5 hover:bg-raised"><span className="min-w-0 flex-1"><span className="block font-semibold">Laatste loop</span><span className="block text-sm text-fg-2">{p.last.text}</span></span><span className="text-sm text-fg-2">{dateRelative(p.last.date, ctx.today)}</span><ChevronRight aria-hidden className="size-4 text-fg-3" /></Link>}
      {p.later.length > 0 && <Section title="Voor een andere keer"><div className="space-y-2">{p.later.map((t) => <TipLine key={t.key} t={t} />)}</div></Section>}
    </div>
  );
}
