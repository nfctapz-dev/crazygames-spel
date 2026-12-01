#!/usr/bin/env bash
# Copies template/lib (Phaser, cg.js, kit.js) into every game after a change to the shared files.
set -euo pipefail
cd "$(dirname "$0")/.."
for g in games/*/; do cp template/lib/* "$g/lib/"; echo "synced $g"; done
