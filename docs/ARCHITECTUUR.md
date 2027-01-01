# Architectuur

TypeScript, React, Tailwind, Recharts en Vite. De database is PostgreSQL in WebAssembly (PGlite) via Drizzle, opgeslagen in de browser. Er is geen server. Componenten volgen de opzet van shadcn/ui: eigen code op Radix, in `src/components`.

```
src/app/(app)    schermen; de map is het adres
apps/tempo       tweede app met eigen schermen, zie APPS.md
src/components   interface
src/lib/domain   rekenregels, zonder database of React, met unittests
src/server       queries, acties en AI (de naam is van eerder, alles draait in de browser)
src/db           schema, referentiegegevens en het openen van de database
web              start, router, bewaren in de privé-repo en meldingen
data-repo        bestanden voor de privé-repo: ophalen en meldingen
android          hulpapp voor de weegschaal
```

In de code verwijst `@/` naar `src` `~/` naar `web` en `$app/` naar de map van de app die gebouwd wordt. Schermen zijn async functies die direct uit de database lezen. Wijzigingen lopen via acties, die invoer met zod controleren en het profiel uit `getContext` halen.

## Keuzes die afwijken van het voorstel

**Geen server.** Elke app heeft één gebruiker, en de gegevens horen op het eigen toestel en in een eigen privé-repo. Een versie met server is op 1 januari 2027 weggehaald omdat niemand hem gebruikte; hij staat nog in commit 7269971. Elke tabel heeft een `profile_id`, zodat de demo apart blijft.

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

## AI

Het model is `claude-opus-5-6` (`src/server/ai.ts`). Anthropic bewaart verzoeken bij dit model tot 30 dagen. Namen, notities en routes gaan niet mee. AI is uit te zetten bij Instellingen.

## In de browser

- Adressen staan achter `#` (`web/router.ts`), want GitHub Pages kent geen andere paden.
- Pagina's zijn async functies. `web/app.tsx` roept ze aan en toont het resultaat. Geef pagina's dus geen async deelcomponenten.
- Gebruik `db` niet op het hoogste niveau van een module: in de browser bestaat hij pas na het openen.
- Binnen `db.transaction` alleen `tx` gebruiken. PGlite heeft één verbinding, dus `db` wacht dan eeuwig.
- Eén venster tegelijk opent de database (Web Lock). Een nieuw venster neemt hem over.
- `web/store.ts` maakt één JSON van alle eigen gegevens en voert wijzigingen door. Een nieuwe tabel met `profile_id` moet in `ROOTS`.
- `web/sync.ts` bewaart in de privé-repo en voegt samen per onderdeel, met de vorige stand als vergelijking (`src/lib/domain/merge.ts`). Daarom hebben dagmetingen, bronnen en standaardbibliotheken een vaste id (`stableId`).
- Om de paar seconden na een wijziging gaat er ook een kopie naar een tweede IndexedDB. Is de database onleesbaar, dan komt die terug.
- `@electric-sql/pglite` staat vast op één versie: een nieuwe Postgres-hoofdversie kan de bestaande bestanden niet openen. De kopie vangt dat op, maar test het eerst.
