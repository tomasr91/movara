import type { AppConfig } from "../app-config";

/** Movara, met voeding. De schermen staan in (app). */
export default {
  id: "movara", name: "Movara", short: "Movara", description: "Persoonlijk sport- en prestatieplatform", background: ["#f7f7f6", "#121213"],
  // Twee baanbochten die samen een stijgende M vormen.
  mark: "M5.25 28V18.5a5.25 5.25 0 0 1 10.5 0V28M15.75 18.5V9.75a5.5 5.5 0 0 1 11 0V28",
  nav: [{ href: "/", label: "Home", icon: "home" }, { href: "/activiteiten", label: "Activiteiten", icon: "activity" }, { href: "/analyse", label: "Analyse", icon: "chart" }],
  settings: [{ href: "/instellingen", label: "Profiel" }, { href: "/instellingen/doelen", label: "Doelen" }, { href: "/instellingen/voeding", label: "Voeding" }, { href: "/instellingen/integraties", label: "Koppelingen" }, { href: "/instellingen/gegevens", label: "Gegevens" }],
  food: true, weightAim: false, bodyTitle: "Op weg naar je doel",
  start: { goal: "muscle", weekStrength: 2, weekCardio: 1, weekMinutes: 60, maxReps: 10, focus: null, race: null },
  demo: { slower: 0, part: 1, weight: [77.4, 3.6] },
} satisfies AppConfig as AppConfig;
