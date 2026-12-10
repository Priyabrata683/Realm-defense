#!/usr/bin/env sh
# Builds dist/lantern-keep.zip with only the files the game needs.
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/lantern-keep.zip
zip -q -X dist/lantern-keep.zip index.html style.css game.js
echo "Wrote dist/lantern-keep.zip"
