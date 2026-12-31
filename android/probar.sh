#!/usr/bin/env bash
# Levanta un Android virtual de esa versión y corre android/probar.mjs. Lo usa .github/workflows/android.yml.
set -euo pipefail
version=$1
sdk=${ANDROID_HOME:?}
export PATH="$sdk/cmdline-tools/latest/bin:$sdk/platform-tools:$sdk/emulator:$PATH"
imagen="system-images;android-$version;google_apis;$([ "$version" -lt 31 ] && echo x86 || echo x86_64)"
yes 2>/dev/null | sdkmanager --licenses >/dev/null || true
sdkmanager --install "$imagen" emulator platform-tools >/dev/null
echo no | avdmanager create avd --force -n prueba -k "$imagen" -d pixel_4 >/dev/null
mkdir -p capturas
emulator -avd prueba -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 > capturas/emulador.txt 2>&1 &
python3 -m http.server 4173 --directory salida/dist >/dev/null 2>&1 &
timeout 400 bash -c 'adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" = 1 ]; do sleep 2; done'
node android/probar.mjs "$version"
