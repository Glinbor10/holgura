#!/usr/bin/env bash
# Closes the Holgura emulator. Other emulators and real phones are left alone.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"

serials="$(holgura_emulators)"
if [ -z "$serials" ]; then
  echo "No Holgura emulator is running."
  exit 0
fi
for serial in $serials; do
  echo "Closing $serial..."
  "$ADB" -s "$serial" emu kill >/dev/null || true
done
