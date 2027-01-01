"use client";
import { Activity, ChartNoAxesColumn, House, Settings, Timer } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { clock } from "@/lib/format";
import { DemoBar } from "./demo-bar";
import { Logo } from "./icons";

const ITEMS = [
  { href: "/", label: "Home", icon: House }, { href: "/activiteiten", label: "Activiteiten", icon: Activity },
  { href: "/analyse", label: "Analyse", icon: ChartNoAxesColumn },
];
export type NavData = {
  isDemo: boolean;
  active: { id: string; name: string; startedAt: string; pausedAt: string | null; pausedSeconds: number } | null;
};
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`) || (href === "/activiteiten" && path.startsWith("/training")) || (href === "/analyse" && path.startsWith("/coach")));

export function elapsed(a: NonNullable<NavData["active"]>, now: number) { return ((a.pausedAt ? Date.parse(a.pausedAt) : now) - Date.parse(a.startedAt)) / 1000 - a.pausedSeconds; }

export function Shell({ data, children }: { data: NavData; children: React.ReactNode }) {
  const path = usePathname(), inSession = path.startsWith("/training/sessie");
  return (
    <div className="lg:pl-60">
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-3 focus:py-2 focus:text-bg">Naar inhoud</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-bg px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 px-3" aria-label="Movara, naar Home"><Logo /></Link>
        <nav aria-label="Hoofdmenu" className="space-y-0.5">{ITEMS.map((i) => <SideLink key={i.href} {...i} active={isActive(path, i.href)} />)}</nav>
        <nav aria-label="Beheer" className="mt-auto space-y-0.5"><SideLink href="/instellingen" label="Instellingen" icon={Settings} active={path.startsWith("/instellingen")} /></nav>
      </aside>
      {data.isDemo && <DemoBar />}
      <main id="inhoud" className={cn("mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 lg:pb-16 lg:pt-8", inSession ? "pb-40" : data.active ? "pb-under-bar" : "pb-under-nav")}>{children}</main>
      {!inSession && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:left-60">
          {data.active && <ActiveBar active={data.active} />}
          <div className="lg:hidden">
            <nav aria-label="Hoofdmenu" className="pb-safe grid grid-cols-3 border-t bg-card">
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
