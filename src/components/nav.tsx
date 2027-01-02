import { Activity, ChartNoAxesColumn, House, Settings } from "lucide-react";
import Link from "~/link";
import app from "$app/app.config";
import { usePathname } from "~/navigation";
import { cn } from "@/lib/cn";
import { DemoBar } from "./demo-bar";
import { Logo } from "./icons";

const ICON = { home: House, activity: Activity, chart: ChartNoAxesColumn }, ITEMS = app.nav.map((i) => ({ ...i, icon: ICON[i.icon] }));
const isActive = (path: string, href: string) => (href === "/" ? path === "/" || path === "/week" : path === href || path.startsWith(`${href}/`) || (href === "/activiteiten" && path.startsWith("/training")) || (href === "/analyse" && path.startsWith("/coach")));

export function Shell({ isDemo, children }: { isDemo: boolean; children: React.ReactNode }) {
  const path = usePathname(), inSession = path.startsWith("/training/sessie");
  return (
    <div className="lg:pl-60">
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-fg focus:px-3 focus:py-2 focus:text-bg">Naar inhoud</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-bg px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 px-3" aria-label={`${app.name}, naar Home`}><Logo /></Link>
        <nav aria-label="Hoofdmenu" className="space-y-0.5">{ITEMS.map((i) => <SideLink key={i.href} {...i} active={isActive(path, i.href)} />)}</nav>
        <nav aria-label="Beheer" className="mt-auto space-y-0.5"><SideLink href="/instellingen" label="Instellingen" icon={Settings} active={path.startsWith("/instellingen")} /></nav>
      </aside>
      {isDemo && <DemoBar />}
      <main id="inhoud" className={cn("mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 lg:pb-16 lg:pt-8", inSession ? "pb-40" : "pb-under-nav")}>{children}</main>
      {/* De balk heeft de achtergrondkleur van de app, want Android kleurt de strook eronder met `background_color` uit het manifest. */}
      {!inSession && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden">
            <nav aria-label="Hoofdmenu" className="pb-safe grid grid-cols-3 border-t bg-bg">
              {ITEMS.map(({ href, label, icon: I }) => { const on = isActive(path, href); return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("flex h-[60px] flex-col items-center justify-center gap-1 text-2xs font-medium text-fg-3", on && "text-fg")}><I className={cn("size-[22px]", on && "text-accent")} strokeWidth={1.75} />{label}</Link>; })}
            </nav>
        </div>
      )}
    </div>
  );
}
function SideLink({ href, label, icon: I, active }: { href: string; label: string; icon: typeof House; active: boolean }) {
  return <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-[10px] px-3 font-medium text-fg-2 transition-colors duration-150 hover:bg-raised hover:text-fg", active && "bg-raised text-fg")}><I className={cn("size-[18px]", active && "text-accent")} strokeWidth={1.75} />{label}</Link>;
}
