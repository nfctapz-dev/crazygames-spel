#!/usr/bin/env bash
# Usage: scripts/new-game.sh <folder-name> "<Game Title>"
set -euo pipefail
cd "$(dirname "$0")/.."
name="$1"; title="${2:-$1}"
[ -e "games/$name" ] && { echo "games/$name already exists"; exit 1; }
cp -r template "games/$name"
sed -i "s|<title>Game</title>|<title>$title</title>|" "games/$name/index.html"
sed -i "s|'dodge.best'|'$name.best'|" "games/$name/game.js"
echo "Created games/$name"
