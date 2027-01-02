import type { Race } from "./lib/domain/aims";
import type { Goal, MuscleId } from "./lib/domain/types";

/**
 * Wat per app verschilt. Movara (`src/app`) en Twee (`apps/twee`) delen de gegevens, rekenregels en bouwstenen; schermen, uiterlijk,
 * doelen en naam zijn van de app zelf. In de code is `$app` de map van de app die gebouwd wordt. Zie docs/APPS.md.
 */
export type AppConfig = {
  /** Kleine letters en cijfers. Staat voor alles wat op het toestel bewaard wordt, dus wijzig hem niet als de app in gebruik is. */ id: string;
  /** Titel van de app. */ name: string; /** Kort, naast het beeldmerk. */ short: string; description: string;
  /** Lijnen van het beeldmerk in een vlak van 32 bij 32. */ mark: string;
  /** Achtergrond, licht en donker. Android kleurt er de randen mee. */ background: [string, string];
  nav: { href: string; label: string; icon: "home" | "activity" | "chart" }[];
  /** Tabjes bij Instellingen. */ settings: { href: string; label: string }[];
  /** Voeding bijhouden, met een eiwitdoel. */ food: boolean;
  /** Een gewicht als doel kunnen kiezen, naast spier en vet. */ weightAim: boolean;
  /** Boven de weg naar het doel voor je lichaam. */ bodyTitle: string;
  /** Waar een nieuw profiel mee begint. Daarna staat alles bij Instellingen, Doelen. */
  start: { goal: Goal; weekStrength: number; weekCardio: number; weekMinutes: number; maxReps: number; focus: MuscleId[] | null; race: Race | null };
  /** Verzonnen gegevens: seconden per kilometer langzamer, deel van de afstand, gewicht bij het begin en de verandering. */
  demo: { slower: number; part: number; weight: [number, number] };
};

/** Hoe een scherm in de balk onderaan heet, zodat een knop terug hetzelfde zegt. */
export const navLabel = (app: AppConfig, href: string) => app.nav.find((n) => n.href === href)?.label ?? "Terug";
