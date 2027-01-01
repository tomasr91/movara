/** De korte blokken op de fiets, seconde voor seconde. De timer, het geluid en de video van het zwevende venster gebruiken allemaal dit schema. */
export type BlockKind = "warm" | "hard" | "easy" | "cool";
export type Segment = { kind: BlockKind; from: number; to: number; /** Het hoeveelste blok, vanaf 1. Null bij in- en uitfietsen. */ block: number | null };
export const BLOCK_COUNTS = [6, 8] as const;
export type BlockCount = (typeof BLOCK_COUNTS)[number];

export function blockPlan(count: number, warm = 5): Segment[] {
  const out: Segment[] = [], add = (kind: BlockKind, seconds: number, block: number | null) => { const from = out.at(-1)?.to ?? 0; out.push({ kind, from, to: from + seconds, block }); };
  add("warm", warm * 60, null);
  for (let i = 1; i <= count; i++) { add("hard", 60, i); add("easy", 120, i); }
  add("cool", 120, null);
  return out;
}
/** Eén rustig stuk, zonder wissels. */
export const steadyPlan = (minutes: number): Segment[] => [{ kind: "easy", from: 0, to: minutes * 60, block: null }];
/** Een kwartier om en om: één minuut hardlopen, één minuut wandelen. */
export const runWalk = (): Segment[] => Array.from({ length: 15 }, (_, i) => ({ kind: i % 2 ? "cool" : "easy", from: i * 60, to: (i + 1) * 60, block: null }));
export const planLength = (plan: Segment[]) => plan.at(-1)!.to;
/** Waar je bent na `t` seconden. Null als het klaar is. */
export function blockAt(plan: Segment[], t: number): { now: Segment; next: Segment | null; left: number } | null {
  const i = plan.findIndex((s) => t < s.to);
  return i < 0 ? null : { now: plan[i], next: plan[i + 1] ?? null, left: Math.ceil(plan[i].to - t) };
}
export type Cue = { at: number; sound: "tick" | "up" | "down" | "end" };
/** Drie tikken vóór elke wissel, dan een stijgend geluid voor zwaarder en een dalend geluid voor lichter. Van rustig naar uitfietsen verandert de stand niet, dus daar klinkt niets. */
export function blockCues(plan: Segment[]): Cue[] {
  return plan.flatMap((s, i): Cue[] => {
    const next = plan[i + 1], sound = !next ? "end" : next.kind === "hard" ? "up" : s.kind === "hard" ? "down" : null;
    return sound ? [...[3, 2, 1].map((n): Cue => ({ at: s.to - n, sound: "tick" })), { at: s.to, sound }] : [];
  });
}
export const BLOCK_TEXT: Record<BlockKind, { title: string; how: string }> = {
  warm: { title: "Infietsen", how: "Licht, rond 80 rpm" },
  hard: { title: "Zwaar", how: "2 tot 4 standen zwaarder, 80 tot 90 rpm" },
  easy: { title: "Licht", how: "Terug naar licht, rond 80 rpm" },
  cool: { title: "Uitfietsen", how: "Licht, steeds rustiger" },
};
/** Wat er straks komt, voor de laatste tien seconden. */
export const nextText = (now: Segment, next: Segment | null) => (!next ? "Bijna klaar" : next.kind === "hard" ? "Zo zwaarder" : now.kind === "hard" ? "Zo lichter" : null);
export const BLOCK_COLOR: Record<BlockKind, string> = { warm: "#52606b", hard: "#1b4a8c", easy: "#3a7fcb", cool: "#52606b" };
