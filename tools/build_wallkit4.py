"""Bakes the MODULAR wall kit from ChatGPT sheet 4 (assets/source/chatgpt/wallkit_v4_sheet.png) into assets/expedition/wallkit4.png + data/wallkit4.js.
Every module is a 32 x 32 tile with NO outline and NO bevel on its joining sides, built only by pixel edits (crop, row removal, column/row mirror, paste): no stretching, no offsets.
  kS0-3  flat top slabs (plain / rust / scratched glass / cracked)       kH0-3  slabs with an inset service hatch / vent
  kF0-3  short wall faces: cap lip + recessed panel + skirting (plain / vent / hazard / cracked), 12 px cap, 20 px panel+skirt
  kPL kPR  structural end posts (face ends against a side wall or beside a doorway)       kLamp  recessed amber lamp that sits on the face cap
The outline, chamfered outer corners and inner-corner joints are NOT baked into the pieces: src/expedition_wallkit4.js draws one continuous outline over the assembled structure, so no two pieces can double or break it."""
import sys, json
sys.path.insert(0, 'tools')
import numpy as np
from PIL import Image
from build_chatgpt_walls import sheet4
# another level's kit: build_wallkit4.py <sheet with the same layout> <output png>; the module rectangles must come out identical, so data/wallkit4.js is shared
SKIN = sys.argv[1:3] if len(sys.argv) > 2 else None
S = sheet4(SKIN[0]) if SKIN else sheet4(); A = lambda r, c: np.array(S[(r, c)]).copy()
OUT = (14, 11, 12)
def mir(i, p): m = i % (2 * p); return m if m < p else 2 * p - 1 - m
def slab_base(a):
    """interior of a kit slab (outline + bevel removed) mirror-tiled to 32 x 32"""
    h, w = a.shape[:2]; core = a[6:h - 8, 6:w - 6]; ch, cw = core.shape[:2]
    return np.array([[core[mir(y, ch), mir(x, cw)] for x in range(32)] for y in range(32)], np.uint8)
def seam_and_rivets(t):
    t = t.astype(float)
    t[0, :, :3] *= 0.78; t[1, :, :3] = np.minimum(255, t[1, :, :3] * 1.14); t[:, 0, :3] *= 0.86; t[:, 1, :3] = np.minimum(255, t[:, 1, :3] * 1.08)
    t = t.astype(np.uint8)
    for (x, y) in ((4, 4), (26, 4), (4, 26), (26, 26)):                 # kit rivet: 2 px amber with a dark underside
        t[y:y + 2, x:x + 2, :3] = (176, 126, 62); t[y + 2, x:x + 2, :3] = (52, 34, 28)
    return t
def fix_face(a):
    """32 x 38 kit face -> 32 x 32 module: remove 6 panel rows (20..25), drop the outline rows (top 2 / bottom 2) and the outline columns (left 2 / right 2)"""
    a = np.concatenate([a[:20], a[26:]], 0)                             # 38 - 6 = 32 rows
    a[:2] = a[2:4]; a[-2:] = a[-4:-2]; a[:, :2] = a[:, 2:4]; a[:, -2:] = a[:, -4:-2]; return a
items = {}
for i in range(4):
    base = slab_base(A(1, i)); items['kS%d' % i] = seam_and_rivets(base)
    h = A(1, 4 + i); hh, hw = h.shape[:2]; t = seam_and_rivets(slab_base(A(1, 0)))
    ch, cw = 17, 17; y0, x0 = (hh - ch) // 2, (hw - cw) // 2; t[8:8 + ch, 8:8 + cw] = h[y0:y0 + ch, x0:x0 + cw]; items['kH%d' % i] = t
    items['kF%d' % i] = fix_face(A(0, i))
def post(a, left):
    h, w = a.shape[:2]; p = a[:, 2:12] if left else a[:, w - 12:w - 2]
    p = np.concatenate([p[:20], p[26:]], 0); p = np.concatenate([p, p[-1:]], 0) if p.shape[0] < 32 else p[:32]
    return p.copy()
