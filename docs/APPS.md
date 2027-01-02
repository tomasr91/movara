# Twee apps uit één repo

Deze repo bouwt twee apps. Ze delen de gegevens, de rekenregels en de bouwstenen, en beginnen met dezelfde schermen. De tweede app heeft geen voeding en eigen doelen, en is van daaruit per scherm aan te passen.

| App | Map | Adres | Voor |
| --- | --- | --- | --- |
| Movara | `src/app` | `/movara/` | de eerste gebruiker |
| Movara, tweede persoon | `apps/twee` | `/movara/twee/` | de tweede gebruiker |

`twee` is alleen de naam van de map en het adres. In de app staat Movara, en onder het icoon op de telefoon Movara 2. Hieronder heet de tweede app Twee.

## Wat hoort waar

| Wil je dit wijzigen | Dan hier |
| --- | --- |
| Naam, beeldmerk, tabjes, doelen waar de app mee begint, wel of geen voeding | `apps/twee/app.config.ts` |
| Kleuren | `apps/twee/theme.css` |
| Een scherm van Twee | `apps/twee/pages` |
| Icoon en snelkoppelingen op de telefoon | `apps/twee/public` (een bestand daar gaat boven dat in `web/public`) |
| Een rekenregel, een tip of een fout die beide apps raakt | `src/lib/domain` |
| Ophalen, bewaren, meldingen | `web` en `data-repo` |

- Een pagina in `apps/twee/pages` verwijst nu met één regel naar die van Movara (`export { default, metadata } from "@/app/..."`). Wil je een pagina voor Twee anders, vervang dan die ene regel door een eigen scherm. Movara merkt daar niets van.
- In gedeelde code is `$app` de map van de app die gebouwd wordt. Gebruik liever een veld in de configuratie (`AppConfig` in `src/app-config.ts`) dan een vergelijking met de naam van de app.
- Doelen staan per persoon in de database, bij Instellingen, Doelen. De configuratie bepaalt alleen waar een leeg profiel mee begint. Tips rekenen met de doelen.
- Beide apps op één telefoon: het adres van de tweede valt binnen dat van de eerste. Staat Movara er al op, dan opent Android die in plaats van de tweede te installeren. Verwijder Movara dan, installeer eerst `/movara/twee/` en daarna `/movara/` (bron: https://web.dev/articles/building-multiple-pwas-on-the-same-domain).
- De apps hebben op een toestel elk een eigen opslag (`id` in de configuratie). Wijzig die naam niet zodra de app in gebruik is.

## Het loopdoel

`race.ts` en `race-plan.ts` rekenen met een afstand in een tempo, zoals 10 km op 9 km/u.

- De tijd op de hele afstand is een schatting uit de snelste loop van minstens 3 km in zes weken, met de formule van Riegel: tijd × (afstand / gelopen)^1,06. Was die loop korter dan de helft, dan heet de schatting grof en telt hij niet mee in de tips.
- Het schema bouwt eerst de afstand op met rustige loops. Na vier loopdagen in vier weken en een loop van de halve afstand komen er kilometers in het doeltempo bij, hooguit één keer per week. Rust gaat altijd voor.
- Bovenaan Analyse staat hoe ver je bent (`RaceCard`): een blokje per kilometer met hoe ver je het doeltempo naar schatting volhoudt en je verste loop, en je verwachte snelheid op de hele afstand. Een tik opent het verloop over een jaar (`raceHistory`).
- Zonder loopdoel gelden de gewone regels. Movara heeft er geen, dus daar verandert niets.

## Het gewichtsdoel

In Twee is bij Doelen ook een gewicht te kiezen (`weightAim` in de configuratie), in Movara alleen spier en vet. De weg ernaartoe gaat in stappen van ongeveer 0,8 kg per maand (`bodySteps`) en telt op het gemiddelde van zeven dagen. Het staat ook op Home, boven het spierfiguur. Op Analyse staat de laatste weging met de geplande route (`weightPath`): de stippellijn schuift niet mee, zodat te zien is of je voor of achter ligt. De tips gaan ervan uit dat er vet af moet en dat spier blijft.

## Draaien

- `npm run dev:twee` opent Twee, `npm run dev` Movara.
- `npm run build` bouwt beide, Twee in `dist/twee`. De volgorde telt: Movara maakt `dist` eerst leeg.
- `npm run test:e2e` test beide. `tests/e2e/twee.spec.ts` is voor Twee.

De tweede persoon koppelt dezelfde privé-repo met een eigen map. Zie [Integraties](INTEGRATIES.md), "Twee mensen in één privé-repo".
