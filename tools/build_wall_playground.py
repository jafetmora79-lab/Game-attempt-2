"""Builds tools/wall_playground.html: a self-contained (no server needed) drag-and-place sandbox with every wall/floor/prop asset plus all cells of the three ChatGPT sheets."""
import base64, io, json, re, sys
sys.path.insert(0, 'tools')
from PIL import Image
from build_chatgpt_walls import sheet, cell, sheet4
def b64(im):
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
atlas = Image.open('assets/expedition/atlas.png').convert('RGBA')
rects = json.loads(re.search(r'EXPEDITION_ART = (\{.*\});', open('data/expedition_art.js').read()).group(1))
extra = {}; cells = []
for tag, path, n, per in (('v1', 'wallkit_v1.png', 256, 8), ('v2', 'wallkit_v2.png', 256, 8), ('v3', 'wallkit_v3.png', 128, 4)):
    sh = sheet('assets/source/chatgpt/' + path, n, per)
    for r in range(per):
        for col in range(per):
            if (r, col) in sh.comp: cells.append(('%s_r%dc%d' % (tag, r + 1, col + 1), sh.comp[(r, col)]))
for (r, c), im in sorted(sheet4().items()): cells.append(('v4_r%dc%d' % (r + 1, c + 1), im))
W = 512; x = y = rh = 0; pk = []
for k, im in cells:
    if x + im.width > W: x = 0; y += rh + 1; rh = 0
    pk.append((k, im, x, y)); extra[k] = [x, y, im.width, im.height]; x += im.width + 1; rh = max(rh, im.height)
ex = Image.new('RGBA', (W, y + rh + 1), (0, 0, 0, 0))
for k, im, px, py in pk: ex.paste(im, (px, py))
t = open('tools/wall_playground_tpl.html', encoding='utf8').read()
import subprocess
lay = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('./tools/wallkit4_layouts.js')))"]).decode())
wk = Image.open('assets/expedition/wallkit4.png').convert('RGBA'); wkr = json.loads(re.search(r'WALLKIT4_ART = (\{.*\});', open('data/wallkit4.js').read()).group(1))
t = t.replace('__WK4JS__', open('src/expedition_wallkit4.js', encoding='utf8').read()).replace('__WK4PNG__', b64(wk)).replace('__WK4RECTS__', json.dumps(wkr)).replace('__LAYOUTS__', json.dumps(lay))
t = t.replace('__ATLAS__', b64(atlas)).replace('__EXTRA__', b64(ex)).replace('__RECTS__', json.dumps(rects)).replace('__EXTRAR__', json.dumps(extra))
open('tools/wall_playground.html', 'w', encoding='utf8').write(t); print('wrote tools/wall_playground.html', len(t) // 1024, 'KB,', len(rects) + len(extra), 'pieces')
