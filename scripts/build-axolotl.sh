#!/usr/bin/env bash
# Builds Axolotl Survivors for upload: dist/axolotl-survivors/ (one minified script) and
# dist/axolotl-survivors.zip. Usage: scripts/build-axolotl.sh   (needs Node; fetches terser with npx)
set -euo pipefail
cd "$(dirname "$0")/.."
src=games/axolotl-survivors; out=dist/axolotl-survivors
rm -rf "$out" dist/axolotl-survivors.zip
mkdir -p "$out/css" "$out/fonts"

# the game's own scripts, in the order index.html loads them
files=$(grep -o '<script src="[^"]*"' "$src/index.html" | sed 's/<script src="//; s/"$//' | grep -v '^https:')
: > "$out/game.src.js"
for f in $files; do cat "$src/$f" >> "$out/game.src.js"; printf '\n;\n' >> "$out/game.src.js"; done
npx --yes terser@5 "$out/game.src.js" --compress passes=2 --mangle --comments false -o "$out/game.js"
rm "$out/game.src.js"

# index.html with the single script
node -e '
const fs = require("fs"); let h = fs.readFileSync(process.argv[1], "utf8");
const own = /<script src="(?!https:)[^"]*"><\/script>\n?/g;
let first = true; h = h.replace(own, () => { if (first) { first = false; return "<script src=\"game.js\"></script>\n"; } return ""; });
fs.writeFileSync(process.argv[2], h);
' "$src/index.html" "$out/index.html"
cp "$src/css/style.css" "$out/css/"
cp "$src"/fonts/* "$out/fonts/"

(cd "$out" && zip -qr ../axolotl-survivors.zip . -x '*.DS_Store')
echo "dist/axolotl-survivors.zip: $(du -k dist/axolotl-survivors.zip | cut -f1) KB, $(find "$out" -type f | wc -l) files, script $(du -k "$out/game.js" | cut -f1) KB"
