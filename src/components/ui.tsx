import { cva } from "./variants";
import { ChevronRight } from "lucide-react";
import Link from "~/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const button = cva(
  "inline-flex select-none items-center whitespace-nowrap justify-center gap-2 rounded-[10px] font-medium transition-[background-color,border-color,opacity,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variant: {
      primary: "bg-accent text-accent-fg hover:opacity-90", secondary: "border bg-card text-fg hover:bg-raised", ghost: "text-fg-2 hover:bg-raised hover:text-fg",
      danger: "border bg-card text-bad hover:bg-raised", dark: "bg-fg text-bg hover:opacity-90",
    },
    size: { sm: "h-9 px-3 text-sm", md: "h-11 px-4", lg: "h-12 px-5 text-base", icon: "size-11", "icon-sm": "size-9" },
  },
  { variant: "secondary", size: "md" },
);
type V = { variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; size?: "sm" | "md" | "lg" | "icon" | "icon-sm" };
export const Button = ({ variant, size, className, ...p }: ComponentProps<"button"> & V) => <button type="button" className={cn(button({ variant, size }), className)} {...p} />;
export const LinkButton = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & V) => <Link className={cn(button({ variant, size }), className)} {...p} />;

export const Card = ({ className, ...p }: ComponentProps<"section">) => <section className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)} {...p} />;

export function PageHeader({ title, sub, actions, back }: { title: string; sub?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        {back && <Link href={back.href} className="-ml-1 mb-1 inline-flex h-8 items-center gap-1 rounded-md px-1 text-sm text-fg-2 hover:text-fg"><ChevronRight className="size-4 rotate-180" />{back.label}</Link>}
        <h1 className="display text-[1.75rem] leading-tight">{title}</h1>
        {sub && <p className="mt-1 text-fg-2">{sub}</p>}
      </div>
      {/* Knoppen zijn hoger dan de titel. Zonder de negatieve marge staat de titel op dit scherm lager dan op andere. */}
      {actions && <div className="-my-1.5 flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}
export function Section({ title, sub, action, children, className }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mt-8 first:mt-0", className)}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div><h2 className="text-lg leading-snug">{title}</h2>{sub && <p className="text-sm text-fg-2">{sub}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}
/** Wat je zelden nodig hebt, dicht tot je erop tikt. Eén keer per pagina, onderaan. */
export const Advanced = ({ children }: { children: ReactNode }) => (
  <details data-testid="geavanceerd" className="group mt-8">
    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between rounded-2xl border bg-card px-4 font-semibold hover:bg-raised [&::-webkit-details-marker]:hidden">Geavanceerd<ChevronRight aria-hidden className="size-5 text-fg-3 transition-transform duration-150 group-open:rotate-90" strokeWidth={1.75} /></summary>
    <div className="mt-6">{children}</div>
  </details>
);
export const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="-my-2 inline-flex min-h-10 shrink-0 items-center gap-0.5 text-sm font-medium text-fg-2 hover:text-fg">{children}<ChevronRight className="size-4" /></Link>
);

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong px-5 py-10 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-fg-2">{text}</p>
      {action && <div className="mt-4 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Kerncijfer: label, waarde en waarmee het vergeleken wordt. */
export function Stat({ label, value, unit, note, className }: { label: string; value: ReactNode; unit?: string; note?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-sm text-fg-2">{label}</dt>
      <dd className="figure mt-0.5 text-[1.625rem] leading-tight">{value}{unit && <span className="ml-1 text-base font-normal text-fg-2">{unit}</span>}</dd>
      {note && <dd className="text-2xs text-fg-3">{note}</dd>}
    </div>
  );
}
/** Cijfers naast elkaar in één vlak, gescheiden door haarlijnen. */
export const Stats = ({ children, className }: { children: ReactNode; className?: string }) => (
  <dl className={cn("flex flex-wrap gap-px overflow-hidden rounded-2xl border bg-line [&>*]:grow [&>*]:basis-[40%] [&>*]:bg-card [&>*]:p-4 sm:[&>*]:basis-[20%]", className)}>{children}</dl>
);

/** Kenmerk van Movara: een baan met een finishlijn op het doel. */
export function Lane({ value, target, color = "var(--accent)", label, className }: { value: number; target: number; color?: string; label: string; className?: string }) {
  const scale = Math.max(target, value) || 1, done = value >= target;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(target)} aria-valuenow={Math.round(value)} className={cn("relative h-3", className)}>
      <div className="absolute inset-0 overflow-hidden rounded-[4px] bg-track"><div className="h-full rounded-r-[4px]" style={{ width: `${Math.max(0, Math.min(100, (value / scale) * 100))}%`, background: color }} /></div>
      <div aria-hidden className={cn("absolute -inset-y-1 w-[3px] rounded-full", done ? "bg-fg" : "bg-fg-3")} style={{ left: `calc(${(target / scale) * 100}% - 3px)` }} />
    </div>
  );
}

export const Badge = ({ children, className }: { children: ReactNode; className?: string }) => <span className={cn("inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md bg-raised px-2 text-2xs font-medium text-fg-2", className)}>{children}</span>;
export const Rows = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("divide-y overflow-hidden rounded-2xl border bg-card", className)}>{children}</div>;
export function KeyValues({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return <dl className="divide-y">{rows.map((r) => <div key={r.label} className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0"><dt className="text-fg-2">{r.label}</dt><dd className="figure text-right">{r.value}</dd></div>)}</dl>;
}
