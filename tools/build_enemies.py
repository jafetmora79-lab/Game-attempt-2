"""Training-creature sheets: PixelLab frames (assets/source/pixellab/<c>) + base -> assets/enemies/<c>_<anim>.png strips and data/enemies_atlas.js.
Cleaning: only isolated pure-white AI specks are removed (never dark/brown/gray). Shellback defend/death are procedural pixel-row edits of its own frames.
python tools/build_enemies.py"""
import os, glob, json
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = os.path.join(ROOT, 'assets/source/pixellab'); OUT = os.path.join(ROOT, 'assets/enemies'); os.makedirs(OUT, exist_ok=True)
def load(c, n): return [Image.open(f).convert('RGBA') for f in sorted(glob.glob(f'{SRC}/{c}/{n}_[0-9].png'))]
def base(c, size):
    b = Image.open(f'{ROOT}/assets/sprites/{c}/base.png').convert('RGBA'); cv = Image.new('RGBA', size, (0, 0, 0, 0)); cv.alpha_composite(b, ((size[0] - b.width) // 2, size[1] - b.height - 6)); return cv
def despeckle(im):
    a = np.array(im); rgb = a[..., :3].astype(int); white = (rgb.min(axis=2) >= 232) & ((rgb.max(axis=2) - rgb.min(axis=2)) < 22) & (a[..., 3] > 0)
    a[white] = 0; return Image.fromarray(a)
def hard(im): a = np.array(im); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); a[a[..., 3] == 0] = 0; return Image.fromarray(a)
def shift(im, dx, dy): o = Image.new('RGBA', im.size, (0, 0, 0, 0)); o.alpha_composite(im, (dx, dy)); return o
def squash(im, keep_rows, pivot):
    """lower the shell by dropping pixel rows between the shell and the ground (legs hidden), keeping the bottom row anchored"""
    a = np.array(im); ys = np.where(a[..., 3].any(axis=1))[0]; top, bot = ys[0], ys[-1]; h = bot - top + 1
    nh = max(8, int(round(h * keep_rows))); idx = np.linspace(0, h - 1, nh).round().astype(int); o = np.zeros_like(a); body = a[top:bot + 1][idx]; o[bot - nh + 1:bot + 1] = body; return Image.fromarray(o)
def hide_legs(im, amount):
    """erase the lower `amount` fraction of the body below the shell edge (legs and mouth tuck in); the shell itself stays"""
    a = np.array(im); ys = np.where(a[..., 3].any(axis=1))[0]; top, bot = ys[0], ys[-1]; cut = int(bot - (bot - top) * amount); o = a.copy(); o[cut:, :, 3] = 0; return Image.fromarray(o)
def clean_all(c, size):
    return size
anims = {}; cells = {}
def put(c, name, frames, loop=True, fps=8): anims.setdefault(c, {})[name] = {'frames': [hard(despeckle(f)) for f in frames], 'loop': loop, 'fps': fps}
# ---- crawler
put('crawler', 'idle', load('crawler', 'idle_loop')[:8], True, 6); put('crawler', 'move', load('crawler', 'crawl')[:8], True, 9)
put('crawler', 'attack', load('crawler', 'attack')[:8], False, 12); put('crawler', 'death', load('crawler', 'death')[:9], False, 9)
# ---- shellback
sb = load('shellback', 'idle_loop')[:8]; put('shellback', 'idle', sb, True, 5); put('shellback', 'move', load('shellback', 'move')[:8], True, 7)
put('shellback', 'attack', load('shellback', 'attack2')[:9], False, 11)
d0 = load('shellback', 'idle_loop')[0]; df = []
for h in [0, 0.08, 0.16, 0.24, 0.30, 0.34]:
    if not h: df.append(d0); continue
    a = np.array(d0); ys = np.where(a[..., 3].any(axis=1))[0]; top, bot = ys[0], ys[-1]; cut = int(bot - (bot - top) * h); rows = bot - cut + 1; o = a.copy(); o[cut:, :, 3] = 0; o[cut:] = 0
    df.append(shift(Image.fromarray(o), 0, rows - 1))
put('shellback', 'defend', df, False, 12)
ded = []; sk = d0
for i in range(9):
    t = i / 8; f = shift(d0, [0, 1, -1, 1, 0, 0, 0, 0, 0][i], 0)
    if i >= 3: f = f.transpose(Image.FLIP_TOP_BOTTOM) if i >= 5 else shift(f, 0, 1)
    ded.append(f)
# keep the flipped carcass resting on the ground line
fixed = []
for f in ded:
    a = np.array(f); ys = np.where(a[..., 3].any(axis=1))[0]; bot = ys[-1]; gb = np.array(d0); gy = np.where(gb[..., 3].any(axis=1))[0][-1]; fixed.append(shift(f, 0, int(gy - bot)))
put('shellback', 'death', fixed, False, 8)
# ---- skitter
put('skitter', 'idle', load('skitter', 'idle_loop')[:8], True, 6); put('skitter', 'move', load('skitter', 'move')[:8], True, 12)
dk = load('skitter', 'death'); lp = load('skitter', 'leap')
put('skitter', 'tele', [dk[1], dk[2], dk[3]], False, 14)             # crouched, legs coiled (telegraph)
put('skitter', 'leap', [load('skitter', 'move')[3], load('skitter', 'move')[4]], False, 8)   # stretched airborne poses (engine draws the arc)
put('skitter', 'death', dk[:9], False, 9)
meta = {}
for c, A in anims.items():
    bb = [Image.fromarray(np.array(f)).getbbox() for a in A.values() for f in a['frames']]; x0 = min(b[0] for b in bb); y0 = min(b[1] for b in bb); x1 = max(b[2] for b in bb); y1 = max(b[3] for b in bb)
    W, H = x1 - x0, y1 - y0; meta[c] = {'cell': [W, H], 'anims': {}}
    for n, a in A.items():
        sheet = Image.new('RGBA', (W * len(a['frames']), H), (0, 0, 0, 0))
        for i, f in enumerate(a['frames']): sheet.alpha_composite(f.crop((x0, y0, x1, y1)), (i * W, 0))
        sheet.save(f'{OUT}/{c}_{n}.png'); meta[c]['anims'][n] = {'n': len(a['frames']), 'loop': a['loop'], 'fps': a['fps']}
    print(c, W, H, {n: len(a['frames']) for n, a in A.items()})
open(os.path.join(ROOT, 'data/enemies_atlas.js'), 'w').write('/* generated by tools/build_enemies.py */\nwindow.BTK = window.BTK || {};\nBTK.enemyAtlas = ' + json.dumps(meta) + ';\n')
