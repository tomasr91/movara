import { XMLParser } from "fast-xml-parser";

export type TrackPoint = { lat: number | null; lon: number | null; ele: number | null; time: number | null; hr: number | null; dist: number | null };
export type Track = {
  name: string | null; sport: string | null; startedAt: Date; durationS: number; distanceM: number; elevationM: number | null;
  avgHr: number | null; maxHr: number | null; calories: number | null; splits: { km: number; seconds: number; hr?: number }[]; route: [number, number][];
};
export class TrackError extends Error {}

const arr = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const num = (x: unknown) => { const n = Number(typeof x === "object" && x ? (x as { "#text"?: unknown })["#text"] : x); return x === undefined || x === "" || !Number.isFinite(n) ? null : n; };
const time = (x: unknown) => { const n = Date.parse(String(x ?? "")); return Number.isNaN(n) ? null : n; };
type Node = Record<string, unknown>;

export function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Zoekt een veld op naam in geneste extensies, bijv. hartslag. */
function deep(node: unknown, key: string): unknown {
  if (!node || typeof node !== "object") return undefined;
  const o = node as Node;
  if (key in o) return o[key];
  for (const v of Object.values(o)) { const f = deep(v, key); if (f !== undefined) return f; }
  return undefined;
}

/** Leest GPX (1.0/1.1) en TCX. */
export function parseTrackFile(xml: string): Track[] {
  let doc: Node;
  // Entiteiten staan uit: een activiteitenbestand heeft ze niet nodig.
  try { doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", removeNSPrefix: true, processEntities: false }).parse(xml, true); } catch { throw new TrackError("Dit bestand is geen geldige GPX of TCX."); }
  if (doc.gpx) {
    const tracks = arr((doc.gpx as Node).trk as Node | Node[]).map((t) => build(
      arr(t.trkseg as Node | Node[]).map((seg) => arr(seg.trkpt as Node | Node[]).map((p) => ({ lat: num(p["@lat"]), lon: num(p["@lon"]), ele: num(p.ele), time: time(p.time), hr: num(deep(p.extensions, "hr")), dist: null }))),
      { name: t.name ? String(t.name) : null, sport: t.type ? String(t.type) : null, calories: null }));
    if (!tracks.length) throw new TrackError("Er staat geen opgenomen activiteit in dit GPX-bestand.");
    return tracks;
  }
  if (doc.TrainingCenterDatabase) {
    const acts = arr(((doc.TrainingCenterDatabase as Node).Activities as Node | undefined)?.Activity as Node | Node[]);
    if (!acts.length) throw new TrackError("Er staat geen activiteit in dit TCX-bestand.");
    return acts.map((a) => {
      const laps = arr(a.Lap as Node | Node[]);
      const segs = laps.flatMap((l) => arr(l.Track as Node | Node[]).map((t) => arr(t.Trackpoint as Node | Node[]).map((p) => {
        const pos = p.Position as Node | undefined;
        return { lat: num(pos?.LatitudeDegrees), lon: num(pos?.LongitudeDegrees), ele: num(p.AltitudeMeters), time: time(p.Time), hr: num((p.HeartRateBpm as Node | undefined)?.Value), dist: num(p.DistanceMeters) };
      })));
      const sum = (k: string) => laps.reduce((n, l) => n + (num(l[k]) ?? 0), 0);
      const total = { seconds: sum("TotalTimeSeconds"), meters: sum("DistanceMeters") };
      return build(segs, { name: null, sport: a["@Sport"] ? String(a["@Sport"]) : null, calories: sum("Calories") || null }, total, time(a.Id) ?? time(laps[0]?.["@StartTime"]));
    });
  }
  throw new TrackError("Alleen GPX- en TCX-bestanden worden ondersteund.");
}

function build(segments: TrackPoint[][], meta: { name: string | null; sport: string | null; calories: number | null }, total?: { seconds: number; meters: number }, start?: number | null): Track {
  const pts = segments.flat(), timed = pts.filter((p) => p.time !== null);
  if (!timed.length && !(start && total?.seconds)) throw new TrackError("Dit bestand bevat geen tijden. Een geplande route kan niet als activiteit worden opgeslagen.");
  let dist = 0, up = 0, moving = 0, refEle: number | null = null;
  const cum: { d: number; t: number; hr: number | null }[] = [];
  for (const seg of segments) {
    let prev: TrackPoint | null = null;
    for (const p of seg) {
      if (prev) {
        const before = dist;
        if (p.dist !== null && prev.dist !== null) dist += Math.max(0, p.dist - prev.dist);
        else if (p.lat !== null && p.lon !== null && prev.lat !== null && prev.lon !== null) dist += haversine(prev as { lat: number; lon: number }, p as { lat: number; lon: number });
        if (p.time !== null && prev.time !== null) {
          const dt = (p.time - prev.time) / 1000;
          // Langer dan 30 s zonder verplaatsing is een pauze.
          if (dt > 0 && !(dt > 30 && dist - before < 5)) moving += dt;
        }
      }
      if (p.ele !== null) {
        // Drempel van 3 m filtert ruis van de hoogtemeter.
        if (refEle === null) refEle = p.ele;
        else if (p.ele - refEle >= 3) { up += p.ele - refEle; refEle = p.ele; }
        else if (refEle - p.ele >= 3) refEle = p.ele;
      }
      if (p.time !== null) cum.push({ d: dist, t: moving, hr: p.hr });
      prev = p;
    }
  }
  const hrs = pts.map((p) => p.hr).filter((h): h is number => h !== null && h > 25 && h < 250);
  const splits: Track["splits"] = [];
  let mark = 0, t0 = 0;
  const push = (km: number, from: number, to: number) => {
    const h = cum.filter((c) => c.t >= from && c.t <= to && c.hr).map((c) => c.hr!);
    splits.push({ km, seconds: Math.round(to - from), ...(h.length ? { hr: Math.round(h.reduce((a, b) => a + b, 0) / h.length) } : {}) });
  };
  for (let i = 1; i < cum.length; i++) {
    while (cum[i].d >= mark + 1000) {
      const a = cum[i - 1], b = cum[i], f = b.d === a.d ? 0 : (mark + 1000 - a.d) / (b.d - a.d), t = a.t + f * (b.t - a.t);
      push(1, t0, t); t0 = t; mark += 1000;
    }
  }
  if (cum.length && dist - mark > 100) push(Math.round((dist - mark) / 10) / 100, t0, cum.at(-1)!.t);
  const geo = pts.filter((p) => p.lat !== null && p.lon !== null), step = Math.max(1, Math.ceil(geo.length / 300));
  const durationS = Math.round(total?.seconds || moving || (timed.at(-1)!.time! - timed[0].time!) / 1000);
  if (durationS <= 0) throw new TrackError("Dit bestand bevat geen bruikbare duur.");
  return {
    ...meta, startedAt: new Date(start ?? timed[0].time!), durationS, distanceM: Math.round(total?.meters || dist), elevationM: refEle === null ? null : Math.round(up),
    avgHr: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null, maxHr: hrs.length ? Math.max(...hrs) : null,
    splits, route: geo.filter((_, i) => i % step === 0 || i === geo.length - 1).map((p) => [Math.round(p.lat! * 1e5) / 1e5, Math.round(p.lon! * 1e5) / 1e5]),
  };
}

/** Vertaalt sportnamen van bestanden en diensten naar onze standaardsporten. */
export function sportSlug(name: string | null | undefined, hint = ""): string {
  const s = `${name ?? ""} ${hint}`.toLowerCase().replace(/[_-]/g, " ");
  const map: [RegExp, string][] = [
    [/\be ?bike(?! mountain)|elektrisch\w* fiets|woon ?werk|commut/, "woon-werk-elektrisch"], [/trail ?run/, "trailrunning"], [/run|hardlo|jog|^ ?9 /, "hardlopen"], [/mountain ?bik|mtb/, "mountainbiken"], [/bik|cycl|ride|fiets/, "fietsen"], [/swim|zwem/, "zwemmen"],
    [/mountaineer|bergwandel/, "bergwandelen"], [/hik/, "hiken"], [/walk|wandel/, "wandelen"], [/strength|weight ?train|weight ?lift|kracht/, "krachttraining"], [/yoga|pilates/, "yoga"],
    [/padel/, "padel"], [/tennis/, "tennis"], [/basketball|basketbal/, "basketbal"], [/hockey/, "hockey"], [/soccer|football|voetbal/, "voetbal"], [/fitness equipment|gym|cardio|elliptical/, "fitness"],
  ];
  return map.find(([re]) => re.test(s))?.[1] ?? "overig";
}
