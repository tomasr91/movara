#!/usr/bin/env bash
# Bouwt de hulpapp zonder Gradle en zet hem in web/public. Nodig: JDK 17 of nieuwer, een Android SDK in ANDROID_HOME
# (platforms;android-35 en build-tools;35.0.0) en de ondertekensleutel in MOVARA_KEYSTORE met wachtwoord in MOVARA_KEYSTORE_PASS.
# De sleutel hoort niet in deze repo. Met een andere sleutel moet de oude app eerst van de telefoon.
set -euo pipefail
cd "$(dirname "$0")"
bt="$ANDROID_HOME/build-tools/35.0.0" jar="$ANDROID_HOME/platforms/android-35/android.jar" out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
"$bt/aapt2" compile --dir res -o "$out/res.zip"
"$bt/aapt2" link -o "$out/app.apk" -I "$jar" --manifest AndroidManifest.xml "$out/res.zip"
javac -Xlint:all,-serial -encoding UTF-8 --release 17 -cp "$jar" -d "$out/classes" $(find src -name '*.java')
"$bt/d8" --release --min-api 34 --lib "$jar" --output "$out" $(find "$out/classes" -name '*.class')
(cd "$out" && zip -qX app.apk classes.dex)
"$bt/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
"$bt/apksigner" sign --ks "$MOVARA_KEYSTORE" --ks-pass env:MOVARA_KEYSTORE_PASS --out "${1:-../web/public/weegschaal.apk}" "$out/aligned.apk"
