import type { Obj } from "./garmin-parse";

/**
 * Wat de coach opvalt. Dit komt niet uit een rekenregel: Claude bekijkt de gegevens in de privé-repo en schrijft zijn
 * bevindingen in inbox/coach.json. De app controleert alleen de vorm en laat ze zien.
 */
export type Bar = { label: string; /** Lengte van de balk. */ n: number; /** Wat er achter staat, met eenheid. */ value: string };
export type Note = { key: string; tone: "attention" | "positive" | "neutral"; topic: string; title: string; /** Wat de balken zijn: maat en periode. */ measure: string; bars: Bar[]; observation: string; step: string; /** Het advies in een paar woorden, voor Home. Leeg als het punt niets voor nu is. */ now: string };
export type Notes = { on: string; items: Note[] };
/** Twee coaches: `week` kijkt naar deze week en wordt na elke training ververst, `long` kijkt maanden terug en vooruit en wordt elke week ververst. */
export type CoachView = { week: Notes | null; long: Notes | null };
/** Na zo lang zegt een bevinding te weinig over nu. */
export const NOTES_DAYS = { week: 10, long: 35 };
const NOTES_MAX = 12;
/** Elke dag een ander punt als voorproefje op Analyse. */
export const noteOfDay = <T,>(items: T[], today: string): T | null => items[Math.round(Date.parse(today) / 86_400_000) % items.length] ?? null;
/** Wat je nu moet weten, direct op Home: eerst wat aandacht vraagt, elke dag een ander. */
export function nowNote(items: Note[], today: string): Note | null { const own = items.filter((x) => x.now), urgent = own.filter((x) => x.tone === "attention"); return noteOfDay(urgent.length ? urgent : own, today); }

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** Zoveel als er echt opvalt, de belangrijkste eerst. De grens is er alleen tegen een fout in het bestand. Een bevinding zonder tekst of advies valt weg. */
export function toNotes(raw: unknown): Notes | null {
  const d = raw as Obj | null, list = d && typeof d === "object" && Array.isArray(d.items) ? (d.items as Obj[]) : null, on = text(d?.on, 10);
  if (!list || !on || !/^\d{4}-\d\d-\d\d$/.test(on)) return null;
  const keys = new Set<string>();
  const items = list.flatMap((x): Note[] => {
    const key = text(x?.key, 40), title = text(x?.title, 80), observation = text(x?.observation, 400), step = text(x?.step, 240);
    if (!key || !title || !observation || !step || keys.has(key)) return [];
    keys.add(key);
    const bars = (Array.isArray(x.bars) ? (x.bars as Obj[]) : []).flatMap((b): Bar[] => { const label = text(b?.label, 30), value = text(b?.value, 16); return label && value && typeof b.n === "number" && b.n >= 0 ? [{ label, value, n: b.n }] : []; }).slice(0, 4);
    return [{ key, title, observation, step, now: text(x.now, 60) ?? "", topic: text(x.topic, 20) ?? "", measure: text(x.measure, 80) ?? "", bars, tone: x.tone === "attention" || x.tone === "positive" ? x.tone : "neutral" }];
  }).slice(0, NOTES_MAX);
  return { on, items };
}
/** De punten voor de lange termijn staan onder `long`, met een eigen datum. */
export const toLongNotes = (raw: unknown): Notes | null => toNotes((raw as Obj | null)?.long);
