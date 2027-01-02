# Datamodel

PostgreSQL. De definitie staat in [`src/db/schema.ts`](../src/db/schema.ts), de SQL in [`drizzle/`](../drizzle).

## ERD

```mermaid
erDiagram
  user_profiles ||--|| user_settings : heeft
  user_profiles ||--o{ user_goals : "uitkomstdoelen"
  user_profiles ||--o{ activity_goals : "terugkerende doelen"
  user_profiles ||--o{ activities : doet
  activity_types ||--o{ activities : typeert
  activity_sources ||--o{ activities : levert
  activities ||--o| activity_metrics : "gemeten waarden"
  activities ||--o| workouts : "detail bij kracht"
  user_profiles ||--o{ daily_movement : stappen

  workout_plans ||--o{ workout_plan_exercises : bevat
  exercises ||--o{ workout_plan_exercises : ""
  workout_plans |o--o{ workouts : "bron (kopie)"
  workouts ||--o{ workout_exercises : bevat
  exercises ||--o{ workout_exercises : ""
  workout_exercises ||--o{ workout_sets : bevat
  exercises ||--o{ exercise_muscle_groups : traint
  muscle_groups ||--o{ exercise_muscle_groups : ""
  activities ||--o{ personal_records : "behaald in"
  exercises |o--o{ personal_records : ""

  foods ||--o{ meal_items : ""
  meals ||--o{ meal_items : bevat
  foods |o--o{ meal_entries : "bron (kopie)"
  user_profiles ||--o{ meal_entries : eet
  user_profiles ||--o{ daily_nutrition : "doel per dag"
  user_profiles ||--o{ food_favorites : ""

  user_profiles ||--o{ body_weights : ""
  user_profiles ||--o{ body_measurements : ""
  user_profiles ||--o{ progress_photos : ""
  user_profiles ||--o{ recovery_logs : ""
  user_profiles ||--o{ sleep_records : ""
  user_profiles ||--o{ strength_tests : ""
  exercises ||--o{ strength_tests : "krachtmeting"

  coach_insights |o--o{ coach_recommendations : "leidt tot"
  coach_recommendations ||--o{ coach_evaluations : "wordt beoordeeld"
  user_profiles ||--o{ coach_messages : ""
```

## Afwegingen

| Eis | Oplossing |
|---|---|
| Kracht is activiteit én training | Een afgeronde `workout` heeft altijd precies één `activity`. Alle sportstatistieken lezen `activities`, setdetails komen uit `workouts`. |
| Schemawijziging raakt geschiedenis niet | Bij het starten worden naam, doelen en oefeningen gekopieerd naar `workouts` en `workout_exercises`. |
| Productwijziging raakt geschiedenis niet | `meal_entries` bewaart de berekende voedingswaarden op het moment van invoer. |
| Doelwijziging raakt geschiedenis niet | `daily_nutrition` legt vast welk doel op die dag gold. |
| Geen dubbele registraties | Uniek op (`source_id`, `external_id`). Overlap tussen bronnen krijgt `duplicate_of` en telt niet mee tot je kiest. |
| Verwijderen zonder verlies | `activities.deleted_at`. Een verwijderde import komt bij een volgende sync niet terug. |
| Ruw en berekend gescheiden | Bronwaarden in `activity_metrics.raw`. Tempo, volume, 1RM en gemiddelden worden berekend in `src/lib/domain`. Alleen `personal_records` is een afgeleide tabel, en die wordt volledig herbouwd uit de ruwe data. |
| Tijdzones | `started_at` is `timestamptz`; `local_date` is de kalenderdag op de plek van de activiteit. |
| Stappen tellen niet dubbel | Stappen staan in `daily_movement`, los van `activities`. |
| Demo-data gescheiden | Eigen profiel met `is_demo = true`. Elke query filtert op profiel. |

## Beveiliging

Alle gegevens staan in de browser van de gebruiker en in diens privé-repo. Alle tabellen houden row level security aan, zonder policies, voor het geval iemand het schema ooit op een server zet.

