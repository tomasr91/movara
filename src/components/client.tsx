"use client";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Dialog, Switch as RSwitch } from "radix-ui";
import { useEffect, useId, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import type { Result } from "@/server/action";
import { Button } from "./ui";

/** Roept een server action aan met laadstatus en foutmelding. */
export function useAction<I, T>(fn: (input: I) => Promise<Result<T>>, o: { success?: string | ((d: T) => string | undefined); done?: (d: T) => void } = {}) {
  const [pending, start] = useTransition();
  const run = (input: I, done?: (d: T) => void) => start(async () => {
    let r: Result<T>;
    try { r = await fn(input); } catch { toast.error("Geen verbinding. Je invoer is niet opgeslagen."); return; }
    if (!r.ok) { toast.error(r.error); return; }
    const msg = typeof o.success === "function" ? o.success(r.data) : o.success;
    if (msg) toast.success(msg);
    o.done?.(r.data); done?.(r.data);
  });
  return { run, pending };
}

/** Paneel: onderaan op mobiel, gecentreerd op desktop. */
/**
 * Op Android en iOS schuift het toetsenbord over de pagina heen, ook over wat onderaan vaststaat. Dit houdt een venster
 * boven het toetsenbord: `--kb` is hoeveel er onderaan bedekt is, `--vh` hoeveel hoogte er over is.
 */
function aboveKeyboard(el: HTMLElement | null) {
  const v = window.visualViewport;
  if (!el || !v) return;
  let kb = 0;
  const fit = () => {
    // De onderkant van het venster zonder verschuiving. offsetTop telt de openingsanimatie niet mee. Bij inzoomen, en op een breed scherm waar het venster in het midden staat, niets doen.
    const covered = v.scale > 1.01 || matchMedia("(min-width: 40rem)").matches ? 0 : Math.max(0, Math.round(el.offsetTop + el.offsetHeight + kb - v.offsetTop - v.height));
    if (covered === kb) return;
    kb = covered;
    el.style.setProperty("--kb", `${kb}px`); el.style.setProperty("--vh", kb ? `${Math.round(v.height) - 8}px` : "90dvh");
    const f = document.activeElement;
    if (kb && f && f !== el && el.contains(f)) f.scrollIntoView({ block: "nearest" });
  };
  v.addEventListener("resize", fit); v.addEventListener("scroll", fit); fit();
  return () => { v.removeEventListener("resize", fit); v.removeEventListener("scroll", fit); };
}
export function Sheet({ open, onOpenChange, title, description, children, trigger, wide }: { open?: boolean; onOpenChange?: (o: boolean) => void; title: string; description?: string; children: ReactNode; trigger?: ReactNode; wide?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-[fade-in_180ms_var(--ease-out)]" />
        <Dialog.Content ref={aboveKeyboard} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} {...(description ? {} : { "aria-describedby": undefined })} className={cn(
          "fixed inset-x-0 bottom-[var(--kb,0px)] z-50 flex max-h-[var(--vh,90dvh)] flex-col rounded-t-[20px] border bg-card shadow-[0_8px_40px_rgb(0_0_0/0.18)] outline-none data-[state=open]:animate-[sheet-in_300ms_var(--ease-out)]",
          "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[85dvh] sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[20px]", wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
            <div><Dialog.Title className="text-lg font-semibold leading-snug">{title}</Dialog.Title>{description && <Dialog.Description className="mt-0.5 text-sm text-fg-2">{description}</Dialog.Description>}</div>
            <Dialog.Close asChild><Button variant="ghost" size="icon-sm" aria-label="Sluiten" className="-mr-2 -mt-1.5"><X /></Button></Dialog.Close>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const field = "h-11 w-full rounded-[10px] border border-line-strong bg-card px-3 text-fg placeholder:text-fg-3 disabled:opacity-50";
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return <div className={cn("min-w-0", className)}><label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>{children(id)}{hint && <p className="mt-1.5 text-2xs text-fg-3">{hint}</p>}</div>;
}
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(field, className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn(field, "h-auto min-h-20 py-2.5", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(field, "select-arrow appearance-none pr-9", className)} {...p} />;

/** Getalveld dat een komma accepteert. Geeft altijd de ruwe tekst terug. */
export function NumberInput({ unit, className, ...p }: ComponentProps<"input"> & { unit?: string }) {
  return <div className="relative"><Input inputMode="decimal" autoComplete="off" className={cn(unit && "pr-12", className)} {...p} />{unit && <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-sm text-fg-3">{unit}</span>}</div>;
}
export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <label htmlFor={id} className="min-w-0"><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-fg-2">{hint}</span>}</label>
      <RSwitch.Root id={id} checked={checked} onCheckedChange={onChange} className="h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors duration-150 data-[state=checked]:bg-accent">
        <RSwitch.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out data-[state=checked]:translate-x-[22px]" />
      </RSwitch.Root>
    </div>
  );
}
export function Choice<T extends string | number>({ options, value, onChange, label, className }: { options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex gap-1 rounded-[10px] bg-raised p-1", className)}>
      {options.map((o) => <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)} className={cn("h-9 min-w-0 flex-1 whitespace-nowrap rounded-[7px] px-2 text-sm font-medium text-fg-2 transition-colors duration-150", o.value === value && "bg-card text-fg shadow-[0_1px_2px_rgb(0_0_0/0.08)]")}>{o.label}</button>)}
    </div>
  );
}
/** Schaal van 1 tot en met 5. */
export function Scale({ label, low, high, value, onChange }: { label: string; low: string; high: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={value === n} onClick={() => onChange(value === n ? null : n)} className={cn("figure h-11 rounded-[10px] border transition-colors duration-150", value === n ? "border-fg bg-fg text-bg" : "bg-card hover:bg-raised")}>{n}</button>)}</div>
      <div className="mt-1 flex justify-between text-2xs text-fg-3"><span>{low}</span><span>{high}</span></div>
    </fieldset>
  );
}

/** Knop die om bevestiging vraagt zonder browserdialoog. */
export function ConfirmButton({ children, title, text, confirm, onConfirm, ...p }: { title: string; text: string; confirm: string; onConfirm: () => void } & Omit<ComponentProps<typeof Button>, "onClick" | "title">) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen} title={title} description={text} trigger={<Button {...p}>{children}</Button>}>
      <div className="grid grid-cols-2 gap-2 pt-1"><Button onClick={() => setOpen(false)}>Annuleren</Button><Button variant="dark" onClick={() => { setOpen(false); onConfirm(); }}>{confirm}</Button></div>
    </Sheet>
  );
}

/** Tabbladen binnen een hoofdonderdeel. */
export function SectionTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname(), ref = useRef<HTMLElement>(null);
  useEffect(() => { const el = ref.current?.querySelector<HTMLElement>("[aria-current]"); if (el && ref.current) ref.current.scrollLeft = el.offsetLeft - 24; }, [path]);
  const active = tabs.filter((t) => path === t.href || path.startsWith(`${t.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav ref={ref} aria-label="Onderdelen" className="scrollbar-none -mx-4 mb-6 flex gap-5 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      {tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t === active ? "page" : undefined} className={cn("-mb-px flex h-11 shrink-0 items-center border-b-2 border-transparent font-medium text-fg-2 hover:text-fg", t === active && "border-accent text-fg")}>{t.label}</Link>)}
    </nav>
  );
}
