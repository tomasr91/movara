type InsightLike = { tone: string; priority: number; title: string; observation: string; nextStep: string };
export type TopTip = { tone: string; title: string; why: string; step: string; href: string };

/** De ene tip voor Home: het zwaarste aandachtspunt, anders wat goed gaat, anders de eerste stap die de coach nodig heeft. */
export function topTip(insights: InsightLike[], has: { plan: boolean; weight: boolean }): TopTip {
  const best = [...insights].sort((a, b) => Number(b.tone === "attention") - Number(a.tone === "attention") || b.priority - a.priority)[0];
  if (best) return { tone: best.tone, title: best.title, why: best.observation, step: best.nextStep, href: "/coach" };
  if (!has.weight) return { tone: "neutral", title: "Leg eerst je gewicht vast", why: "Je eiwitdoel is nu nog een schatting.", step: "Weeg je vandaag, dan rekent Movara je doel uit op je eigen gewicht.", href: "/analyse/lichaam" };
  if (!has.plan) return { tone: "neutral", title: "Zet je training op vaste dagen", why: "Met een schema ziet de coach of je vooruitgaat.", step: "Maak een schema met de oefeningen die je al doet.", href: "/training/schema/nieuw" };
  return { tone: "neutral", title: "Leg een paar weken je trainingen en voeding vast", why: "Er zijn nog te weinig gegevens voor een advies dat klopt.", step: "Begin vandaag met je eiwit. Dat kan met de snelknoppen.", href: "/voeding" };
}
