#!/bin/sh
# Removes the panel for the current Mac user. Run it with: sh uninstall.sh
set -eu

if [ "$(uname -s)" != "Darwin" ]; then
  echo "This script is for macOS. On Windows, run uninstall.bat." >&2
  exit 1
fi

EXT="$HOME/Library/Application Support/Adobe/CEP/extensions/raster2vec"
if [ -d "$EXT" ]; then
  rm -rf "$EXT"
  echo "Removed: $EXT"
else
  echo "Not installed at: $EXT"
fi
echo "Fully quit Illustrator, then reopen it."