`user_settings.quick_foods` bewaart de snelknoppen op Home als lijst van product, naam en gram. Aanpassen kan bij Instellingen, Voeding, op verzoek van de eigenaar niet op Home. Op Home staan alleen knoppen voor wat hij echt eet, met Maaltijd en Gram eiwit voor de rest. Leeg betekent de beginstand uit `src/lib/domain/quick-foods.ts`.

Trainingsschema's zijn sinds 26 december 2026 uit de app gehaald, misschien voor later. De tabellen `workout_plans` en `workout_plan_exercises` en de gegevens erin blijven staan. De schermen en acties staan nog in commit 3c2c630.

Een training starten kan sinds dezelfde dag ook niet meer in de app; sets komen uit COMMIT. Het sessiescherm is er alleen om sets van een gedane training aan te passen. De timer, het pauzeren en het afronden staan nog in commit 7269971.

Sinds 27 december 2026 beantwoordt elk scherm één vraag, met drie tabjes. De coach voor deze week (`/week`) zit achter het advies dat op Home naast Gym en Hardlopen staat, die voor de lange termijn (`/coach`) bovenaan Analyse, en `/lichaam` stuurt door naar Analyse, Gewicht.

- **Home, wat doe ik vandaag?** Bovenaan Gym en Hardlopen, dan eiwit met daaronder een vaste regel Gegeten die openklapt, de stand van het weekdoel en het spierfiguur over de laatste 7 dagen. Zijn alle spieren groen (`allGreen`), dan is het figuur ingeklapt. De stand van het weekdoel blijft altijd staan. Op Gym of Hardlopen staat "Volgende" (`next-up.ts`), alleen als die training vandaag handig is (`holdOff`): wat er in de laatste 7 dagen nog ontbreekt van het aantal keer kracht en één loop, en anders wat het langst geleden is. Direct na een gymdag is dat altijd hardlopen. Bovenaan de pagina erachter staat waarom, en bij welk doel het helpt (`helps`). Kun je beter wachten, dan staat daar waarom en tot wanneer (`holdOff`): dezelfde training vandaag of gisteren, moeie benen, vier dagen sport achter elkaar of een snel stijgende belasting. Een tip staat er sinds 28 december 2026 niet meer, op verzoek van de eigenaar. Sporttips staan achter Gym en Hardlopen en in het verslag. Een sporttip gaat over hoe je traint: zwaarder, lichter, een set erbij, langer, harder, rustiger of iets anders. Hij gaat nooit over het weekdoel, voeding of gewicht. Raadt de coach rust aan, sliep je vannacht minder dan zes uur of liep je ineens veel meer, dan gaat dat voor. Vetpercentage (`body_weights.fat_pct`) is een schatting: tips vergelijken daarom twee weken nu met twee weken van een maand eerder, met minstens vier metingen in elk.
- **Activiteiten, ben ik regelmatig bezig?** De heatmap, de gekozen dag en één grafiek per week. Een gymbezoek is één regel (`dayItems`), met de losse sets en het fietsen erin, en opent het verslag van die dag. Onderaan het verslag staan bij "Details en aanpassen" de activiteiten zelf, om sets te verbeteren of iets te verwijderen.
- **Coach** is sinds 2 januari 2027 twee schermen: Deze week (`/week`, vanaf Home: zeven dagen terug, een voorstel voor zeven dagen vooruit) en Lange termijn (`/coach`, vanaf Analyse). Op beide staat wat Claude opvalt in de gegevens (zie INTEGRATIES.md, Bevindingen van de coach). De vaste vragen eronder zijn op 2 januari 2027 op verzoek van de eigenaar weggehaald. Een vrije vraag aan AI (`/coach/chat`) staat er alleen met een sleutel; de signalen van `analyse` voeden de tips en de AI. Eén ding kiezen voor drie weken is op 1 januari 2027 op verzoek van de eigenaar weggehaald; de tabel `coach_recommendations` staat er nog.
- **Instellingen** tonen eerst wat je echt gebruikt. De rest staat per pagina onder één kopje Geavanceerd (`Advanced`).
- **Vóór je training** (`/sportschool` en `/hardlopen`, de knoppen bovenaan Home): eerst de tips van Claude voor deze keer, dan de hele training in volgorde (`gymRounds`; gelijke rondes staan er één keer), dan Start training. Kort na Start training, of als je vandaag al kracht deed, brengt de knop op Home je meteen naar het scherm erachter (`web/started.ts`, alleen op dit toestel).
- **Gym** (`/sportschool/training`) en **Hardlopen** (`/hardlopen/training`) zijn om op te kijken; er wordt niets bijgehouden. `plan.ts` geeft elk apparaat van de laatste vier weken één advies (lichter, zwaarder, extra set of zo laten) uit dezelfde beoordeling als de sporttip (`judge` in `sport-tip.ts`), zodat ze elkaar niet tegenspreken. Een extra set gaat voor zolang je er maar één doet. Staat je kracht dan nog stil, dan wordt het ongeveer 5% zwaarder met 6 tot 8 herhalingen; je onderrug gaat eerst 10% lichter en daarna in kleine stappen omhoog (`push`). Movara raadt op een apparaat nooit meer dan tien herhalingen aan (`MAX_REPS`): dat is een standaardrondje, en langer bezig zijn houdt anderen op. Het cardiodoel is een betere conditie, met twee trainingen per week: korte blokken op de fiets direct na de kracht (ongeveer 25 minuten, dus ze tellen mee voor het weekdoel) en één rustige loop. Daarom is het advies bij Hardlopen altijd rustig en staan de stevige tips onder Voor een andere keer. Bij slecht herstel of een korte nacht staat dat bovenaan en vervalt alles wat zwaarder of meer is. Bij elk apparaat staat hoe vaak je het doet. Dat volgt uit de spier (`setsPerTraining` in `strength.ts`): 2x voor borst, bovenrug, schouders en armen, 1x voor benen, buik en onderrug. Alles is 1x bij slecht herstel, een dag na een vorig rondje of na drie weken pauze. 3x kan alleen bij schouders en armen, als vier trainingen over minstens twee weken al 2x waren.
- **Losse sets** voeg je zelf toe op het tabje Kracht, voor oefeningen buiten EGYM. In de gym staat daar een oefening voor je schouders klaar. Daaronder staat een apart blokje Thuis met dumbbells voor biceps en triceps (`home`). Beide staan er alleen voor spieren met nadruk bij Doelen; zonder nadruk is het rondje genoeg. Steeds de laatste die je zelf deed, of anders een voorstel; wat een kabel, stang of apparaat vraagt komt niet in Thuis. Alle losse sets van een dag zijn één activiteit (`external_id` `sets:JJJJ-MM-DD`), zodat het ophalen van EGYM ze nooit raakt. Ze tellen mee voor je spieren, records en tips, maar zijn nergens een sportmoment (`loose`): niet in de kalender, de trend, het weekdoel, "Volgende" of het verslag, ook niet op een dag zonder training. Zo maakt het niet uit of je ze in de gym of thuis deed. De pagina blijft tijdens je training staan zoals aan het begin: je eigen sets doe je ook tussendoor, en wat COMMIT onderweg al teruggeeft telt pas mee als de laatste oefening drie kwartier geleden is. Daarna (`phase`) staan je schouders bovenaan, met een vinkje bij genoeg sets, en klappen de apparaten in onder "Volgende keer". Oefeningen buiten het advies staan onder "Zelf toegevoegd".
- **Het eiwitdoel is een range** (`proteinGoal` in `body.ts`), bij spieropbouw ongeveer 1,4 tot 2,2 gram per kilo (Morton e.a. 2018: gemiddeld is 1,6 genoeg, 2,2 is de bovenkant van de schatting). De bovenkant volgt uit je gewicht of stel je zelf in, de onderkant is 65% daarvan. Alles rekent met de onderkant: de balk op Home is vanaf daar groen, en ook de ring, de patronen en de coach. `daily_nutrition.protein_goal_g` bewaart de bovenkant van die dag.
- **Voeding** heeft sinds 1 januari 2027 geen knop op Home meer, op verzoek van de eigenaar: er stond niets wat Home niet al zegt. Achter Analyse, Voeding staan onder de grafiek hooguit twee patronen (`food-patterns.ts`), alleen als er iets aan te doen is: gezakt, weekend, rustdagen, een product dat het verschil maakt of een vast tekort. Een dag telt pas mee als het avondeten is ingevuld of het doel is gehaald, anders lijkt een half ingevulde dag een tekort. Op elke dag waarop iets is ingevuld telt 5 gram extra voor kleine dingen tussendoor, zoals een koekje (`dayProtein`, een schatting). Een lege dag blijft nul. De knop Maaltijd op Home (telt als avondeten vanaf drie uur 's middags, als tweede maaltijd of achteraf ingevuld, `hasDinner`) geeft drie schattingen: 15, 30 of 45 gram. Algemene weetjes staan er op verzoek van de eigenaar niet.
- **Slechte gps** (`gps_off`): twee minuten zonder plek of vijf onmogelijke sprongen in een loop. Afstand en tempo tellen dan niet mee in tips, verslag, records en doelen (`trusted`), tijd en hartslag wel.
- **De loop past bij de gym** (`runPlan`): één stevige cardiotraining per week. Fietste je de laatste 7 dagen minstens een kwartier in de gym, dan geldt dat als de blokken en is de loop rustig. Anders zijn het blokken: 10 minuten inlopen en 6 keer 1 minuut hard. Hoe zwaar je fietste, is niet te zien. Een loop met minstens 5 minuten in zone 4 of 5 telt ook als stevig, en bij slecht herstel, een snelle toename of een lange pauze blijft de loop rustig.
- **Beeld boven tekst**: Cardio bij Gym en Hardlopen tonen een tekening met kerngetallen (`timeline.tsx`, `run-plan.tsx`). De uitleg staat achter een tik.
- **Blokkentimer** (`blocks.ts`, `block-timer.tsx`) bewaart niets. Geluid gaat via Web Audio en staat vooraf klaar, zodat het op de achtergrond doorloopt en muziek van een andere app niet stopt. Een zwevend venster kan op Android alleen met een video, dus die is vooraf gemaakt met `scripts/blokken.mjs`; draai dat opnieuw als het schema verandert.
- **Tekeningen van apparaten** (`machine-figure.ts`, `machine-picture.tsx`) zijn eigen werk, van opzij, met de houding uit de gebruiksaanwijzing van EGYM. Een apparaat zonder tekening toont niets. Een tik laat de beweging zien. Gebruik geen beeld van EGYM.
- **Verslag** (`/verslag`) vat één trainingsdag samen: resultaten tegenover de vorige keer, een gelukte tip en waar je de volgende keer op let (`report.ts` voor de tekst van de melding, `report-view.ts` voor het scherm). Het scherm toont beeld in plaats van zinnen: per apparaat vooruit, gelijk of minder (gewicht en herhalingen samen, verschil onder 2% is gelijk), bij cardio de tijd per zwaarte (rustig is zone 1 en 2, stevig zone 3, zwaar zone 4 en 5) en het tempo per kilometer, en hooguit drie blokjes voor de volgende keer. Uitleg staat achter een tik. Een bijzonder feitje (`fact.ts`) staat er alleen als het echt zeldzaam is: een rond aantal gymbezoeken per vijftig, een krachtmeting ver boven alle eerdere, de verste loop in een half jaar, terug na een lange pauze of een weekdag waarop je een half jaar niet sportte. Hooguit één per verslag en dezelfde soort niet binnen twee maanden. Over 2026 waren dat er vier op 71 sportdagen. Elke meetbare sporttip weet zelf waaraan te zien is dat je hem opvolgde (`done` in `sport-tip.ts`). Een langzamere terugweg of fietsen in blokken is niet te meten en krijgt dus geen felicitatie.
- **Analyse van een loop** (`run-analysis.ts`, in het verslag): vier vragen met een gewoon antwoord (liep je rustig, hield je het vol, word je fitter, genoeg cardio), de cijfers achter een tik. Het gaat om je rustige tempo (gemiddelde van de hele kilometers onder je grens, vanaf twee), of je het volhield (meters per hartslag, eerste tegenover tweede helft, tot 5% minder is goed, niet bij blokken), of je fitter wordt (tempo omgerekend naar dezelfde hartslag, naast loops van het laatste jaar met een gemiddelde hartslag binnen 10 slagen, conclusie vanaf vier loops) en hoe ver je van je doel bent. Je volgende loop komt uit `runPlan`, dus verslag, melding en Hardlopen zeggen hetzelfde: vijf minuten langer als je het volhield, tussen 30 en 45 minuten. Zolang je boven je vetdoel zit mag een rustige loop doorgroeien tot een uur in plaats van 45 minuten (`LONG_RUN`).
- **Analyse, word ik beter?** Sinds 1 januari 2027 een dashboard met vier tegels (`analysis.tsx`): Conditie, Kracht, Lichaam en Voeding. Elke tegel heeft één hoofdcijfer, een klein beeld met de periode erbij en twee kerncijfers; zo passen ze samen op één scherm. Achter elk zit een eigen pagina (`?deel=`). Voeding toont eiwit over de laatste zeven dagen tot en met gisteren (`protein-trend.ts`); een dag zonder maaltijd telt niet mee in het gemiddelde. Herstel staat er niet bij: slaap is op verzoek van de eigenaar uit de app, de tabel en oude gegevens staan er nog. Kracht toont hoe vaak je per week naar de gym gaat, gemiddeld over vier weken, met een rondje per keer in de laatste acht weken (`gymWeeks`), in blokken van zeven dagen tot en met vandaag. De pagina erachter past op één scherm en beantwoordt twee vragen: word je sterker (alle oefeningen in drie groepen: sterker, gelijk en minder sterk, `strengthGroups`) en ga je vaak genoeg (`gymVisits`): per week een rondje voor elke keer gym, met open rondjes tot je doel. Sets per spier staan bij de coachvraag "Train ik genoeg?", alleen voor wie bij Doelen een nadruk koos; de andere spieren staan daar achter een tik. Zonder nadruk gaat die vraag over hoe vaak je gaat. Een balk aantikken of ingedrukt houden laat zien uit welke oefeningen en van welke dagen hij komt (`muscleSources`). Fitter heet het pas als je VO2 max minstens één punt steeg (laatste zes weken tegenover de vier maanden ervoor) of, zonder VO2 max, als je sneller loopt bij dezelfde hartslag. Conditie toont de minuten per week, met alleen de maanden eronder, en de VO2 max als enige lijn (`fitness.ts`). Hartslagzones en tempo per kilometer staan er bewust niet, die voeden de sporttips. Rusthartslag telt mee in het herstel van de coach.
- **Armen en schouders** (`arm-strength.ts`) tellen mee op de pagina Kracht achter Analyse en bij "Word ik sterker?", met per spier de oefening die je het laatst deed. Is er geen krachtmeting van EGYM, dan komt de maat uit je sets, omgerekend naar wat je één keer kunt. Een verschil verschijnt als er minstens twee weken tussen je eerste en laatste keer zit; tot dan staat de oefening onder "Nog te nieuw".
- **Conditie** (`fitness.ts`) toont je minuten cardio per zeven dagen, over acht weken, met een streep bij je doel, standaard 60 minuten: de korte blokken in de gym (25) en een rustige loop (30 tot 45). VO2 max komt er pas bij na 4 loops met goede gps in twaalf weken, want eerder zegt de schatting van het horloge te weinig. Een VO2 max-doel is er niet meer: het is een gemeten cijfer. Hardlopen stuurt op je vetdoel: zolang je daarboven zit is elke loop rustig en steeds iets langer, tot een uur (`runPlan`). De stevige blokken doe je op de fiets.

**Doelen** (`/instellingen/doelen`) is de enige plek waar doelen staan, en elke tip gaat daarvan uit: hoofddoel, nadruk op spieren, kracht en cardio per week, herhalingen per set, spier en vet, minuten cardio, grens voor rustig lopen en eiwit. Ze staan in `user_settings` (`week_strength`, `week_cardio`, `week_minutes`, `max_reps`, `focus_muscles`, `easy_hr`, `protein_*`), `user_profiles.primary_goal` en `user_goals` (soorten `muscle_mass` en `body_fat`). Spier en vet zijn einddoelen. Movara verdeelt de weg in gelijke tussendoelen van ongeveer drie maanden (`bodySteps` in `body.ts`, 0,6 kg spier of 1,3 procentpunt vet per stap), gerekend vanaf `start_value` en de dag dat het doel is gezet. Er wordt niets van bewaard. Een stap telt als gehaald op het gemiddelde van minstens 3 metingen in 14 dagen, en de datums erna schuiven mee. Gewicht is bewust geen doel: met een doel voor spier of vet gaan de tips daarover en oordeelt de coach niet over je gewicht. De regels krijgen ze als `aims` (`aims.ts`); zet een nieuwe grens daar en niet als los getal in een tip. De pushmelding leest dezelfde doelen uit `data/movara.json` (`ownGoals`).

Het weekdoel staat in `user_settings.week_strength` en `week_cardio`. Een dag telt voor cardio vanaf 15 minuten, zodat kort infietsen niet meetelt.

Een spier heeft overal dezelfde drie standen: genoeg, te weinig of niets. Genoeg is per week 4 sets voor de spieren met nadruk, plus borst en bovenrug als daar armen of schouders bij zitten, en 2 sets voor de rest (`enoughSets`); zonder nadruk 4 voor elke grote spier en 2 voor armen en schouders, die op de apparaten meewerken (de helft als je doel één keer gym per week is, zodat één vol rondje van twee genoeg is), 20 minuten zwaar meedoen bij cardio (zonder nadruk 10 voor je buik, zodat een week volgens je doel alles groen maakt), of een mengsel daarvan. Dat is een vuistregel. De pagina's Kracht, Spiergroepen, Hardlopen, Herstel en Weekrapport staan nog in commit f28ac08.

Activiteiten is sinds dezelfde dag één pagina: de kalender en een grafiek per week over 6 maanden, met het gemiddelde van deze en vorige maand erboven (`monthTrend` in `src/lib/domain/activity-stats.ts`). Kalender en trend delen in drie soorten (`moments`): gym (kracht), gym/cardio (kracht met minstens een kwartier cardio in hetzelfde bezoek) en cardio (alles zonder kracht, binnen en buiten). Eén bezoek aan de gym telt één keer. Alleen fietsen in de gym is cardio. Het weekdoel telt kracht en cardio wel apart, want één bezoek kan voor allebei meetellen. De lijst met filters, het sportdashboard, de pagina per sport, de trainingenlijst en de oefeningenbibliotheek staan nog in de geschiedenis, voor het laatst in de commit "Spierfiguur op Home: niets ingedrukt is cardio en kracht samen".

## Rust na het lopen

`runRest` in `sport-tip.ts` is de enige plek die bepaalt vanaf wanneer je weer kunt lopen: twee dagen na je laatste loop, of drie als je ineens veel meer liep (drie loops in een week na vier weken met hooguit één, of veel meer kilometers dan je gewend was). Hardlopen, de knop "Volgende" op Home, het verslag en de pushmelding halen het daar vandaan. Na zo'n sprong wordt de volgende loop niet langer. Liep je vandaag of gisteren, dan gaan beenapparaten in de gym niet zwaarder. Hoe vaak je loopt is nooit een tip.
