#!/bin/bash
# Builds build/Inkwell.app.
set -euo pipefail
cd "$(dirname "$0")/.."

# Installs the web packages the first time, and again when the list of them has changed.
[ web/node_modules/.package-lock.json -nt web/package-lock.json ] || (cd web && npm ci)
(cd web && npm run typecheck && npm run build) &
web=$!
swift build -c release --product Inkwell
wait "$web"

app=build/Inkwell.app
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp .build/release/Inkwell "$app/Contents/MacOS/Inkwell"
cp -R web/dist "$app/Contents/Resources/web"
cp scripts/Info.plist "$app/Contents/Info.plist"
if ! [ build/Inkwell.icns -nt scripts/make-icon.swift ]; then
  swift scripts/make-icon.swift build/Inkwell.iconset
  iconutil -c icns build/Inkwell.iconset -o build/Inkwell.icns
fi
cp build/Inkwell.icns "$app/Contents/Resources/Inkwell.icns"
codesign --force --sign "${SIGN_IDENTITY:--}" "$app"
echo "Built $app"
