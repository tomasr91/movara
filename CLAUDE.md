# Movara

Persoonlijke sportapp, één gebruiker, mobiel eerst. Interface en documentatie in het Nederlands. Zie README.md en docs/.

- Er zijn twee apps: Movara (`src/app`) en Tempo voor een tweede persoon (`apps/tempo`), op een gedeelde basis. Wijzig je iets voor één van beide, laat de ander dan gelijk. Zie docs/APPS.md.
- Rekenregels horen in `src/lib/domain` (geen database, geen React) met een test in `tests/unit`. Schermen rekenen niet zelf.
- Elke query filtert op `profile_id` uit `getContext()`. De demo is een apart profiel (cookie `movara_mode`).
- Schrijven gaat via `action(schema, fn)` in `src/server/action.ts`. Raakt het trainingen of activiteiten, roep dan `rebuildRecords` aan.
- Datums zijn lokale dagen (`JJJJ-MM-DD`) in de tijdzone van de gebruiker, via `src/lib/domain/dates.ts`. Gebruik niet `new Date().toISOString().slice(0, 10)`.
- Schema wijzigen: `src/db/schema.ts`, dan `npm run db:generate`. De app werkt zijn eigen database bij het openen bij. Elke tabel houdt RLS aan.
- Teksten: zinnen met een gewone hoofdletter, geen uitroeptekens, geen emoji. Verbanden heten "mogelijk".
- Grafieken komen uit `src/components/charts.tsx`: nooit twee y-assen, altijd een tabelweergave.
- De app draait helemaal in de browser en staat op GitHub Pages; er is geen server. `web/` is de start, de opslag en het bewaren in de privé-repo. Zie docs/ARCHITECTUUR.md. Deze repo is openbaar: nooit persoonlijke gegevens of sleutels.
- Wijzig je iets in `src/lib/domain`, draai dan `npm run build:verslag` en zet `data-repo/` ook in de privé-repo. De pushmelding gebruikt dat bestand.
- Voor oplevering: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build && npm run test:e2e`.
