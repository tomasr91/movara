# movara-data

Privé. Hier bewaart de app Movara je gegevens.

- `data/movara.json`: alles wat je vastlegt. De app schrijft dit bestand.
- `fotos/`: voortgangsfoto's.
- `meldingen/`: het adres en de sleutel waarmee deze repo een verslag naar je telefoon stuurt, en wat er al gemeld is. Aan en uit zet je in Movara bij Instellingen, Integraties.
- `inbox/garmin.json`: wat deze repo bij Garmin ophaalt, als je bij Settings, Secrets and variables, Actions een `GARMIN_PERSONAL_API_KEY` hebt gezet. Eerste keer een langere periode ophalen: Actions, Garmin ophalen, Run workflow.
- `inbox/commit.json`: je trainingen uit COMMIT, als je daar ook `COMMIT_EMAIL` en `COMMIT_PASSWORD` hebt gezet. Eerste keer: Actions, COMMIT ophalen, Run workflow. Ouder dan een jaar ophalen kan met een hoger aantal dagen.
- `ophalen/verzoek.json`: hiermee vraagt de app bij het openen om nieuwe gegevens. Daarnaast haalt de workflow Ophalen overdag elk uur op, al start GitHub dat soms uren later.
- `personen/`: hetzelfde voor een tweede persoon, in een eigen map. Zet voor die persoon `GARMIN_PERSONAL_API_KEY_2`, `COMMIT_EMAIL_2` en `COMMIT_PASSWORD_2` (of `COMMIT_U_2` en `COMMIT_P_2`) bij de geheimen.

Zet deze repo nooit op openbaar.
