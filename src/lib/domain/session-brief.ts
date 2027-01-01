import { dateLong } from "@/lib/format";
import type { Obj } from "./garmin-parse";
import type { MachineAdvice, RunPlan } from "./plan";
import type { ActivityRow } from "./types";

/** Wat je weet voordat je begint: de tips van Claude voor precies deze training, en een samenvatting van wat je gaat doen. */
export type Session = "gym" | "run";
/** `after` is de dag van de laatste training waar de tip op gebaseerd is. Train je daarna, dan is hij voorbij. */
export type SessionTip = { session: Session; after: string; key: string; title: string; text: string };

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** Leest `next` uit inbox/coach.json: per training hooguit drie tips. */
export function toSessionTips(raw: unknown): SessionTip[] {
  const next = (raw as Obj | null)?.next as Obj | undefined;
  if (!next || typeof next !== "object") return [];
  return (["gym", "run"] as const).flatMap((session) => {
    const x = next[session] as Obj | undefined, after = text(x?.after, 10), keys = new Set<string>();
    if (!after || !/^\d{4}-\d\d-\d\d$/.test(after) || !Array.isArray(x?.tips)) return [];
    return (x.tips as Obj[]).flatMap((t): SessionTip[] => {
      const key = text(t?.key, 40), title = text(t?.title, 70), body = text(t?.text, 200);
      if (!key || !title || !body || keys.has(key)) return [];
      keys.add(key);
      return [{ session, after, key, title, text: body }];
    }).slice(0, 3);
  });
}

/** De dag van je laatste training van deze soort. Losse sets zijn geen training. */
export const lastSession = (acts: ActivityRow[], s: Session, today: string) => acts.filter((a) => a.date <= today && !a.loose && a.category === (s === "gym" ? "strength" : "run")).map((a) => a.date).sort().at(-1) ?? null;
/** Alleen tips die over je eerstvolgende training gaan. */
export const tipsForNext = (tips: SessionTip[], s: Session, acts: ActivityRow[], today: string) => tips.filter((t) => t.session === s && t.after === lastSession(acts, s, today));

const kilos = (t: string) => [...t.matchAll(/(\d+(?:,\d+)?) kg/g)].map((m) => Number(m[1].replace(",", ".")));
/** Rust gaat voor: vaker lopen is nooit een advies, en rustdagen zijn precies die van `runRest`, met de dag erbij. */
function againstRest(ask: string, from: string | null): boolean {
  if (!/\b(?:hard)?lo(?:op|pen|ops|opje|opjes)\b/i.test(ask)) return false;
  if (/\bvaker\b|\bextra (?:loop|hardlo)/i.test(ask) && !/\b(?:niet|geen)\b/i.test(ask)) return true;
  const day = /\bvanaf (?:[a-z]+dag )?(\d{1,2} [a-z]+)/i.exec(ask)?.[1], says = !!day || /\b(?:dag|dagen|week|weken) rust\b/i.test(ask);
  return says && (!from || !day || !dateLong(from).endsWith(` ${day.toLowerCase()}`));
}
/**
 * Spreekt een tekst van Claude het advies van de app tegen? Dan laat het scherm hem weg: er is één advies per onderwerp, en dat komt uit
 * het plan. `ask` is wat je moet doen, daar telt elk gewicht. In `text` staan ook gewichten van eerder, dus daar telt alleen "naar 49 kg".
 */
export function contradicts(ask: string, text: string, { machines, run }: { machines: MachineAdvice[]; run: RunPlan }): boolean {
  if (againstRest(ask, run.from)) return true;
  const named = (t: string) => machines.filter((m) => t.toLowerCase().includes(m.name.toLowerCase())), main = named(`${ask} ${text}`);
  const off = (part: string, said: number[]) => { const about = named(part).length ? named(part) : named(ask).length ? named(ask) : main; return about.length > 0 && said.some((n) => !about.some((m) => kilos(m.set).includes(n))); };
  if (off(ask, kilos(ask)) || text.split(/[.,;] /).some((x) => off(x, kilos((x.match(/naar \d+(?:,\d+)? kg/g) ?? []).join(" "))))) return true;
  const pace = [...ask.matchAll(/\b(\d{1,2}):(\d\d)\b/g)].map((m) => Number(m[1]) * 60 + Number(m[2])), planned = Number(/^(\d+) min$/.exec(run.length)?.[1]), long = [...ask.matchAll(/(\d+) minuten/g)].map((m) => Number(m[1]));
  return /\blo(?:op|pen)\b/i.test(ask) && ((run.pace !== null && pace.some((p) => p < run.pace! - 5)) || (planned > 0 && long.some((n) => n > planned)));
}

/** Het rondje zoals je het loopt: eerst alles, daarna per ronde alleen wat nog een keer moet. Gelijke rondes staan samen, en is alles gelijk, dan is er geen kopje nodig. */
export function gymRounds(machines: MachineAdvice[]): { title: string; rounds: { label: string | null; machines: MachineAdvice[] }[] } {
  const rounds = [1, 2, 3].map((n) => machines.filter((m) => m.times >= n)).filter((r) => r.length), same: { at: number[]; machines: MachineAdvice[] }[] = [], again = rounds[1]?.length ?? 0;
  for (const [i, r] of rounds.entries()) { const last = same.at(-1); if (last?.machines.length === r.length) last.at.push(i + 1); else same.push({ at: [i + 1], machines: r }); }
  return { rounds: same.map((g) => ({ label: same.length > 1 ? `Ronde ${g.at.join(" en ")}` : null, machines: g.machines })), title: !again ? "Alle apparaten 1 keer" : again === machines.length ? `Alle apparaten ${Math.min(...machines.map((m) => m.times))} keer` : `Alle apparaten 1 keer, daarna ${again} nog een keer` };
}
