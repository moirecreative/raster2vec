#!/bin/sh
# Installs the panel for the current Mac user. Run it with: sh install.sh
# Works whether this script sits beside the raster2vec folder or inside it.
set -eu

if [ "$(uname -s)" != "Darwin" ]; then
  echo "This script is for macOS. On Windows, run install.bat." >&2
  exit 1
fi

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/raster2vec"
[ -f "$SRC/index.html" ] || SRC="$HERE"
if [ ! -f "$SRC/index.html" ]; then
  echo "Can't find the panel's files next to this script." >&2
  exit 1
fi

EXT="$HOME/Library/Application Support/Adobe/CEP/extensions/raster2vec"
mkdir -p "$EXT"

# Replace each folder whole, so files removed from the project don't linger.
for DIR in assets css CSXS fonts icons js jsx; do
  rm -rf "$EXT/$DIR"
  if [ -d "$SRC/$DIR" ]; then cp -R "$SRC/$DIR" "$EXT/$DIR"; fi
done
cp "$SRC/index.html" "$EXT/index.html"
cp "$SRC/LICENSE" "$EXT/LICENSE"
cp "$SRC/.debug" "$EXT/.debug"

# Files from a download are quarantined, which can stop the panel loading.
xattr -dr com.apple.quarantine "$EXT" 2>/dev/null || true

# An unsigned panel needs PlayerDebugMode. Illustrator 28.5 uses CSXS.11; 12 is for newer hosts.
for VERSION in 9 10 11 12; do
  defaults write "com.adobe.CSXS.$VERSION" PlayerDebugMode 1
  defaults write "com.adobe.CSXS.$VERSION" WaitForDebugger 0
done
# macOS caches these settings, and restarting the cache makes them take effect now.
killall cfprefsd 2>/dev/null || true

echo "Installed to: $EXT"
echo "Fully quit Illustrator, then reopen it."
echo "Panel: Window > Extensions > Raster2Vec"
