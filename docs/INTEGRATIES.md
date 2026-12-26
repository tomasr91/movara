# Integraties

Stand van december 2026. Bronnen staan onderaan.

| Bron | Route | Status in Movara |
| --- | --- | --- |
| Garmin | Personal API, alleen lezen | Gebouwd. Getest met een nagebootste server, nog niet met een echt account |
| COMMIT (EGYM) | eigen login, geen officiële koppeling | Alleen in de versie zonder server. Getest met nagebootste antwoorden, nog niet met een echt account |
| GPX en TCX | bestand kiezen | Werkt |
| Apple Health | app of Opdracht op de iPhone stuurt naar `/api/import` | Ontvangst werkt; de verzendende app stel je zelf in |
| Health Connect | app op Android stuurt naar `/api/import` | Zelfde |
| Strava | niet gebouwd | Garmin en bestanden dekken dit zonder een extra tussenpartij |

## COMMIT

COMMIT draait op het platform van EGYM (Netpulse). `data-repo/commit.mjs` logt elke nacht in met de eigen gegevens van de gebruiker, haalt een jaar aan trainingen op en zet ze in `inbox/commit.json`. Movara leest dat bestand bij het openen.

- De adressen zijn niet officieel beschreven. Ze komen uit https://github.com/shadowempire123/ha-egym en https://github.com/togabrennan/egym-personal-viewer. EGYM kan ze veranderen of sluiten.
- `src/lib/domain/commit-parse.ts` vertaalt de antwoorden. Wat EGYM zelf uit Garmin of een andere app overnam valt af.
- De krachtmetingen (`strength`) komen met dezelfde sessie van `mobile-api.int.api.egym.com` en staan in `strength_tests`. Ze zijn de maat voor vooruitgang per apparaat (`src/lib/domain/strength-tests.ts`). De gewichten van de sets zijn dat niet: EGYM wisselt elke paar weken van methode, met andere herhalingen en een ander gewicht bij dezelfde kracht. Lukt het ophalen van de metingen niet, dan blijven de trainingen gewoon binnenkomen.
- EGYM geeft geen begintijd. De duur is daarom een schatting op basis van de tijden per apparaat en het aantal sets.
- Een onbekend apparaat wordt een eigen oefening zonder spiergroepen.
- Hield je dezelfde training zelf bij in Movara, dan telt die. Van een horloge neemt de training de hartslag over.

## Garmin

Sinds oktober 2026 kan iedereen een persoonlijke sleutel maken voor het eigen account.

1. Maak een sleutel op https://connect.garmin.com/app/settings/personalApiToken
2. Zet hem in `GARMIN_PERSONAL_API_KEY`.
3. Kies Instellingen, Integraties, Synchroniseren. Daarna haalt `/api/cron` elke nacht de laatste week op.

De sleutel verloopt, uiterlijk na een jaar. Movara haalt activiteiten en slaap op. De adressen volgen Garmins officiële Python-client. Die beschrijft de veldnamen van de antwoorden niet, dus de vertaling in `src/lib/domain/garmin-parse.ts` is een onderbouwde aanname: ontbreekt een veld, dan blijft het leeg.

## Apple Health en Health Connect

HealthKit en Health Connect zijn alleen vanaf de telefoon te lezen; een website kan er niet bij. Een app die JSON kan versturen, of de app Opdrachten, kan dit adres gebruiken:

```http
POST /api/import
Authorization: Bearer <IMPORT_TOKEN>
Content-Type: application/json
```

```json
{
  "source": "apple_health",
  "activities": [
    { "id": "uniek-per-activiteit", "sport": "running", "start": "2026-12-20T09:00:00+01:00", "duration_s": 1800, "distance_m": 5000, "avg_hr": 148, "max_hr": 171, "calories": 390, "elevation_m": 20, "title": "Duurloop" }
  ],
  "weights": [{ "date": "2026-12-20", "kg": 80.4 }],
  "sleep": [{ "date": "2026-12-20", "minutes": 445 }],
  "steps": [{ "date": "2026-12-20", "steps": 8200 }]
}
```

`source` is `apple_health`, `health_connect` of `api`. Alle lijsten zijn optioneel. Bij een activiteit zijn `id`, `sport`, `start` en `duration_s` verplicht. Een app met een eigen vast formaat, zoals Health Auto Export, heeft een vertaalstap nodig.

## Dubbelen en correcties

- Dezelfde `id` van dezelfde bron wordt bijgewerkt, niet opnieuw toegevoegd.
- Overlapt een import met een bestaande activiteit in dezelfde sport, dan telt er één. Bij Activiteiten kies je welke je houdt.
- Een activiteit die je zelf hebt aangepast of verwijderd, wordt door een volgende synchronisatie niet teruggezet.
- Zelf ingevuld gewicht en slaap gaan voor op geïmporteerde waarden van dezelfde dag.

## Bronnen

- Garmin: https://developer.garmin.com/gc-developer-program/personal/personal-api, https://github.com/garmin/connect-personal-api-python, https://the5krunner.com/2026/10/22/garmin-personal-api/
- Apple: https://developer.apple.com/HealthKit/
- Health Connect: https://developer.android.com/health-and-fitness/health-connect/comparison-guide
- Google Health API: https://developers.google.com/health/about?hl=en
