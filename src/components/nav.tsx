"use client";
import { Activity, ChartNoAxesColumn, House, MessageCircle, MoonStar, Play, Plus, Scale as ScaleIcon, Settings, Target, Timer, Utensils } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { clock, inputNum } from "@/lib/format";
import { startWorkout } from "@/server/actions/training";
import { setDemoMode } from "@/server/actions/settings";
import { Sheet, useAction } from "./client";
import { RecoveryForm, WeightForm } from "./forms/body-forms";
import { Logo } from "./icons";
import { Button } from "./ui";

const ITEMS = [
  { href: "/", label: "Home", icon: House }, { href: "/activiteiten", label: "Activiteiten", icon: Activity }, { href: "/voeding", label: "Voeding", icon: Utensils },
  { href: "/analyse", label: "Analyse", icon: ChartNoAxesColumn }, { href: "/coach", label: "Coach", icon: MessageCircle },
];
export type NavData = {
  isDemo: boolean; today: string; weight: number | null; plans: { id: string; name: string; sets: number; today: boolean }[];
  active: { id: string; name: string; startedAt: string; pausedAt: string | null; pausedSeconds: number } | null;
};
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`) || (href === "/activiteiten" && path.startsWith("/training")));

export function elapsed(a: NonNullable<NavData["active"]>, now: number) { return ((a.pausedAt ? Date.parse(a.pausedAt) : now) - Date.parse(a.startedAt)) / 1000 - a.pausedSeconds; }

export function Shell({ data, children }: { data: NavData; children: React.ReactNode }) {
  const path = usePathname(), inSession = path.startsWith("/training/sessie");
  return (
    <div className="lg:pl-60">
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-3 focus:py-2 focus:text-bg">Naar inhoud</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-bg px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 px-3" aria-label="Movara, naar Home"><Logo /></Link>
        <QuickActions data={data} desktop />
        <nav aria-label="Hoofdmenu" className="mt-5 space-y-0.5">{ITEMS.map((i) => <SideLink key={i.href} {...i} active={isActive(path, i.href)} />)}</nav>
        <nav aria-label="Beheer" className="mt-auto space-y-0.5"><SideLink href="/doelen" label="Doelen" icon={Target} active={path.startsWith("/doelen")} /><SideLink href="/instellingen" label="Instellingen" icon={Settings} active={path.startsWith("/instellingen")} /></nav>
      </aside>
      {data.isDemo && <DemoBar />}
      <main id="inhoud" className={cn("mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 lg:pb-16 lg:pt-8", inSession ? "pb-40" : "pb-44")}>{children}</main>
      {!inSession && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:left-60">
          {data.active && <ActiveBar active={data.active} />}
          <div className="relative lg:hidden">
            {!data.active && <QuickActions data={data} />}
            <nav aria-label="Hoofdmenu" className="pb-safe grid grid-cols-5 border-t bg-card">
              {ITEMS.map(({ href, label, icon: I }) => { const on = isActive(path, href); return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("flex h-[60px] flex-col items-center justify-center gap-1 text-2xs font-medium text-fg-3", on && "text-fg")}><I className={cn("size-[22px]", on && "text-accent")} strokeWidth={1.75} />{label}</Link>; })}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
function SideLink({ href, label, icon: I, active }: { href: string; label: string; icon: typeof House; active: boolean }) {
  return <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-[10px] px-3 font-medium text-fg-2 transition-colors duration-150 hover:bg-raised hover:text-fg", active && "bg-raised text-fg")}><I className={cn("size-[18px]", active && "text-accent")} strokeWidth={1.75} />{label}</Link>;
}
function DemoBar() {
  const a = useAction(setDemoMode);
  return <div className="flex items-center justify-between gap-3 bg-fg px-4 py-2 text-sm text-bg sm:px-6"><span><strong className="font-semibold">Demo-gegevens.</strong> <span className="opacity-80 max-sm:hidden">Niets hiervan is van jou.</span></span><button type="button" disabled={a.pending} onClick={() => a.run({ on: false })} className="-my-1 h-9 shrink-0 font-medium underline underline-offset-4">Naar mijn gegevens</button></div>;
}

function useNow(on: boolean) {
  const [now, set] = useState<number | null>(null);
  useEffect(() => { if (!on) return; const tick = () => set(Date.now()); const first = setTimeout(tick, 0), t = setInterval(tick, 1000); return () => { clearTimeout(first); clearInterval(t); }; }, [on]);
  return now;
}
function ActiveBar({ active }: { active: NonNullable<NavData["active"]> }) {
  const now = useNow(!active.pausedAt), t = active.pausedAt ? elapsed(active, 0) : now ? elapsed(active, now) : null;
  return (
    <div className="px-3 pb-2 lg:flex lg:justify-end lg:p-6">
      <Link href={`/training/sessie/${active.id}`} className="flex h-14 items-center gap-3 rounded-2xl bg-accent pl-4 pr-2 text-accent-fg shadow-[0_6px_20px_rgb(0_0_0/0.18)] lg:w-80">
        <Timer className="size-5" strokeWidth={1.75} /><span className="min-w-0 flex-1 truncate font-medium">{active.name}<span className="figure ml-2 opacity-90">{active.pausedAt ? "Gepauzeerd" : t !== null ? clock(t) : ""}</span></span><span className="rounded-[10px] bg-black/15 px-3 py-2 text-sm font-medium">Verder</span>
      </Link>
    </div>
  );
}

/** Prominente actieknop: training starten staat altijd bovenaan. */
function QuickActions({ data, desktop }: { data: NavData; desktop?: boolean }) {
  const [open, setOpen] = useState(false), [form, setForm] = useState<"weight" | "recovery" | null>(null), router = useRouter();
  const start = useAction(startWorkout, { done: (d) => { setOpen(false); router.push(`/training/sessie/${d.id}`); } });
  const plans = [...data.plans].sort((a, b) => Number(b.today) - Number(a.today)), go = (href: string) => { setOpen(false); router.push(href); };
  if (desktop && data.active) return null;
  const row = "flex min-h-12 w-full items-center gap-3 rounded-[10px] px-2 text-left font-medium hover:bg-raised disabled:opacity-50";
  return (
    <>
      <Sheet open={open} onOpenChange={setOpen} title="Wat ga je doen?" trigger={desktop
        ? <Button variant="primary" className="w-full"><Plus />Start of voeg toe</Button>
        : <button type="button" aria-label="Training starten of iets toevoegen" className="absolute -top-[68px] right-4 grid size-14 place-items-center rounded-2xl bg-accent text-accent-fg shadow-[0_6px_20px_rgb(0_0_0/0.22)] transition-transform duration-150 active:scale-[0.97]"><Plus className="size-6" /></button>}>
        <h3 className="mb-1 text-sm font-medium text-fg-2">Training starten</h3>
        <div className="-mx-2">
          {plans.map((p) => <button key={p.id} type="button" disabled={start.pending} onClick={() => start.run({ planId: p.id })} className={row}><span className={cn("grid size-9 place-items-center rounded-lg", p.today ? "bg-accent text-accent-fg" : "bg-raised")}><Play className="size-4" /></span><span className="flex-1">{p.name}<span className="block text-sm font-normal text-fg-2">{p.today ? "Vandaag gepland, " : ""}{p.sets} sets</span></span></button>)}
          <button type="button" disabled={start.pending} onClick={() => start.run({ planId: null })} className={row}><span className="grid size-9 place-items-center rounded-lg bg-raised"><Play className="size-4" /></span>Vrije training</button>
        </div>
        <h3 className="mb-1 mt-4 text-sm font-medium text-fg-2">Vastleggen</h3>
        <div className="-mx-2">
          {([["Activiteit", Activity, () => go("/activiteiten/nieuw")], ["Eiwit", Utensils, () => go("/voeding?toevoegen=1")], ["Gewicht", ScaleIcon, () => { setOpen(false); setForm("weight"); }], ["Slaap en herstel", MoonStar, () => { setOpen(false); setForm("recovery"); }]] as const).map(([label, I, fn]) => <button key={label} type="button" onClick={fn} className={row}><span className="grid size-9 place-items-center rounded-lg bg-raised"><I className="size-[18px]" strokeWidth={1.75} /></span>{label}</button>)}
        </div>
      </Sheet>
      <Sheet open={form === "weight"} onOpenChange={(o) => !o && setForm(null)} title="Gewicht vastleggen"><WeightForm today={data.today} initial={inputNum(data.weight)} done={() => setForm(null)} /></Sheet>
      <Sheet open={form === "recovery"} onOpenChange={(o) => !o && setForm(null)} title="Slaap en herstel" description="Alles is optioneel. Vul in wat je weet."><RecoveryForm today={data.today} done={() => setForm(null)} /></Sheet>
    </>
  );
}
