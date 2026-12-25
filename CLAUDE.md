# Movara

Persoonlijke sportapp, één gebruiker, mobiel eerst. Interface en documentatie in het Nederlands. Zie README.md en docs/.

- Rekenregels horen in `src/lib/domain` (geen database, geen React) met een test in `tests/unit`. Schermen rekenen niet zelf.
- Elke query filtert op `profile_id` uit `getContext()`. De demo is een apart profiel (cookie `movara_mode`).
- Schrijven gaat via `action(schema, fn)` in `src/server/action.ts`. Raakt het trainingen of activiteiten, roep dan `rebuildRecords` aan.
- Datums zijn lokale dagen (`JJJJ-MM-DD`) in de tijdzone van de gebruiker, via `src/lib/domain/dates.ts`. Gebruik niet `new Date().toISOString().slice(0, 10)`.
- Schema wijzigen: `src/db/schema.ts`, dan `npm run db:generate` en `npm run db:migrate`. Elke tabel houdt RLS aan.
- Teksten: zinnen met een gewone hoofdletter, geen uitroeptekens, geen emoji. Verbanden heten "mogelijk".
- Grafieken komen uit `src/components/charts.tsx`: nooit twee y-assen, altijd een tabelweergave.
- Er zijn twee vormen uit dezelfde code: zonder server op GitHub Pages (`web/`, dit gebruikt de eigenaar) en met Next.js. Zie docs/ARCHITECTUUR.md voor de regels daarvan. Deze repo is openbaar: nooit persoonlijke gegevens of sleutels.
- Voor oplevering: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build && npm run test:e2e`. En `npm run build:web && npm run test:web`.
