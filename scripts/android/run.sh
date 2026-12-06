#!/usr/bin/env bash
# Builds the debug APK, installs it and opens it, starting the Holgura emulator if no device is connected.
# Usage: bash scripts/android/run.sh        (stop it later with: bash scripts/android/stop.sh)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"

BOOT_TIMEOUT="${HOLGURA_BOOT_TIMEOUT:-240}"
APP_ID="app.holgura"

device_ready() {
  "$ADB" devices | tr -d '\r' | grep -qE '[[:space:]]device$'
}

create_avd_if_missing() {
  if "$EMULATOR" -list-avds | tr -d '\r' | grep -qx "$AVD"; then
    return
  fi
  if [ ! -d "$SDK/system-images/android-35/google_apis/x86_64" ]; then
    echo "Installing the system image $IMAGE (about 1.5 GB)..."
    "$SDK/cmdline-tools/latest/bin/sdkmanager.bat" "$IMAGE"
  fi
  echo "Creating the emulator $AVD..."
  echo no | "$SDK/cmdline-tools/latest/bin/avdmanager.bat" create avd -n "$AVD" -k "$IMAGE" -d pixel_7
}

start_emulator() {
  create_avd_if_missing
  echo "Starting the emulator $AVD..."
  "$EMULATOR" -avd "$AVD" -no-snapshot-save -no-boot-anim >/dev/null 2>&1 &
  "$ADB" wait-for-device
  local deadline=$((SECONDS + BOOT_TIMEOUT))
  until [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "The emulator did not finish booting in ${BOOT_TIMEOUT}s." >&2
      exit 1
    fi
    sleep 2
  done
}

if device_ready; then
  echo "A device is already connected: using it."
else
  start_emulator
fi

cd "$ROOT/app"
[ -d node_modules ] || npm ci
npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug)

"$ADB" install -r "android/app/build/outputs/apk/debug/app-debug.apk"
"$ADB" shell monkey -p "$APP_ID" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
echo "Holgura is open."
