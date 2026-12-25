# Movara

Persoonlijk sportplatform voor één gebruiker: krachttraining, cardio en sport, voeding en herstel, en een coach die daar verbanden tussen legt. Gemaakt voor de telefoon, werkt ook op de computer. Installeerbaar als app via "Zet op beginscherm".

## Lokaal starten

Nodig: Node 22 of nieuwer en PostgreSQL 15 of nieuwer.

```bash
npm install
cp .env.example .env      # pas DATABASE_URL aan
npm run setup             # tabellen, oefeningen, voeding en een los demoprofiel
npm run dev               # http://localhost:3000
```

Zonder `APP_PASSWORD` is de app tijdens ontwikkeling open. In productie blijft hij dicht tot het wachtwoord en de sessiesleutel zijn ingesteld.

De demo zit in een apart profiel en komt nooit in je eigen cijfers. Je zet hem aan en uit bij Instellingen, Gegevens.

## Online zetten (Supabase en Vercel)

1. Maak een Supabase-project in een Europese regio. Elke andere PostgreSQL-database werkt ook.
2. Importeer deze repository in Vercel en vul de variabelen in:

| Variabele | Verplicht | Waarde |
| --- | --- | --- |
| `DATABASE_URL` | ja | Supabase, Connect, Transaction pooler |
| `MIGRATION_DATABASE_URL` | ja, bij Supabase | Supabase, Connect, Session pooler |
| `APP_PASSWORD` | ja | je wachtwoord, minimaal 12 tekens |
| `SESSION_SECRET` | ja | `openssl rand -hex 32` |
| `CRON_SECRET` | aanbevolen | willekeurige tekst van minimaal 16 tekens, voor de nachtelijke synchronisatie |
| `ANTHROPIC_API_KEY` | nee | zet vrije vragen aan de coach en fotoherkenning aan |
| `GARMIN_PERSONAL_API_KEY` | nee | zie [Integraties](docs/INTEGRATIES.md) |
| `IMPORT_TOKEN` | nee | willekeurige tekst van minimaal 16 tekens, voor Apple Health en Health Connect |

3. Deploy. `vercel-build` werkt eerst de database bij en bouwt daarna de app. De regio in `vercel.json` is Frankfurt; houd die gelijk aan je database.

Zet geen productiewachtwoorden bij Preview-omgevingen die dezelfde database gebruiken: ook een preview draait de migraties.

## Controleren

```bash
npm test                  # rekenregels, bestanden, toegang
npm run typecheck && npm run lint
createdb movara_test      # eenmalig
npm run build && npm run test:e2e
```

De e2e-tests draaien tegen de productiebuild en een eigen database. Ze wissen die database bij elke start en weigeren een database zonder `test` in de naam. Anthropic en Garmin worden nagebootst; er gaat niets naar buiten. Geen Chromium van Playwright? Zet `CHROME_PATH` op je eigen Chrome.

## Meer lezen

- [Architectuur en keuzes](docs/ARCHITECTUUR.md)
- [Datamodel met ERD](docs/DATAMODEL.md)
- [Integraties en importformaat](docs/INTEGRATIES.md)
