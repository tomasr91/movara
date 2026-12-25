/**
 * Samenvoegen van twee toestellen, per onderdeel (een activiteit met metingen, een training met sets, een meting).
 * `base` is de stand van de vorige keer. Zo is te zien aan welke kant iets veranderde of verdween.
 */
export type Doc = Record<string, unknown>;
export type Docs = Record<string, Doc>;

/** Tekst die niet afhangt van de volgorde van de velden. */
export function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canon(x)}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}
const time = (d: Doc) => { const t = Date.parse(String((d.row as Doc | undefined)?.updated_at ?? "")); return Number.isNaN(t) ? null : t; };

/**
 * Wat er lokaal moet veranderen om de andere kant over te nemen.
 * Aan twee kanten gewijzigd: de nieuwste wint, en zonder tijdstip dit toestel. Een wijziging wint van verwijderen.
 */
export function merge(base: Docs | null, local: Docs, remote: Docs): { put: Docs; del: string[] } {
  const put: Docs = {}, del: string[] = [];
  for (const k of new Set([...Object.keys(base ?? {}), ...Object.keys(local), ...Object.keys(remote)])) {
    const l = local[k], r = remote[k], b = base?.[k], L = l && canon(l), R = r && canon(r), B = b && canon(b);
    if (L === R) continue;
    if (!base) { if (r) put[k] = r; continue; }
    if (R === B) continue;
    if (L === B) { if (r) put[k] = r; else del.push(k); continue; }
    if (!r) continue;
    const tl = l && time(l), tr = time(r);
    if (!l || (tl != null && tr != null && tr > tl)) put[k] = r;
  }
  return { put, del };
}
