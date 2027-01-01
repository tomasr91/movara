# Architectuur

Next.js (App Router), TypeScript, Tailwind, PostgreSQL via Drizzle, Recharts. Componenten volgen de opzet van shadcn/ui: eigen code op Radix, in `src/components`.

```
src/app          schermen en API-routes
src/components   interface
src/lib/domain   rekenregels, zonder database of React, met unittests
src/server       queries, serveracties, AI, Garmin
src/db           schema en referentiegegevens
```

Schermen zijn servercomponenten die direct uit de database lezen. Wijzigingen lopen via serveracties, die invoer met zod controleren en het profiel uit de sessie halen, nooit uit de aanvraag.

## Keuzes die afwijken van het voorstel

**Supabase alleen als database.** Movara heeft één gebruiker. Supabase Auth zou accounts, e-mail en regels per tabel toevoegen zonder dat het iets oplost. De toegang is één wachtwoord met een ondertekende cookie van 90 dagen. RLS staat aan zonder regels, zodat de publieke Supabase-API niets teruggeeft. De app werkt daardoor op elke PostgreSQL. Wie later meer gebruikers wil: elke tabel heeft al een `profile_id`.

**Geen foto's meer.** Voortgangsfoto's en het herkennen van eten op een foto zijn weg op verzoek van de eigenaar; de schermen staan in commit 8100138. De tabel `progress_photos` en het bewaren ervan (`web/store.ts`, `web/sync.ts`) blijven, zodat eerder gemaakte foto's niet verdwijnen.

**Coach op rekenregels, AI erbovenop.** Stagnatie, eiwittekort, trainingsvolume en gewichtstrend zijn te berekenen, dus dat doet `src/lib/domain/insights.ts`. Dat is controleerbaar, gratis en werkt altijd. Alleen vrije vragen gebruiken een taalmodel, dat een berekende samenvatting krijgt in plaats van losse registraties.

## Hoe er gerekend wordt

- **1RM**: Epley, `gewicht × (1 + herhalingen / 30)`, tot en met 12 herhalingen. Daarboven is de schatting te onzeker. Oefeningen met lichaamsgewicht volgen herhalingen.
- **Volume**: gewicht × herhalingen van afgevinkte werksets, zonder warming-up. Bij spiergroepen telt een set volledig voor de hoofdspier en half voor de hulpspier.
- **Records** worden na elke wijziging helemaal opnieuw opgebouwd uit de trainingen. Een aangepaste of verwijderde training laat dus geen vals record achter. De eerste keer is een nulmeting.
- **Stagnatie**: minstens vier weken en drie trainingen zonder verbetering van meer dan 0,5%.
- **Vergelijkingen** met de vorige week, maand of het vorige jaar lopen tot dezelfde dag.
- **Eiwitdoel**: gemiddeld gewicht van de laatste 7 dagen × factor bij het hoofddoel, of een eigen getal. Het doel wordt per dag bewaard, zodat een wijziging oude dagen niet verandert.
- **Korte wandelingen** worden bewaard als dagelijkse beweging en tellen niet als sportmoment. De grens is instelbaar.
- **Verbanden** in Herstel verschijnen pas bij genoeg meetdagen en heten altijd "mogelijk".

## AI

Standaardmodel is `claude-opus-5-6`, aan te passen met `COACH_MODEL`. Anthropic bewaart verzoeken bij dit model tot 30 dagen. Namen, notities en routes gaan niet mee. AI is uit te zetten bij Instellingen.

## De versie zonder server (`web/`)

Zelfde schermen, regels en query's als de serverversie. `vite.config.mts` vervangt alleen de naden:

| Serverbestand | In de browser |
|---|---|
| `src/db/index.ts` (Postgres) | `web/db.ts`: PGlite, Postgres in WebAssembly, opgeslagen in IndexedDB |
| `src/server/session.ts`, `keys.ts`, `integrations/garmin.ts`, `src/components/api.tsx` | `web/session.ts`, `keys.ts`, `garmin.ts`, `api.tsx` |
| `next/link`, `next/navigation`, `next/headers`, `next/cache` | `web/shims/` en `web/router.ts` (adressen achter `#`) |
| Pagina's Integraties en Gegevens | `web/pages/` |

- Pagina's zijn async functies. `web/app.tsx` roept ze aan en toont het resultaat. Geef serverpagina's dus geen async deelcomponenten.
- Gebruik `db` niet op het hoogste niveau van een module: in de browser bestaat hij pas na het openen.
- Binnen `db.transaction` alleen `tx` gebruiken. PGlite heeft één verbinding, dus `db` wacht dan eeuwig.
- Eén venster tegelijk opent de database (Web Lock). Een nieuw venster neemt hem over.
- `web/store.ts` maakt één JSON van alle eigen gegevens en voert wijzigingen door. Een nieuwe tabel met `profile_id` moet in `ROOTS`.
- `web/sync.ts` bewaart in de privé-repo en voegt samen per onderdeel, met de vorige stand als vergelijking (`src/lib/domain/merge.ts`). Daarom hebben dagmetingen, bronnen en standaardbibliotheken een vaste id (`stableId`).
- Om de paar seconden na een wijziging gaat er ook een kopie naar een tweede IndexedDB. Is de database onleesbaar, dan komt die terug.
- Een lopende training gaat pas mee als hij is afgerond.
- `@electric-sql/pglite` staat vast op één versie: een nieuwe Postgres-hoofdversie kan de bestaande bestanden niet openen. De kopie vangt dat op, maar test het eerst.

## Losse demo

`npm run build:demo` maakt in `dist-demo` een demo met alleen verzonnen gegevens, bijvoorbeeld om als artefact te delen. Hij bewaart niets, vraagt geen sleutels en maakt nergens verbinding mee. De afwijkende onderdelen staan in `web/demo`; `vite.config.mts` wisselt ze in als `VITE_DEMO=1`.
