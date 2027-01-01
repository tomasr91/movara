# Twee apps uit één repo

Deze repo bouwt twee apps. Ze delen de gegevens, de rekenregels en de bouwstenen, en beginnen met dezelfde schermen. De tweede app heeft geen voeding en eigen doelen, en is van daaruit per scherm aan te passen.

| App | Map | Adres | Voor |
| --- | --- | --- | --- |
| Movara | `src/app` | `/movara/` | de eerste gebruiker |
| Movara, tweede persoon | `apps/tempo` | `/movara/tempo/` | de tweede gebruiker |

`tempo` is alleen de naam van de map en het adres. Op het scherm heet de app Movara. Hieronder heet de tweede app Tempo.

## Wat hoort waar

| Wil je dit wijzigen | Dan hier |
| --- | --- |
| Naam, beeldmerk, tabjes, doelen waar de app mee begint, wel of geen voeding | `apps/tempo/app.config.ts` |
| Kleuren | `apps/tempo/theme.css` |
| Een scherm van Tempo | `apps/tempo/pages` |
| Icoon en snelkoppelingen op de telefoon | `apps/tempo/public` (een bestand daar gaat boven dat in `web/public`) |
| Een rekenregel, een tip of een fout die beide apps raakt | `src/lib/domain` |
| Ophalen, bewaren, meldingen | `web` en `data-repo` |

- Een pagina in `apps/tempo/pages` verwijst nu met één regel naar die van Movara (`export { default, metadata } from "@/app/..."`). Wil je een pagina voor Tempo anders, vervang dan die ene regel door een eigen scherm. Movara merkt daar niets van.
- In gedeelde code is `$app` de map van de app die gebouwd wordt. Gebruik liever een veld in de configuratie (`AppConfig` in `src/app-config.ts`) dan een vergelijking met de naam van de app.
- Doelen staan per persoon in de database, bij Instellingen, Doelen. De configuratie bepaalt alleen waar een leeg profiel mee begint. Tips rekenen met de doelen.
- De apps hebben op een toestel elk een eigen opslag (`id` in de configuratie). Wijzig die naam niet zodra de app in gebruik is.

## Het loopdoel

`race.ts` en `race-plan.ts` rekenen met een afstand in een tempo, zoals 10 km op 9 km/u.

- De tijd op de hele afstand is een schatting uit de snelste loop van minstens 3 km in zes weken, met de formule van Riegel: tijd × (afstand / gelopen)^1,06. Was die loop korter dan de helft, dan heet de schatting grof en telt hij niet mee in de tips.
- Het schema bouwt eerst de afstand op met rustige loops. Na vier loopdagen in vier weken en een loop van de halve afstand komen er kilometers in het doeltempo bij, hooguit één keer per week. Rust gaat altijd voor.
- Zonder loopdoel gelden de gewone regels. Movara heeft er geen, dus daar verandert niets.

## Draaien

- `npm run dev:tempo` opent Tempo, `npm run dev` Movara.
- `npm run build` bouwt beide, Tempo in `dist/tempo`. De volgorde telt: Movara maakt `dist` eerst leeg.
- `npm run test:e2e` test beide. `tests/e2e/tempo.spec.ts` is voor Tempo.

De tweede persoon koppelt dezelfde privé-repo met een eigen map. Zie [Integraties](INTEGRATIES.md), "Twee mensen in één privé-repo".