items['kPL'] = post(A(4, 0), True); items['kPR'] = post(A(4, 1), False)
lm = A(4, 4); ys, xs = np.nonzero((lm[:, :, 0] > 200) & (lm[:, :, 1] > 120) & (lm[:, :, 2] < 90) & (lm[:, :, 3] > 0)); y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3
items['kLamp'] = lm[y0:y1, x0:x1].copy()
if SKIN:                                              # same footprint as the shared lamp, centred on this sheet's lamp
    _w, _h = json.loads(open('data/wallkit4.js').read().split('WALLKIT4_ART = ')[1].split(';')[0])['kLamp'][2:]
    _cy, _cx = (y0 + y1) // 2, (x0 + x1) // 2; items['kLamp'] = lm[_cy - _h // 2:_cy - _h // 2 + _h, _cx - _w // 2:_cx - _w // 2 + _w].copy()
def warm(a):
    # milder than the old kit: pull the violet-grey toward the floors' grey-brown without going olive (accent colours - amber, red, cyan - are left alone)
    a = a.astype(float); mx = a[:, :, :3].max(2); mn = a[:, :, :3].min(2); grey = (mx - mn) < 48
    a[grey, 2] *= 0.94; a[grey, 1] *= 1.03; a[grey, 0] *= 1.0
    return np.clip(a, 0, 255).astype(np.uint8)
for k in items: items[k] = warm(items[k])
# colour-match the slabs to the face cap lip (same material seen from the same camera): per-channel gain so the slab mean equals the cap mean
cap = np.concatenate([items['kF%d' % i][3:10, 4:28].reshape(-1, 4) for i in range(4)], 0)[:, :3].mean(0)
# a third argument 'own' keeps the sheet's own slab colour (a kit whose cap lip is trim of another material, e.g. brass over dark steel)
for k in [] if sys.argv[3:] == ['own'] else [k for k in items if k.startswith('kS') or k.startswith('kH')]:
    a = items[k].astype(float); m = a[6:26, 6:26, :3].reshape(-1, 3).mean(0); g = cap / m; a[:, :, :3] = np.clip(a[:, :, :3] * g, 0, 255); items[k] = a.astype(np.uint8)
# pack
order = list(items); x = y = rh = 0; W = 256; rects = {}
for k in order:
    h, w = items[k].shape[:2]
    if x + w > W: x = 0; y += rh + 1; rh = 0
    rects[k] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
img = np.zeros((y + rh + 1, W, 4), np.uint8)
for k, (x, y, w, h) in rects.items(): img[y:y + h, x:x + w] = items[k]
for k in items: assert not (((items[k][:, :, 0] > 200) & (items[k][:, :, 1] < 80) & (items[k][:, :, 2] > 200) & (items[k][:, :, 3] > 0)).any()), 'magenta in ' + k
if SKIN:
    assert json.dumps(rects) in open('data/wallkit4.js').read(), 'module rectangles differ from the shared ones'
    Image.fromarray(img, 'RGBA').save(SKIN[1]); print('wrote', SKIN[1]); sys.exit()
Image.fromarray(img, 'RGBA').save('assets/expedition/wallkit4.png')
open('data/wallkit4.js', 'w').write('/* generated by tools/build_wallkit4.py: modules inside assets/expedition/wallkit4.png */\nwindow.BTK = window.BTK || {};\nBTK.WALLKIT4_ART = ' + json.dumps(rects) + ';\n')
print(len(rects), 'modules', img.shape)
# contact sheet for review
P = Image.new('RGBA', (len(items) * 36 + 4, 40), (70, 50, 80, 255))
for i, k in enumerate(order): im = Image.fromarray(items[k], 'RGBA'); P.paste(im, (i * 36 + 2, 2), im)
P.resize((P.width * 3, P.height * 3), Image.NEAREST).save('docs/expedition/art/wallkit4_modules.png')
