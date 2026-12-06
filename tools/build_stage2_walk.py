"""Stage II walk: rigid leg-cutout animation. The idle body is split into a body and six legs; each leg swings about its own hip (nearest-neighbour rotation of the whole piece, so lengths and shapes never change),
diagonal legs in opposition, with a small lift on the swing and a body bob on each footfall. Replaces the painted walk sheet (kept in assets/source/stage2_walk_painted.png).
 python tools/build_stage2_walk.py"""
import math
from PIL import Image
CW, CH, N = 155, 98, 12
base = Image.open('assets/sprites/stage2/idle.png').convert('RGBA').crop((0, 0, CW, CH))
# region (x0,y0,x1,y1), hip pivot, gait set, side sign
LEGS = {'UL': ((56, 34, 79, 56), (79, 45), 0, -1), 'LL': ((56, 56, 82, 80), (82, 58), 1, -1), 'UR': ((106, 34, 126, 56), (106, 45), 1, 1),
        'LR': ((103, 56, 126, 80), (102, 58), 0, 1), 'ML': ((83, 61, 93, 80), (88, 60), 1, -1), 'MR': ((93, 59, 102, 72), (98, 59), 0, 1)}
body = base.copy(); pieces = {}
for k, (reg, piv, st, sg) in LEGS.items():
    m = Image.new('L', (CW, CH), 0); m.paste(255, reg); p = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); p.paste(base, (0, 0), m); pieces[k] = p; body.paste(Image.new('RGBA', (CW, CH), (0, 0, 0, 0)), (0, 0), m)
def despeckle(im):
    px = im.load(); out = im.copy(); po = out.load()
    for y in range(1, CH - 1):
        for x in range(1, CW - 1):
            if px[x, y][3] and not any(px[x + dx, y + dy][3] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy): po[x, y] = (0, 0, 0, 0)
    return out
def frame(i, amp=14):
    ph = 2 * math.pi * i / N; out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); dy = -round(abs(math.sin(ph)))
    out.alpha_composite(body, (0, dy))
    for k, (reg, piv, st, sg) in LEGS.items():
        a = ph + (math.pi if st else 0); out.alpha_composite(pieces[k].rotate(amp * math.sin(a) * sg, resample=Image.NEAREST, center=piv), (0, -round(max(0, math.cos(a)) * 2) + dy))
    return despeckle(out)
sheet = Image.new('RGBA', (CW * N, CH), (0, 0, 0, 0))
for i in range(N): sheet.paste(frame(i), (i * CW, 0))
sheet.save('assets/sprites/stage2/walk.png'); print('stage2 walk written', sheet.size)
