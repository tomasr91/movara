import type { AppConfig } from "../../src/app-config";

/** Tempo: resultaten en tips rond hardlopen en afvallen, zonder voeding. Alles wat deze app eigen maakt staat in deze map. */
export default {
  id: "tempo", name: "Movara Tempo", short: "Tempo", description: "Je resultaten en wat je er beter van maakt", background: ["#f3f6fa", "#0f1319"],
  // Drie lijnen die steeds verder naar voren komen.
  mark: "M4.5 24.5h11M8.5 16h13M12.5 7.5h15",
  nav: [{ href: "/", label: "Home", icon: "home" }, { href: "/analyse", label: "Resultaten", icon: "chart" }, { href: "/activiteiten", label: "Activiteiten", icon: "activity" }],
  settings: [{ href: "/instellingen", label: "Profiel" }, { href: "/instellingen/doelen", label: "Doelen" }, { href: "/instellingen/integraties", label: "Koppelingen" }, { href: "/instellingen/gegevens", label: "Gegevens" }],
  food: false, extras: false,
  start: { goal: "fat_loss", weekStrength: 2, weekCardio: 2, weekMinutes: 90, focus: [], race: { km: 10, pace: 400 } },
  demo: { slower: 100, part: 0.62, weight: [84, -4.5] },
} satisfies AppConfig as AppConfig;
