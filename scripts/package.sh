#!/usr/bin/env bash
# Usage: scripts/package.sh <folder-name>  ->  dist/<folder-name>.zip, ready to upload to CrazyGames
set -euo pipefail
cd "$(dirname "$0")/.."
name="$1"; src="games/$name"
[ -f "$src/index.html" ] || { echo "No $src/index.html"; exit 1; }
mkdir -p dist; rm -f "dist/$name.zip"
(cd "$src" && zip -qr "../../dist/$name.zip" . -x '*.DS_Store' -x 'assets-src/*' -x 'test/*')
files=$(cd "$src" && find . -type f -not -path './assets-src/*' -not -path './test/*' | wc -l)
size=$(du -k "dist/$name.zip" | cut -f1)
echo "dist/$name.zip: ${size} KB, $files files (limits: 250 MB, 1500 files; aim under 20 MB)"
