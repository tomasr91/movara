type InsightLike = { key?: string; confidence?: string; tone: string; priority: number; title: string; observation: string; nextStep: string };
export type TopTip = { tone: string; title: string; why: string; step: string; href: string };

/**
 * Signalen waarbij extra trainen juist geen goed idee is: je belasting stijgt snel, of meerdere tekenen van matig herstel.
 * Die gaan voor de tip over spiergroepen. Eén los herstelsignaal, zoals kort slapen, is daar te zwak voor.
 */
const restFirst = (i: InsightLike) => i.key === "load_total" || (i.key === "recovery_low" && i.confidence !== "low");

/**
 * De ene tip voor de coachpagina. Eerst een signaal om rustig aan te doen, dan wat er de laatste week aan training ontbreekt (`week`),
 * dan het zwaarste andere aandachtspunt, dan wat goed gaat, en anders de eerste stap die de coach nodig heeft.
 */
export function topTip(insights: InsightLike[], has: { weight: boolean }, week: TopTip | null = null): TopTip {
  const sorted = [...insights].sort((a, b) => Number(b.tone === "attention") - Number(a.tone === "attention") || b.priority - a.priority), rest = sorted.find(restFirst), best = rest ?? sorted[0];
  if (week && !rest && (week.tone === "attention" || best?.tone !== "attention")) return week;
  if (best) return { tone: best.tone, title: best.title, why: best.observation, step: best.nextStep, href: "/coach" };
  if (!has.weight) return { tone: "neutral", title: "Leg eerst je gewicht vast", why: "Je eiwitdoel is nu nog een schatting.", step: "Weeg je vandaag, dan rekent Movara je doel uit op je eigen gewicht.", href: "/analyse/lichaam" };
  return { tone: "neutral", title: "Leg een paar weken je trainingen en voeding vast", why: "Er zijn nog te weinig gegevens voor een advies dat klopt.", step: "Begin vandaag met je eiwit. Dat kan met de knoppen op Home.", href: "/" };
}
