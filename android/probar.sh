#!/usr/bin/env bash
# Levanta un Android virtual de esa versión y corre android/probar.mjs. Lo usa .github/workflows/android.yml.
set -euo pipefail
version=$1
sdk=${ANDROID_HOME:?}
export ANDROID_AVD_HOME="$HOME/.android/avd" # avdmanager y emulator no siempre coinciden en dónde buscar
mkdir -p "$ANDROID_AVD_HOME"
export PATH="$sdk/cmdline-tools/latest/bin:$sdk/platform-tools:$sdk/emulator:$PATH"
imagen="system-images;android-$version;google_apis;$([ "$version" -lt 31 ] && echo x86 || echo x86_64)"
yes 2>/dev/null | sdkmanager --licenses >/dev/null || true
sdkmanager --install "$imagen" emulator platform-tools >/dev/null
echo no | avdmanager create avd --force -n prueba -k "$imagen" -d pixel_4 >/dev/null
mkdir -p capturas
emulator -avd prueba -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 3072 > capturas/emulador.txt 2>&1 &
emulador=$!
trap 'tail -20 capturas/emulador.txt' ERR
python3 -m http.server 4173 --directory salida/dist >/dev/null 2>&1 &
for _ in $(seq 150); do
  [ "$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  kill -0 $emulador # si el emulador se cerró, no hay nada que esperar
  sleep 2
done
node android/probar.mjs "$version"
