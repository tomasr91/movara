# Integraties

Stand van december 2026. Bronnen staan onderaan.

| Bron | Route | Status in Movara |
| --- | --- | --- |
| Garmin | Personal API, alleen lezen | Werkt. Activiteiten nagekeken met een echt account op 28 december 2026 |
| COMMIT (EGYM) | eigen login, geen officiële koppeling | Werkt, met een echt account |
| GPX en TCX | bestand kiezen | Werkt |
| Weegschaal Robi S11 (Fitdays) | hulpapp op de telefoon, via Health Connect | Gebouwd. Zie hieronder |
| Strava | niet gebouwd | Garmin en bestanden dekken dit zonder een extra tussenpartij |

## Wanneer de privé-repo ophaalt

`data-repo/.github/workflows/ophalen.yml` haalt op in twee gevallen:

- De app vraagt erom. Bij het openen schrijft `web/sync.ts` `ophalen/verzoek.json`, hooguit één keer per half uur, en leest kort daarna het resultaat.
- Elke geslaagde beurt zet per bron het tijdstip in `inbox/laatst.json`, ook als er niets nieuws was. Home toont rechtsboven het oudste van die tijdstippen, met een groene stip als dat vandaag was en anders een rode.
- Het schema: overdag elk uur, ongeveer een halve minuut rekentijd per keer. GitHub start een schema soms uren te laat (op 27 december 2026 zeven uur), dus de app rekent er niet op.

Eén keer duurt ongeveer 20 seconden en telt als één minuut. Een privé-repo heeft er 2000 per maand gratis; dit zijn er hooguit ongeveer 550. Is er niets nieuws, dan verandert het bestand niet en leest de app het niet opnieuw in.

## COMMIT

COMMIT draait op het platform van EGYM (Netpulse). `data-repo/commit.mjs` logt een paar keer per dag in met de eigen gegevens van de gebruiker, haalt een jaar aan trainingen op en zet ze in `inbox/commit.json`. Movara leest dat bestand bij het openen.

- De adressen zijn niet officieel beschreven. Ze komen uit https://github.com/shadowempire123/ha-egym en https://github.com/togabrennan/egym-personal-viewer. EGYM kan ze veranderen of sluiten.
- `src/lib/domain/commit-parse.ts` vertaalt de antwoorden. Wat EGYM zelf uit Garmin of een andere app overnam valt af.
- De krachtmetingen (`strength`) komen met dezelfde sessie van `mobile-api.int.api.egym.com` en staan in `strength_tests`. Ze zijn de maat voor vooruitgang per apparaat (`src/lib/domain/strength-tests.ts`). De gewichten van de sets zijn dat niet: EGYM wisselt elke paar weken van methode, met andere herhalingen en een ander gewicht bij dezelfde kracht. Lukt het ophalen van de metingen niet, dan blijven de trainingen gewoon binnenkomen.
- EGYM geeft geen begintijd. De duur is daarom een schatting op basis van de tijden per apparaat en het aantal sets.
- Een onbekend apparaat wordt een eigen oefening zonder spiergroepen.
- Hield je dezelfde training zelf bij in Movara, dan telt die. Van een horloge neemt de training de hartslag over.

## Weegschaal met de app Fitdays

Fitdays zet gewicht, vetpercentage, vetvrije massa, botmassa, water en rustverbranding in Health Connect, de gezondheidsopslag van Android. Een webapp kan daar niet bij, dus een kleine hulpapp (`android/`) doet dat.

