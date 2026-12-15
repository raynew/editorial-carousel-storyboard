#!/usr/bin/env bash
# Builds the Nextcloud app: dist/carousel_editor/ (the folder that goes in Nextcloud's custom_apps) and a .tar.gz of it.
# The app is nextcloud/ plus a copy of the editor from carousel-editor/, so both always ship the same editor.
set -euo pipefail
cd "$(dirname "$0")/.."

APP_ID=carousel_editor
VERSION=$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' nextcloud/appinfo/info.xml)
OUT="dist/$APP_ID"

npm run --silent build:css

rm -rf "$OUT"
mkdir -p "$OUT/editor"
cp -R nextcloud/appinfo nextcloud/lib nextcloud/templates nextcloud/css nextcloud/img nextcloud/picks "$OUT/"
cp -R carousel-editor/carousel.html carousel-editor/carousel.js carousel-editor/carousel.css carousel-editor/tailwind.css carousel-editor/fonts "$OUT/editor/"
find "$OUT" -name .DS_Store -delete

tar -czf "dist/$APP_ID-$VERSION.tar.gz" -C dist "$APP_ID"
echo "Built $OUT and dist/$APP_ID-$VERSION.tar.gz"
