"""Compose the PixelLab environment art into game assets (nearest-neighbour only, no scaling, no new generation).
 - assets/arena/world/1.png : 1200x270 fight background (three PixelLab panels); layers 2-5 blanked, 6-7 kept
 - assets/lab/lab_bg.png    : 480x270 laboratory with PixelLab wall + equipment (positions printed for labui.js)"""
from PIL import Image
import numpy as np, json
E_ = 'assets/source/pixellab/env/'
def pad(im, w, h): c = Image.new('RGBA', (w, h)); c.paste(im, (0, 0)); [c.paste(im.crop((0, im.height - 1, im.width, im.height)), (0, y)) for y in range(im.height, h)]; return c
# ---- arena
a = Image.new('RGBA', (1200, 270))
for i in range(3): a.paste(pad(Image.open(E_ + f'arenaP_{i}.png').convert('RGBA'), 400, 270), (i * 400, 0))
a.putalpha(255); a.save('assets/arena/world/1.png')
import os
if not os.path.exists('assets/arena/world/orig'): os.makedirs('assets/arena/world/orig'); [Image.open(f'assets/arena/world/{n}.png').save(f'assets/arena/world/orig/{n}.png') for n in (2, 3, 4, 5, 6)]
for n in (2, 3, 4, 5, 6): Image.new('RGBA', (1200, 270)).save(f'assets/arena/world/{n}.png')
# ---- lab
def bbox(im): return im.crop(im.getbbox())
wall = Image.open(E_ + 'labwall_2.png').convert('RGBA'); W = Image.new('RGBA', (480, 270))
W.paste(wall, (40, 0)); W.paste(wall.crop((0, 0, 40, 268)).transpose(Image.FLIP_LEFT_RIGHT), (0, 0)); W.paste(wall.crop((360, 0, 400, 268)).transpose(Image.FLIP_LEFT_RIGHT), (440, 0))
W.paste(W.crop((0, 267, 480, 268)), (0, 268)); W.paste(W.crop((0, 267, 480, 268)), (0, 269))
FLOOR = 216; pos = {}
def put(name, f, x, right=False, nudge=0):
    o = bbox(Image.open(E_ + f + '.png').convert('RGBA')); x0 = x - o.width if right else x; y0 = FLOOR - o.height + nudge
    sh = Image.new('RGBA', (o.width + 8, 5)); sh.paste((0, 0, 0, 110), (0, 0, sh.width, 5)); W.alpha_composite(sh, (x0 - 4, FLOOR - 3)); W.alpha_composite(o, (x0, y0)); pos[name] = [x0, y0, o.width, o.height]
put('analyzer', 'analyzer_1', 2); put('medical', 'medical_1', 92); put('generator', 'gen_1', 296); put('terminal', 'terminal_1', 478, True)
# tank: nine-slice nearest stretch of the PixelLab tank to 158x186
t = bbox(Image.open(E_ + 'tank_2.png').convert('RGBA')); tw, th = t.size; L, R, T, Bm = 14, 14, 24, 30; TW, TH = 146, 186
def stretch(im, size, l, r, tp, b):
    w, h = im.size; out = Image.new('RGBA', size); xs = [(0, l, 0, l), (l, w - r, l, size[0] - r), (w - r, w, size[0] - r, size[0])]; ys = [(0, tp, 0, tp), (tp, h - b, tp, size[1] - b), (h - b, h, size[1] - b, size[1])]
    for sx0, sx1, dx0, dx1 in xs:
        for sy0, sy1, dy0, dy1 in ys:
            p = im.crop((sx0, sy0, sx1, sy1)); out.paste(p.resize((dx1 - dx0, dy1 - dy0), Image.NEAREST), (dx0, dy0))
    return out
tank = stretch(t, (TW, TH), L, R, T, Bm); tx, ty = 146, FLOOR - TH + 2; sh = Image.new('RGBA', (TW + 12, 5)); sh.paste((0, 0, 0, 120), (0, 0, TW + 12, 5)); W.alpha_composite(sh, (tx - 6, FLOOR - 3)); W.alpha_composite(tank, (tx, ty))
pos['tank'] = [tx, ty, TW, TH, L, T, R, Bm]
W.putalpha(255); W.save('assets/lab/lab_bg.png'); json.dump(pos, open('assets/lab/lab_pos.json', 'w')); print(pos)

# ---- lab v2 (from the user's concept art as layout guide; see tools/concept_guides.py): final composite replaces the earlier assembly
import shutil; shutil.copy(E_ + 'labC_join.png', 'assets/lab/lab_bg.png')

# ---- arena v2: chained PixelLab world from the user's concept (tools/arena_chain.py), colour-matched across its width
a2 = Image.new('RGBA', (1200, 270)); a2.paste(Image.open(E_ + 'arenaE_graded.png').convert('RGBA'), (0, 0)); a2.paste(a2.crop((0, 267, 1200, 268)), (0, 268)); a2.paste(a2.crop((0, 267, 1200, 268)), (0, 269)); a2.putalpha(255); a2.save('assets/arena/world/1.png')