- De hulpapp kijkt ongeveer elk uur in Health Connect en schrijft nieuwe metingen naar `inbox/weegschaal.json` in de privé-repo. Alleen metingen van Fitdays, en alleen die zes. Naast het gewicht mag je elke soort weigeren. Verder gaat er niets naartoe. Movara leest het bestand bij het openen, zoals dat van Garmin.
- Koppelen gaat met een tik in Movara bij Koppelingen. Movara opent de hulpapp met de repo en de sleutel, en de hulpapp vraagt eerst om bevestiging. De sleutel blijft in de eigen opslag van de app, zonder reservekopie.
- Per dag telt één gewicht: de eerste meting met een vetpercentage (`scale-parse.ts`). Wat je eerder zelf invulde wint. Een gewicht dat je weghaalt komt niet terug. Spiermassa kent Health Connect niet: Movara rekent vetvrije massa min botmassa (`bodyRows` in `body.ts`), zoals weegschalen dat meestal doen. Visceraal vet, eiwit en lichaamsleeftijd geeft Fitdays niet door.
- Nodig: Android 14 of nieuwer. Lezen op de achtergrond kan vanaf Android 15, en op 14 alleen met een recente versie van Health Connect. Anders gaat een meting mee als je de hulpapp opent.
- Health Connect geeft hooguit dertig dagen van voor de toestemming.
- Bouwen: `android/build.sh`, zonder Gradle. Het resultaat is `web/public/weegschaal.apk`, dat met de app meegaat. De ondertekensleutel staat niet in deze repo. Verhoog bij een wijziging `versionCode`.
- Niet gekozen: inloggen bij de cloud van Fitdays (https://github.com/AboveColin/fitdays). Fitdays 2.0 staat één sessie per account toe, dus elke keer ophalen logt de app op de telefoon uit.

## Twee mensen in één privé-repo

- De eerste gebruiker houdt de hoofdmap. De tweede vult bij Gegevens `naam/movara-data/map` in, en dan staat alles van die persoon in `personen/map/`. Ook de hulpapp voor de weegschaal schrijft daarheen. Koppelen geeft de map mee.
- Delen ze ook de weegschaal, dan staat bij elk van beiden `inbox/weegschaal-delen.json`: `{ "me": 90, "others": [{ "folder": "anna", "kg": 80 }] }`, met ieders gewicht en een lege map voor de hoofdmap. Elke app leest dan de metingen van iedereen en houdt alleen die het dichtst bij het eigen laatste gewicht zitten (`shareWeights`). Het maakt dus niet uit aan wie de hulpapp gekoppeld is. Een meting die bijna even dicht bij beiden zit telt niet mee, en dat staat bij Koppelingen.
- Een sleutel van GitHub geldt voor de hele repo. Beiden kunnen dus elkaars gegevens lezen en wijzigen.
- De workflow haalt ook Garmin en COMMIT op voor de tweede persoon, met eigen geheimen: `GARMIN_PERSONAL_API_KEY_2`, `COMMIT_EMAIL_2` en `COMMIT_PASSWORD_2` (of `COMMIT_U_2` en `COMMIT_P_2`). Meldingen werken er ook. `tweede.mjs` zoekt de map; bij meer dan één map in `personen/` slaat de workflow ze over, want er is maar één paar geheimen.
- De tweede persoon heeft een eigen app, zie [Twee apps](APPS.md). Die weigert een repo zonder map, zodat de gegevens van de eerste gebruiker niet vermengd raken.
- Elke persoon gebruikt een eigen telefoon met een eigen Fitdays-account. Health Connect bewaart niet van wie een meting is.

## Bevindingen van de coach

De coach heeft twee schermen, die allebei Coach heten. Deze week (`/week`, een knop op Home) toont zeven dagen terug en een voorstel voor zeven dagen vooruit (`week-ahead.ts`, met dezelfde regels als Home, Gym en Hardlopen), met de punten die na elke training ververst worden. Lange termijn (`/coach`, bovenaan Analyse) heeft punten die maanden terug en vooruit kijken, en wordt elke week ververst.

De punten onder "Wat me opvalt" zijn geen rekenregels: Claude bekijkt de gegevens in de privé-repo en schrijft zijn bevindingen in `inbox/coach.json`. Er is geen vast aantal: alles wat interessant of opvallend is of helpt een doel te halen mag erbij, en is er weinig, dan blijft het kort. De app leest dat bestand bij het openen (`coach-notes.ts`, `saveNotes` in `web/sync.ts`), een nieuwe reeks vervangt de vorige, en na 10 dagen (deze week) of 35 dagen (lange termijn) verdwijnen ze van het scherm.

- Vorm: `{ "on": "JJJJ-MM-DD", "items": [{ "key", "tone": "attention|positive|neutral", "topic", "title", "measure", "bars": [{ "label", "n", "value" }], "observation", "step", "now" }] }`, de belangrijkste eerst. `now` is het advies in hooguit ongeveer 45 tekens en staat direct op Home (`nowNote`: eerst wat aandacht vraagt, elke dag een ander). Het hoort alleen bij `items` en minstens één punt heeft er een. `items` is voor deze week. De lange termijn staat onder `long`, in dezelfde vorm met een eigen `on`: `"long": { "on", "items" }`. Een sleutel staat nooit op beide plekken.
- Elk getal is nagerekend uit de bestanden in `inbox/` en `data/`. Een advies spreekt de regels achter Gym en Hardlopen niet tegen en volgt de doelen bij Instellingen.
- `next` bevat de tips op het scherm vóór je training: `{ "gym": { "after": "JJJJ-MM-DD", "tips": [{ "key", "title", "text" }] }, "run": { ... } }`, hooguit drie per training (`session-brief.ts`). `after` is de dag van de laatste training van die soort. Train je daarna, dan verdwijnen ze tot er nieuwe zijn. Een tip gaat over precies die training en voegt iets toe aan het advies dat er al staat. Zegt een tip of bevinding een ander gewicht, een sneller tempo of een langere loop dan het schema, dan laat de app hem weg (`contradicts` in `session-brief.ts`).
- `node coach.mjs` in de privé-repo zet het advies van de app op een rij en controleert `coach.json` daartegen (`coach-check.ts`): gewicht per apparaat voor vandaag en de vier dagen erna, tempo, duur, rustdagen en de dag in `after`. Een tekst die iets anders zegt wordt niet bewaard.
- `reports` bevat de punten bij "Wat me opvalt" in het verslag van een dag: `{ "JJJJ-MM-DD": [{ "key", "kind": "record|better|worse|notable", "title", "text" }] }`, hooguit drie per dag (`report-notes.ts`). Alleen wat het verslag zelf nog niet laat zien, met de vergelijking en wat die minder zeker maakt. Is er niets bijzonders, dan blijft de dag leeg. Oude dagen blijven staan.
- Het bestand bevat persoonlijke gegevens en hoort alleen in de privé-repo.

## Meldingen

Na een nieuwe training stuurt de privé-repo een kort verslag als pushmelding, ook als Movara dicht is.

- De app maakt op je telefoon een adres en een sleutelpaar (Web Push) en zet die in `meldingen/toestel.json` in de privé-repo. Er is één toestel tegelijk.
- `data-repo/melden.mjs` draait na elk ophalen. `data-repo/webpush.mjs` versleutelt de tekst voor het toestel (RFC 8291), dus de meldingsdienst van de browser kan hem niet lezen. In het bericht en de aanmelding staan geen naam, adres of repo.
- Het verslag komt uit dezelfde regels als in de app (`src/lib/domain/report.ts` en `inbox.ts`). Na een wijziging in `src/lib/domain`: `npm run build:verslag` en daarna `data-repo/` naar de privé-repo. Een test bewaakt dat het bestand klopt.
- `meldingen/stand.json` onthoudt per dag wat gemeld is. Een dag telt vanaf een training met sets of een kwartier cardio, en tot drie dagen terug. Alleen als je meldingen zelf aanzet, volgt er een bericht dat het werkt. Krijgt je telefoon vanzelf een nieuw adres, dan gaan de verslagen gewoon door en komt een gemist verslag alsnog.
- EGYM geeft een training al terug terwijl je nog bezig bent. De melding wacht daarom tot er 25 minuten niets bij kwam en haalt dan opnieuw op (`stillBusy`). Dat gebeurt in een eigen taak, zodat gewoon ophalen intussen doorgaat. Na zo'n training vraagt de app ook al na tien minuten opnieuw om gegevens in plaats van na twee uur.
- COMMIT noemt een training naar de laatste oefening. Ga je na het ophalen door, dan krijgt dezelfde training een nieuwe code. Movara herkent dat aan de codes van de oefeningen en vervangt de kortere versie, tenzij je die zelf aanpaste.
- Wanneer de melding komt, hangt af van het ophalen. Open je de app, dan duurt het een paar minuten. Anders wacht hij op het schema van GitHub, en dat kan uren schelen.

## Garmin

Sinds oktober 2026 kan iedereen een persoonlijke sleutel maken voor het eigen account.

1. Maak een sleutel op https://connect.garmin.com/app/settings/personalApiToken
2. Zet hem in de privé-repo als geheim `GARMIN_PERSONAL_API_KEY` (Settings, Secrets and variables, Actions). `data-repo/garmin.mjs` haalt daarna op, tegelijk met COMMIT.

De sleutel verloopt, uiterlijk na een jaar. Movara haalt activiteiten, rusthartslag en hartslagzones op, en van elke activiteit één keer het bestand van het horloge. Daaruit komt ook de tijd per hartslag (`beats`). Stelt de eigenaar bij Hardlopen een eigen grens voor rustig lopen in (`user_settings.easy_hr`), dan gaat die voor op de zones van Garmin en rekent `withEasy` elke loop precies na. De pushmelding leest dezelfde grens uit `data/movara.json`. De adressen volgen Garmins officiële Python-client. De veldnamen van activiteiten in `src/lib/domain/garmin-parse.ts` kloppen met echte antwoorden. `data-repo/garmin.mjs` haalt elke keer een heel jaar op, zodat er niets mist als de app een tijd dicht was.

- **VO2 max** staat als heel getal in de activiteitenlijst. Het bestand (`data-repo/fit.mjs`) geeft hem met een decimaal, maar herhaalt soms een oude waarde, zoals bij fietsen. Daarom telt hij alleen als de lijst er bij die activiteit ook een noemt.
- **Tempo per kilometer** komt uit hetzelfde bestand, alleen voor hardlopen. Pauzes tellen niet mee.
- **Zones** zijn de seconden per hartslagzone. De rustige grens is de bovenkant van zone 2 uit de instellingen van het account.
- **Rusthartslag** telt pas als er op minstens vijf van de zeven dagen een meting is. Wie het horloge alleen bij het sporten draagt, krijgt een te hoge waarde.

## Dubbelen en correcties

- Dezelfde `id` van dezelfde bron wordt bijgewerkt, niet opnieuw toegevoegd.
- Overlapt een import met een bestaande activiteit in dezelfde sport, dan telt er één. Bij Activiteiten kies je welke je houdt.
- Een activiteit die je zelf hebt aangepast of verwijderd, wordt door een volgende synchronisatie niet teruggezet.
- Gewicht komt alleen nog van de weegschaal of uit een import. Wat eerder zelf is ingevuld, gaat voor op dezelfde dag.

## Bronnen

- Garmin: https://developer.garmin.com/gc-developer-program/personal/personal-api, https://github.com/garmin/connect-personal-api-python, https://the5krunner.com/2026/10/22/garmin-personal-api/
- Health Connect: https://developer.android.com/health-and-fitness/health-connect/comparison-guide
- Google Health API: https://developers.google.com/health/about?hl=en
