"""Builds the 1200x270 world arena (2.5 screens): the same generator, run at ARENA_W=1200 with the centre pillar at x=600, then a few props from the
left bay are carried (shifted, not mirrored) onto the right bay with ordered-dither feathered edges so there is no hard seam.
python tools/arena/build_world.py  ->  assets/arena/world/{1..7}.png + composite.png      (no credits, no generators)"""
import os, sys
os.environ['ARENA_W'] = '1200'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layers import *
from layers3 import wall, structures, crowd, fences, floor, foreground, light
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def carry(L, x0, x1, dx, feather=14):
    box = L.im.crop((x0, 0, x1, H)); src = box.load(); w = x1 - x0; tgt = L.im.load()
    for y in range(H):
        for x in range(w):
            a = src[x, y]
            if a[3] == 0: continue
            e = min(x, w - 1 - x)
            if e < feather and (e + 1) / feather * 16 <= BAYER[y % 4][(x + dx) % 4] + 0.5: continue
            tgt[x0 + dx + x, y] = a
Ls = [f() for f in [wall, structures, crowd, fences, floor, foreground, light]]
carry(Ls[1], 24, 200, 880); carry(Ls[6], 30, 230, 830); carry(Ls[4], 20, 200, 900)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'arena', 'world') + os.sep; os.makedirs(out, exist_ok=True)
comp = Image.new('RGBA', (W, H), (0, 0, 0, 255))
for i, L in enumerate(Ls): L.im.save(out + f'{i+1}.png'); comp.alpha_composite(L.im)
comp.save(out + 'composite.png'); print('world', W, 'x', H)
