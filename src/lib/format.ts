import type { PaceUnit } from "./domain/types";

const nf = (d: number, min = 0) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: d, minimumFractionDigits: min });
export const int = (n: number) => nf(0).format(n);
export const dec = (n: number, d = 1) => nf(d).format(n);
export const kg = (n: number) => `${nf(2).format(n)} kg`;
export const km = (m: number) => `${nf(m >= 100_000 ? 0 : 1).format(m / 1000)} km`;
export const signed = (n: number, d = 1) => (Math.abs(n) < 0.5 / 10 ** d ? "0" : `${n > 0 ? "+" : "−"}${nf(d).format(Math.abs(n))}`);
export const pct = (n: number) => `${signed(n * 100, 0)}%`;

/** 1:05 u of 45 min */
export function duration(s: number) {
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} u`;
}
export function clock(s: number) {
  const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), r = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

export function paceText(value: number, unit: PaceUnit) {
  return unit === "km_h" ? `${dec(value)} km/u` : `${clock(value)} /${unit === "min_km" ? "km" : "100 m"}`;
}

const at = (d: string) => new Date(`${d}T12:00:00Z`);
const df = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("nl-NL", { timeZone: "UTC", ...o });
export const dateLong = (d: string) => df({ weekday: "long", day: "numeric", month: "long" }).format(at(d));
/** Dag van de week met een korte maand, voor waar weinig ruimte is. */
export const dateDay = (d: string) => df({ weekday: "long", day: "numeric", month: "short" }).format(at(d)).replace(".", "");
export const dateShort = (d: string) => df({ day: "numeric", month: "short" }).format(at(d));
export const monthShort = (d: string) => df({ month: "short" }).format(at(d));
/** Onder een grafiek: alleen bij de eerste dag van elke maand de naam, de rest blijft leeg. */
export const monthLabels = (days: string[]) => days.map((d, i) => (i && days[i - 1].slice(0, 7) === d.slice(0, 7) ? "" : monthShort(d)));
export const monthLong = (d: string) => df({ month: "long", year: "numeric" }).format(at(d));
export function dateRelative(d: string, today: string) {
  const n = Math.round((Date.parse(today) - Date.parse(d)) / 86_400_000);
  if (n === 0) return "Vandaag";
  if (n === 1) return "Gisteren";
  if (n > 1 && n < 7) return df({ weekday: "long" }).format(at(d)).replace(/^./, (c) => c.toUpperCase());
  return d.slice(0, 4) === today.slice(0, 4) ? dateShort(d) : df({ day: "numeric", month: "short", year: "numeric" }).format(at(d));
}

/** Leest zowel "62,5" als "62.5". Leeg of onzin wordt null. */
export function parseNum(v: string | null | undefined): number | null {
  const s = (v ?? "").trim().replace(",", ".");
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
/** Leest "45", "45:30" (min:sec) en "1:05:30". Resultaat in seconden. */
export function parseDuration(v: string): number | null {
  const p = v.trim().split(":");
  if (!p.length || p.length > 3 || p.some((x) => !/^\d+$/.test(x))) return null;
  const n = p.map(Number);
  if (p.length === 1) return n[0] * 60;
  if (n.slice(1).some((x) => x > 59)) return null;
  return p.length === 2 ? n[0] * 60 + n[1] : n[0] * 3600 + n[1] * 60 + n[2];
}
export const inputNum = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
