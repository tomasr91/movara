#!/bin/sh
# Maakt .env met willekeurige sleutels. Een bestaand bestand blijft staan.
set -eu
cd "$(dirname "$0")/.."
if [ -e .env ]; then echo ".env bestaat al en is niet gewijzigd."; exit 1; fi
geheim() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
wachtwoord=$(geheim 8)
umask 077
cat > .env <<EOF
# Wachtwoord van de app. Zelf kiezen mag, minimaal 12 tekens. Zet het tussen enkele aanhalingstekens.
APP_PASSWORD='$wachtwoord'
SESSION_SECRET=$(geheim 32)
CRON_SECRET=$(geheim 24)
# Niet meer wijzigen nadat de database is aangemaakt.
DB_PASSWORD=$(geheim 24)

# Optioneel
IMPORT_TOKEN=$(geheim 24)
ANTHROPIC_API_KEY=
GARMIN_PERSONAL_API_KEY=
# Alleen bij gebruik van een eigen domein
DOMAIN=
EOF
echo "Klaar. Je wachtwoord voor Movara: $wachtwoord"
echo "Start nu met: docker compose up -d --build"
