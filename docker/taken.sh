#!/bin/sh
# Zonder argument: plan de taken. Met "nu": voer ze direct uit.
set -eu
if [ "${1:-}" = "nu" ]; then
  umask 077
  naam="/backups/movara-$(date +%F).dump"
  # Pas hernoemen als de back-up compleet is, zodat een halve nooit een goede vervangt.
  pg_dump --format=custom --file="$naam.deel"
  mv "$naam.deel" "$naam"
  ls -1 /backups/movara-*.dump | sort -r | tail -n +15 | while read -r oud; do rm -f -- "$oud"; done
  echo "Back-up klaar: $naam"
  wget -qO- --header="Authorization: Bearer $CRON_SECRET" http://app:3000/api/cron
  echo
  exit 0
fi
echo "30 4 * * * sh /taken.sh nu > /proc/1/fd/1 2>&1" | crontab -
exec crond -f -l 8
