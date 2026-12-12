#!/usr/bin/env bash
# Builds Mashup Alchemy for upload: dist/mashup-alchemy/ (one minified script) and
# dist/mashup-alchemy.zip. Usage: scripts/build-mashup.sh   (needs Node; fetches terser with npx)
set -euo pipefail
cd "$(dirname "$0")/.."
src=games/mashup-alchemy; out=dist/mashup-alchemy
rm -rf "$out" dist/mashup-alchemy.zip
mkdir -p "$out/css" "$out/fonts"

# the recipes are compiled fresh and checked (the compiler stops on any mistake in data/*.txt)
(cd "$src" && node tools/compile.js --quiet)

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

(cd "$out" && zip -qr ../mashup-alchemy.zip . -x '*.DS_Store')
echo "dist/mashup-alchemy.zip: $(du -k dist/mashup-alchemy.zip | cut -f1) KB, $(find "$out" -type f | wc -l) files, script $(du -k "$out/game.js" | cut -f1) KB"
