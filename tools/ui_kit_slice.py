#!/usr/bin/env python3
"""Cuts the generated UI kit sheets (assets/source/ui_kit/*.webp, flat magenta background) into the game's UI textures.
   Strict matting: magenta is removed, the rim is eroded and recoloured so no pink halo survives, alpha is hard (pixel art).
   Run:  python3 tools/ui_kit_slice.py     Writes assets/ui/{panel,button*,icons_kit}.png and assets/ui/icons_kit.json"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = ROOT + '/assets/source/ui_kit/'; OUT = ROOT + '/assets/ui/'
OUTLINE = np.array([30, 18, 20])

def load(name):
    a = np.array(Image.open(SRC + name).convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 130) & (b > 130) & (r - g > 60) & (b - g > 60)
    lab, n = ndi.label(ndi.binary_dilation(~bg, iterations=5)); return a, bg, ndi.find_objects(lab)

def cut(a, bg, box, scale, size=None, alpha_min=110, safe=False):
    x0, y0, x1, y1 = box; pad = 3
    sub = np.pad(a[y0:y1, x0:x1].copy(), ((pad, pad), (pad, pad), (0, 0)), mode='edge'); m = np.pad(bg[y0:y1, x0:x1], pad, constant_values=True)
    er = ndi.binary_erosion(~m, iterations=3 if safe else 2)
    near = ndi.binary_dilation(~er, iterations=7) & er; tint = (sub[..., 0] - sub[..., 1] > 25) & (sub[..., 2] - sub[..., 1] > 20)
    if not safe: sub[near & tint] = OUTLINE
    rim = ndi.binary_dilation(~er, iterations=4) & er
    if not safe: sub[..., 2] = np.where(rim, np.minimum(sub[..., 2], np.maximum(sub[..., 1] + 10, sub[..., 0] * 0.55)), sub[..., 2])
    rgba = np.dstack([np.clip(sub, 0, 255), er * 255]).astype(np.uint8); c = Image.fromarray(rgba, 'RGBA')
    w, h = size if size else (max(1, round(c.width * scale)), max(1, round(c.height * scale)))
    arr = np.array(c).astype(np.float32); pm = arr.copy(); pm[..., :3] *= arr[..., 3:] / 255
    ch = [np.array(Image.fromarray(pm[..., i], 'F').resize((w, h), Image.BOX)) for i in range(4)]
    o = np.dstack(ch); al = o[..., 3:] / 255; o[..., :3] = np.where(al > 0.05, o[..., :3] / np.maximum(al, 0.05), 0); o[..., 3] = np.where(o[..., 3] < alpha_min, 0, 255)
    return Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA')

def bbox(o): y, x = o; return (x.start, y.start, x.stop, y.stop)
def trim(im):
    bb = im.getbbox(); return im.crop(bb) if bb else im

# ---- frames: the large panel is the 9-slice (6 px border) used by every menu
a, bg, objs = load('kit_frames.webp'); big = max(objs, key=lambda o: (o[0].stop - o[0].start) * (o[1].stop - o[1].start))
cut(a, bg, bbox(big), 0.09).save(OUT + 'panel.png')
# ---- controls: buttons (row 1 secondary: normal, hover, pressed, disabled; row 2 primary) at 18 px tall; 9-slice with 6 px corners
a, bg, objs = load('kit_controls.webp'); bs = sorted([o for o in objs if 300 < (o[1].stop - o[1].start) < 400 and 80 < (o[0].stop - o[0].start) < 140], key=lambda o: (o[0].start // 100, o[1].start))
row1 = sorted([o for o in bs if o[0].start < 140], key=lambda o: o[1].start); row2 = sorted([o for o in bs if o[0].start >= 140], key=lambda o: o[1].start)
names1 = ['button', 'button_sel', 'button_dn', 'button_dis']; names2 = ['button_pri', 'button_prihov', 'button_pridn', 'button_pridis']
for nm, o in zip(names1, row1): trim(cut(a, bg, bbox(o), 0, size=(64, 18))).save(OUT + nm + '.png')
for nm, o in zip(names2, row2): trim(cut(a, bg, bbox(o), 0, size=(64, 18))).save(OUT + nm + '.png')
# ---- icons: 32 px cells; the game scales them down when it draws
a, bg, objs = load('kit_icons.webp'); ic = [o for o in objs if (o[1].stop - o[1].start) * (o[0].stop - o[0].start) > 6000]
rows = [sorted([o for o in ic if lo <= o[0].start < hi], key=lambda o: o[1].start) for lo, hi in ((0, 350), (350, 640), (640, 9999))]
ORDER = [['biomass', 'muscle', 'bone', 'neural', 'rare', 'scrap'], ['heart', 'claws', 'shield', 'bolt', 'spore', 'flame', 'coin', 'lock', 'check', 'cross'], ['drone', 'battery', 'crate', 'hull', 'scanner', 'arm', 'coil', 'mail', 'warning', 'skull', 'star', 'dna']]
cells = []; meta = {}
for r, names in zip(rows, ORDER):
    assert len(r) == len(names), (len(r), len(names))
    for nm, o in zip(names, r):
        x0, y0, x1, y1 = bbox(o); s = 30 / max(x1 - x0, y1 - y0); t = cut(a, bg, (x0, y0, x1, y1), s, alpha_min=90, safe=(nm == 'neural')); cells.append((nm, t))
cols = 8; rowsn = (len(cells) + cols - 1) // cols; at = Image.new('RGBA', (cols * 32, rowsn * 32), (0, 0, 0, 0))
for i, (nm, t) in enumerate(cells):
    cx, cy = (i % cols) * 32, (i // cols) * 32; at.alpha_composite(t, (cx + (32 - t.width) // 2, cy + (32 - t.height) // 2)); meta[nm] = i
at.save(OUT + 'icons_kit.png', optimize=True); json.dump(meta, open(OUT + 'icons_kit.json', 'w'))
print('ok', {k: v for k, v in list(meta.items())[:4]}, len(meta))
