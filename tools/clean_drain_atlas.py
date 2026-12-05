"""Peels the baked dark-brown cut-out halo (the remains of the source sheet's backdrop) from the Drainage Works atlas sprites, so props sit on the wall without a visible crop box.
Run once on the ORIGINAL assets/drain/atlas.png (git history has it). Only sprites that already have some transparency are touched; tile-like names are skipped."""
import re, json, sys
from PIL import Image
SKIP = ('wall_', 'floor', 'terrain', 'tile')
s = open('data/drain_atlas.js').read(); names = json.loads(re.search(r'"names": (\{.*?\})(,|\})', s, re.S).group(1))
A = Image.open('assets/drain/atlas.png').convert('RGBA'); px = A.load()
lum = lambda p: 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
tot = 0
for n, (x0, y0, w, h) in names.items():
    if n.startswith(SKIP) or not any(px[x0 + x, y0 + y][3] == 0 for y in range(h) for x in range(w)): continue
    def opq(x, y): return 0 <= x < w and 0 <= y < h and px[x0 + x, y0 + y][3] != 0
    for layer in range(5):
        kill = [(x0 + x, y0 + y) for y in range(h) for x in range(w) if opq(x, y) and not all(opq(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) and 28 <= lum(px[x0 + x, y0 + y]) <= 95 and max(px[x0 + x, y0 + y][:3]) - min(px[x0 + x, y0 + y][:3]) <= 42]
        for q in kill: px[q] = (0, 0, 0, 0)
        tot += len(kill)
        if not kill: break
    iso = [(x0 + x, y0 + y) for y in range(h) for x in range(w) if opq(x, y) and sum(opq(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) <= 1]
    for q in iso: px[q] = (0, 0, 0, 0)
    tot += len(iso)
print('removed', tot); A.save('assets/drain/atlas.png')

# ---- hanging lamps: the source art carried a tan rectangular glow backdrop. Keep only the lamp silhouette (hand-fitted shapes), everything else transparent.
def lamp_masks():
    import math
    M = {}
    def shape(w, h, f): return [[1 if f(x, y) else 0 for x in range(w)] for y in range(h)]
    cx = lambda w: (w - 1) / 2
    def amber(w, h, stem_end, cap_end, hw_top, hw_bot):
        c = cx(w)
        def f(x, y):
            dx = abs(x - c)
            if y < stem_end: return dx <= 1.2
            if y < cap_end: k = (y - stem_end) / max(1, cap_end - stem_end); return dx <= 2 + (hw_top - 2) * k
            t = (y - cap_end) / max(1, h - 1 - cap_end); r = hw_bot * (1 - 0.0) ; edge = hw_bot * math.sqrt(max(0, 1 - max(0, (t - 0.55) / 0.45) ** 2)); return dx <= edge
        return shape(w, h, f)
    M['lamp_amber_a'] = amber(19, 38, 10, 20, 8.2, 9.3); M['lamp_amber_b'] = amber(20, 34, 8, 17, 8.2, 8.6)
    def red(w, h):
        c = cx(w)
        def f(x, y):
            dx = abs(x - c)
            if y < 4: return True
            if y < 12: return dx <= 1.2
            if y < 16: return dx <= 3
            if y < 34: return dx <= 7.2
            t = (y - 34) / max(1, h - 35); return dx <= 7.2 * (1 - 0.55 * t)
        return shape(w, h, f)
    M['lamp_red'] = red(19, 43); return M
A = Image.open('assets/drain/atlas.png').convert('RGBA'); px = A.load()
for n, mk in lamp_masks().items():
    x0, y0, w, h = names[n]
    for y in range(h):
        for x in range(w):
            if not mk[y][x]: px[x0 + x, y0 + y] = (0, 0, 0, 0)
A.save('assets/drain/atlas.png'); print('lamps masked')
