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

**Voortgangsfoto's in PostgreSQL.** Ze worden op de telefoon verkleind en zijn alleen achter het wachtwoord te openen. Dat scheelt een aparte opslagdienst. Bij duizenden foto's is Supabase Storage de betere plek.

**Coach op rekenregels, AI erbovenop.** Stagnatie, eiwittekort, trainingsvolume en gewichtstrend zijn te berekenen, dus dat doet `src/lib/domain/insights.ts`. Dat is controleerbaar, gratis en werkt altijd. Alleen vrije vragen en fotoherkenning gebruiken een taalmodel, dat een berekende samenvatting krijgt in plaats van losse registraties.

## Hoe er gerekend wordt

- **1RM**: Epley, `gewicht × (1 + herhalingen / 30)`, tot en met 12 herhalingen. Daarboven is de schatting te onzeker. Oefeningen met lichaamsgewicht volgen herhalingen.
- **Volume**: gewicht × herhalingen van afgevinkte werksets, zonder warming-up. Bij spiergroepen telt een set volledig voor de hoofdspier en half voor de hulpspier.
- **Records** worden na elke wijziging helemaal opnieuw opgebouwd uit de trainingen. Een aangepaste of verwijderde training laat dus geen vals record achter. De eerste keer is een nulmeting.
- **Stagnatie**: minstens vier weken en drie trainingen zonder verbetering van meer dan 0,5%.
- **Vergelijkingen** met de vorige week, maand of het vorige jaar lopen tot dezelfde dag.
- **Eiwitdoel**: gewicht × factor bij het hoofddoel, of een eigen getal. Het doel wordt per dag bewaard, zodat een wijziging oude dagen niet verandert.
- **Korte wandelingen** worden bewaard als dagelijkse beweging en tellen niet als sportmoment. De grens is instelbaar.
- **Verbanden** in Herstel verschijnen pas bij genoeg meetdagen en heten altijd "mogelijk".

## AI

Standaardmodel is `claude-opus-5-6`, aan te passen met `COACH_MODEL`. Anthropic bewaart verzoeken bij dit model tot 30 dagen. Namen, notities, routes en voortgangsfoto's gaan niet mee; een maaltijdfoto alleen als je fotoherkenning gebruikt. AI is uit te zetten bij Instellingen.
