import type { Obj } from "./garmin-parse";

/** Wat Claude opvalt aan één training, voor in het verslag van die dag: een record, iets dat beter of slechter ging, of iets bijzonders. */
export const NOTE_KINDS = ["record", "better", "worse", "notable"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export type ReportNote = { date: string; key: string; kind: NoteKind; title: string; text: string };

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** Leest `reports` uit inbox/coach.json: per dag hooguit drie punten, de belangrijkste eerst. Een punt dat niet klopt valt weg. */
export function toReportNotes(raw: unknown): ReportNote[] {
  const days = (raw as Obj | null)?.reports;
  if (!days || typeof days !== "object" || Array.isArray(days)) return [];
  return Object.entries(days as Obj).flatMap(([date, list]) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Array.isArray(list)) return [];
    const keys = new Set<string>();
    return (list as Obj[]).flatMap((x): ReportNote[] => {
      const key = text(x?.key, 40), title = text(x?.title, 80), body = text(x?.text, 300), kind = NOTE_KINDS.find((k) => k === x?.kind);
      if (!key || !title || !body || !kind || keys.has(key)) return [];
      keys.add(key);
      return [{ date, key, kind, title, text: body }];
    }).slice(0, 3);
  });
}
