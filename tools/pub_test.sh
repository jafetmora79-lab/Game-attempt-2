#!/bin/bash
# Publish this checkout as a separate test build beside the live game:  bash tools/pub_test.sh <folder>
# Only index.html, src and data go into <folder>/; art and sound are read from the live root, so this is for code-only branches.
# The test page keeps its saves under its own prefix, so it never touches the live game's save.
set -e
NAME="$1"; REPO="$(cd "$(dirname "$0")/.." && pwd)"; P="${PAGES_DIR:-$HOME/btk-pages}"
[ -n "$NAME" ] && [ -d "$P/.git" ] || { echo "usage: pub_test.sh <folder>  (needs a gh-pages clone)"; exit 1; }
git -C "$P" pull -q --ff-only
rm -rf "$P/$NAME"; mkdir -p "$P/$NAME/src" "$P/$NAME/data"; cp "$REPO"/src/*.js "$P/$NAME/src/"; cp "$REPO"/data/*.js "$P/$NAME/data/"
python -I - "$REPO/index.html" "$P/$NAME/index.html" "$NAME" <<'PY'
import sys, re
src, out, name = sys.argv[1:]; s = open(src, encoding='utf-8').read()
s = re.sub(r'src="(src|data)/', lambda m: 'src="%s/%s/' % (name, m.group(1)), s)
shim = "<base href=\"../\"><script>['getItem','setItem','removeItem'].forEach(function(n){var o=Storage.prototype[n];Storage.prototype[n]=function(k,v){return n==='setItem'?o.call(this,'%s:'+k,v):o.call(this,'%s:'+k)}})</script>" % (name, name)
# ?leech on the test page: a fresh Stage II specimen, ready for the first championship fight (CONTINUE, then the terminal)
jump = "<script>if(/[?&]leech\\b/.test(location.search))addEventListener('load',function(){var B=window.BTK;B.Save.reset();var d=B.Save.data;d.stage=2;d.named=true;d.name='007';d.evolved=true;d.prologue=1;B.Save.save()})</script>"
# ?juggernaut / ?nightmare / ?devourer: a fresh Stage III specimen of that lineage, Leech already beaten
jump += "<script>(function(){var m=/[?&](juggernaut|nightmare|devourer)\\b/.exec(location.search);if(m)addEventListener('load',function(){var B=window.BTK;B.Save.reset();var d=B.Save.data;d.stage=3;d.lineage=m[1];d.named=true;d.name='007';d.evolved=true;d.prologue=1;d.beaten=['leech'];if(d.tut)d.tut.on=false;B.Save.save();B.Lineage.apply(m[1])})})()</script>"
assert '<head>' in s and '</body>' in s; open(out, 'w', encoding='utf-8').write(s.replace('<head>', '<head>' + shim, 1).replace('</body>', jump + '</body>'))
PY
git -C "$P" add -A "$NAME"; git -C "$P" commit -q -m "test build: $NAME"; git -C "$P" push -q origin HEAD
