#!/usr/bin/env bash
# Shared by run.sh and stop.sh: where the Android SDK is and which emulator Holgura uses.

AVD="${HOLGURA_AVD:-holgura_api35}"
IMAGE="system-images;android-35;google_apis;x86_64"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

if [ -n "${ANDROID_HOME:-}" ]; then
  SDK="$ANDROID_HOME"
elif [ -n "${ANDROID_SDK_ROOT:-}" ]; then
  SDK="$ANDROID_SDK_ROOT"
else
  SDK="$HOME/AppData/Local/Android/Sdk"
fi

ADB="$SDK/platform-tools/adb.exe"
[ -x "$ADB" ] || ADB="$SDK/platform-tools/adb"
EMULATOR="$SDK/emulator/emulator.exe"
[ -x "$EMULATOR" ] || EMULATOR="$SDK/emulator/emulator"

if [ ! -x "$ADB" ]; then
  echo "adb not found in $SDK. Install the Android SDK platform-tools or set ANDROID_HOME." >&2
  exit 1
fi
export ANDROID_HOME="$SDK"

# Serial numbers of the emulators that run the Holgura AVD (never touches any other emulator).
holgura_emulators() {
  "$ADB" devices | tr -d '\r' | awk '/^emulator-[0-9]+[[:space:]]+device$/ {print $1}' | while read -r serial; do
    if [ "$("$ADB" -s "$serial" emu avd name 2>/dev/null | head -1 | tr -d '\r')" = "$AVD" ]; then
      echo "$serial"
    fi
  done
}
