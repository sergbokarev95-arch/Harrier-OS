#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk=${SDK:-../sdk}
bt=${BT:-$sdk/android-15}
jar=$sdk/android-35/android.jar
mkdir -p out/classes
"$bt/aapt2" compile --dir res -o out/res.zip
"$bt/aapt2" link -I "$jar" -o out/base.apk --manifest AndroidManifest.xml -A assets out/res.zip
java -jar "$sdk/ecj.jar" -proc:none -8 -warn:none -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d out/classes src/*.java
"$bt/d8" --min-api 26 --lib "$jar" --output out out/classes/ru/harrier/shell/*.class
(cd out && zip -q base.apk classes.dex)
"$bt/zipalign" -f 4 out/base.apk out/aligned.apk
"$bt/apksigner" sign --ks "${KEYSTORE:-../test.p12}" --ks-pass env:STOREPASS --out out/HarrierOS-0.1.0.apk out/aligned.apk
"$bt/apksigner" verify --verbose out/HarrierOS-0.1.0.apk
