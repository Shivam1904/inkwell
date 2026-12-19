#!/bin/bash
# Builds Inkwell and puts it in /Applications. Run it again to update.
# INSTALL_DIR=<folder> installs somewhere else.
set -euo pipefail
cd "$(dirname "$0")/.."

app="${INSTALL_DIR:-/Applications}/Inkwell.app"

stop() {
  echo "Inkwell was not installed: $1" >&2
  exit 1
}

# True when version $1 is at least version $2, for versions like 22.12.
at_least() {
  local major="${1%%.*}" rest="${1#*.}"
  local minor="${rest%%.*}"
  [ "$major" -gt "${2%%.*}" ] || { [ "$major" -eq "${2%%.*}" ] && [ "$minor" -ge "${2#*.}" ]; }
}

macos="$(sw_vers -productVersion)"
at_least "$macos.0" 14.0 || stop "it needs macOS 14 or later, and this Mac has $macos."

# Reads the project file, which fails when the tools are missing, too old or broken.
swift package dump-package >/dev/null 2>&1 ||
  stop "it needs Xcode 16 or later. Get it from the App Store and open it once. If you already have it, run
\"sudo xcode-select -s /Applications/Xcode.app\", then try again."

command -v node >/dev/null && command -v npm >/dev/null ||
  stop "Node.js is missing. Get it from https://nodejs.org, then try again."
node_version="$(node -p process.versions.node)"
at_least "$node_version" 22.12 ||
  stop "it needs Node.js 22.12 or later, and this Mac has $node_version. Update it from https://nodejs.org."

if pgrep -f "^$app/Contents/MacOS/Inkwell" >/dev/null; then
  stop "Inkwell is open. Quit it with Command-Q, then try again."
fi

echo "Building Inkwell. The first time takes a few minutes."
scripts/build-app.sh

# Copy next to the old app first, so a failed copy never leaves you without a working one.
new="$app.new"
rm -rf "$new"
ditto build/Inkwell.app "$new"
rm -rf "$app"
mv "$new" "$app"

echo "Installed $app"
echo "Open it from Applications or Spotlight, or run: open \"$app\""
