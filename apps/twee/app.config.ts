import type { AppConfig } from "../../src/app-config";

/** De app van de tweede persoon: gelijk aan Movara, zonder voeding en met eigen doelen. Alles wat deze app eigen maakt staat in deze map. */
export default {
  id: "twee", name: "Movara", short: "Movara", description: "Persoonlijk sport- en prestatieplatform", background: ["#f7f7f6", "#121213"],
  // Twee baanbochten die samen een stijgende M vormen.
  mark: "M5.25 28V18.5a5.25 5.25 0 0 1 10.5 0V28M15.75 18.5V9.75a5.5 5.5 0 0 1 11 0V28",
  nav: [{ href: "/", label: "Home", icon: "home" }, { href: "/activiteiten", label: "Activiteiten", icon: "activity" }, { href: "/analyse", label: "Analyse", icon: "chart" }],
  settings: [{ href: "/instellingen", label: "Profiel" }, { href: "/instellingen/doelen", label: "Doelen" }, { href: "/instellingen/integraties", label: "Koppelingen" }, { href: "/instellingen/gegevens", label: "Gegevens" }],
  food: false, weightAim: true, bodyTitle: "Op weg naar je summer body",
  start: { goal: "fat_loss", weekStrength: 2, weekCardio: 2, weekMinutes: 90, maxReps: 15, focus: [], race: { km: 10, pace: 400 } },
  demo: { slower: 100, part: 0.62, weight: [84, -4.5] },
} satisfies AppConfig as AppConfig;
