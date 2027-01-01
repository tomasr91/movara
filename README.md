# Movara

Persoonlijk sportplatform voor één gebruiker: krachttraining, cardio en sport, voeding en herstel, en een coach die daar verbanden tussen legt. Gemaakt voor de telefoon, werkt ook op de computer. Installeerbaar als app via "Zet op beginscherm".

## Op je telefoon zetten

Movara werkt zonder server: de app staat op GitHub Pages, je gegevens staan op je toestel en, als je dat koppelt, in een eigen privé-repo.

1. Zet bij Settings, Pages de bron (Source) op GitHub Actions. Elke push naar `main` publiceert daarna op <https://tomasr91.github.io/movara/>.
2. Open die link in Chrome op je telefoon en kies het menu, App installeren.
3. Maak een lege privé-repo `movara-data`, met daarin de bestanden uit [data-repo/](data-repo/).
4. Koppel die in Movara bij Instellingen, Gegevens. De uitleg voor de sleutel staat daar.

Deze repo is openbaar en bevat nooit persoonlijke gegevens of sleutels. De gegevens horen bij het webadres: verhuis je, maak dan eerst een back-up of koppel de repo opnieuw.

Nodig: Node 22 of nieuwer.

```bash
npm install
npm run dev          # ontwikkelen
npm run build        # naar dist/
npm test             # rekenregels en bestanden
npm run typecheck && npm run lint
npm run test:e2e     # de hele app in een browser, tegen dist/
```

De e2e-tests bootsen GitHub en Anthropic na; er gaat niets naar buiten. Geen Chromium van Playwright? Zet `CHROME_PATH` op je eigen Chrome.

De demo zit in een apart profiel en komt nooit in je eigen cijfers. Je zet hem aan en uit bij Instellingen, Gegevens.

Tot 1 januari 2027 bestond er ook een versie met een eigen server (Docker, of Supabase met Vercel). Die is nooit gebruikt en staat nog in commit 7269971.

## Meer lezen

- [Architectuur en keuzes](docs/ARCHITECTUUR.md)
- [Datamodel met ERD](docs/DATAMODEL.md)
- [Integraties en importformaat](docs/INTEGRATIES.md)
