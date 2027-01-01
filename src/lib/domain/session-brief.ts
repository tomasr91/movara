import type { Obj } from "./garmin-parse";
import type { MachineAdvice } from "./plan";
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

/** Het rondje zoals je het loopt: eerst alles, daarna per ronde alleen wat nog een keer moet. */
export function gymRounds(machines: MachineAdvice[]): { title: string; rounds: MachineAdvice[][] } {
  const rounds = [1, 2, 3].map((n) => machines.filter((m) => m.times >= n)).filter((r) => r.length), again = rounds[1]?.length ?? 0;
  return { rounds, title: !again ? "Alle apparaten 1 keer" : again === machines.length ? `Alle apparaten ${Math.min(...machines.map((m) => m.times))} keer` : `Alle apparaten 1 keer, daarna ${again} nog een keer` };
}
