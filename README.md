# Movara

Persoonlijk sportplatform voor één gebruiker: krachttraining, cardio en sport, voeding en herstel, en een coach die daar verbanden tussen legt. Gemaakt voor de telefoon, werkt ook op de computer. Installeerbaar als app via "Zet op beginscherm".

## Op je telefoon zetten

Movara werkt zonder server: de app staat op GitHub Pages, je gegevens staan op je toestel en, als je dat koppelt, in een eigen privé-repo.

1. Zet bij Settings, Pages de bron (Source) op GitHub Actions. Elke push naar `main` publiceert daarna op <https://tomasr91.github.io/movara/>.
2. Open die link in Chrome op je telefoon en kies het menu, App installeren.
3. Maak een lege privé-repo `movara-data`, met daarin de bestanden uit [data-repo/](data-repo/).
4. Koppel die in Movara bij Instellingen, Gegevens. De uitleg voor de sleutel staat daar.

Deze repo is openbaar en bevat nooit persoonlijke gegevens of sleutels. De gegevens horen bij het webadres: verhuis je, maak dan eerst een back-up of koppel de repo opnieuw.

```bash
npm run dev:web      # ontwikkelen zonder server
npm run build:web    # naar dist/
npm run test:web     # e2e tegen dist/
```

De rest van dit bestand gaat over dezelfde app mét een eigen server en database.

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

## Zelf hosten met Docker

Nodig: een computer of server die altijd aanstaat, met Docker en Docker Compose. Reken op 2 GB geheugen voor het bouwen.

```bash
git clone https://github.com/tomasr91/movara.git && cd movara
sh docker/instellen.sh          # maakt .env en toont je wachtwoord
docker compose up -d --build
```

Movara draait nu op `http://localhost:3000`, alleen op die computer. De tabellen worden bij elke start bijgewerkt.

### Op je telefoon

Inloggen werkt alleen via https, dus `http://192.168.x.x:3000` is niet genoeg. Kies er een:

- **Tailscale**, zonder open poorten. Installeer het op de server en je telefoon en draai op de server `tailscale serve --bg 3000`. Je krijgt een https-adres dat alleen jouw apparaten kunnen openen.
- **Eigen domein.** Laat het domein naar je server wijzen, open poort 80 en 443, zet `DOMAIN=sport.voorbeeld.nl` in `.env` en start met `docker compose --profile domein up -d`. Caddy regelt het certificaat. Movara is dan vanaf het hele internet bereikbaar; kies een lang wachtwoord.

Open het adres in Chrome of Safari en kies "Zet op beginscherm".

### Back-up en bijwerken

Elke nacht om 04.30 uur komt er een back-up in `backups/`, met de laatste veertien bewaard. Daarna volgt de Garmin-synchronisatie. Kopieer die map ook naar een andere plek: gaat de schijf stuk, dan is de back-up op dezelfde schijf ook weg. Bewaar `.env` apart.

```bash
docker compose exec taken sh /taken.sh nu      # nu een back-up maken
git pull && docker compose up -d --build       # nieuwe versie
```

Terugzetten vervangt alles wat er nu in staat:

```bash
docker compose stop app taken
docker compose exec -T db pg_restore -U movara -d movara --clean --if-exists --single-transaction < backups/movara-JJJJ-MM-DD.dump
docker compose start app taken
```

`docker compose down` bewaart je gegevens. `docker compose down -v` wist ze.

## Of online zetten met Supabase en Vercel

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
