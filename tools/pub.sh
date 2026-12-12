#!/bin/bash
# Publish the current game to GitHub Pages:  bash tools/pub.sh "commit message"
# Pages is served from the gh-pages branch of the same repo; PAGES_DIR is a local clone of that branch (see HANDOFF.md to recreate it).
REPO="$(cd "$(dirname "$0")/.." && pwd)"
PAGES_DIR="${PAGES_DIR:-$HOME/btk-pages}"
BASE="${PAGES_BASE:-https://jafetmora79-lab.github.io/Game-attempt-2}"   # change after the repo rename: https://jafetmora79-lab.github.io/bred-to-kill
[ -d "$PAGES_DIR/.git" ] || { echo "no gh-pages clone at $PAGES_DIR (git clone -b gh-pages <repo url> $PAGES_DIR)"; exit 1; }
cd "$REPO" && P="$PAGES_DIR"
# never publish a build where a new round does not reset the fighters and the camera
for t in rounds_test round_camera_test; do node tools/$t.js >/dev/null 2>&1 || { echo "BLOCKED: tools/$t.js fails - fix the round reset before publishing"; exit 1; }; done
mkdir -p $P/data $P/src $P/assets/ui $P/assets/cine $P/docs $P/assets/sprites/butcher/nofx; cp assets/cine/* $P/assets/cine/
for a in assets/arena/*/; do n=$(basename $a); mkdir -p $P/assets/arena/$n; cp $a/world.png $a/bodies.png $a/chains.png $a/tanks.json $P/assets/arena/$n/ 2>/dev/null; done; mkdir -p $P/assets/ending; cp assets/ending/*.png $P/assets/ending/ 2>/dev/null
cp index.html dev.html butcher_review.html $P/; cp data/*.js $P/data/; cp src/*.js $P/src/; cp assets/ui/*.png $P/assets/ui/; mkdir -p $P/assets/expedition; cp assets/expedition/*.png $P/assets/expedition/; cp -r assets/expedition/cinematic $P/assets/expedition/; cp -r docs/screenshots $P/docs/ 2>/dev/null
cp assets/sprites/evolve*.png $P/assets/sprites/; cp assets/sprites/butcher/*.png $P/assets/sprites/butcher/; cp assets/sprites/butcher/nofx/*.png $P/assets/sprites/butcher/nofx/; mkdir -p $P/assets/sprites/leech; cp assets/sprites/leech/*.png $P/assets/sprites/leech/; for c in spitter bastion ravager vesper myceliarch sovereign jug3 jug4 jug5 jug6 nm3 nm4 nm5 nm6 stage1 stage2 stage3 stage4 stage5 specimen007; do mkdir -p $P/assets/sprites/$c; cp assets/sprites/$c/*.png assets/sprites/$c/*.json $P/assets/sprites/$c/ 2>/dev/null; done
mkdir -p $P/assets/mutation; cp assets/mutation/* $P/assets/mutation/
mkdir -p $P/assets/lab; cp assets/lab/* $P/assets/lab/
mkdir -p $P/assets/audio; cp -r assets/audio/. $P/assets/audio/
cd $P && git add -A && git commit -q -m "$1" 2>/dev/null; git push -q origin HEAD 2>&1 | grep -v warning | tail -1
V=$(grep -o "VERSION = [0-9]*" "$REPO/data/creatures.js")
for i in $(seq 1 10); do v=$(curl -s "$BASE/data/creatures.js?$RANDOM" | grep -o "VERSION = [0-9]*"); [ "$v" = "$V" ] && echo live $v && exit 0; sleep 15; done; echo notlive
