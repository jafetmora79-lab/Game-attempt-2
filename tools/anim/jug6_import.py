"""Juggernaut VI walk, retreat and crouch from the owner's ChatGPT sheets (green background, assets/source/jug6_*_gen.webp).
Each frame is cut out, scaled to the standing creature's size, lined up by its upper body, planted on the same ground line
and reduced to the colours of the in-game idle so it matches the other moves. Run tools/anim/grain.py afterwards."""
from PIL import Image
CW, CH = 211, 107
D = 'assets/sprites/jug6/'
idle = Image.open(D + 'idle.png').convert('RGBA').crop((0, 0, CW, CH))
IB = idle.getbbox(); IW, IH, GROUND = IB[2] - IB[0], IB[3] - IB[1], IB[3]
cols = sorted({p[:3] for p in Image.open(D + 'idle.png').convert('RGBA').getdata() if p[3] > 200})
def stats(ims):
    v = [p for im in ims for p in im.getdata() if p[3] > 200]
    m = [sum(p[i] for p in v) / len(v) for i in range(3)]
    return m, [(sum((p[i] - m[i]) ** 2 for p in v) / len(v)) ** 0.5 for i in range(3)]
IM, ISD = stats([idle])
def tone(frames):      # the generator drifts in hue from sheet to sheet: bring each sheet's colours to the standing creature's
    m, sd = stats(frames)
    lut = [[max(0, min(255, round((v - m[i]) * ISD[i] / sd[i] + IM[i]))) for v in range(256)] for i in range(3)]
    return [Image.merge('RGBA', [c.point(lut[i]) if i < 3 else c for i, c in enumerate(f.split())]) for f in frames]

def key(im):
    im = im.convert('RGBA'); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if g > 110 and g > r * 1.35 and g > b * 1.35: px[x, y] = (0, 0, 0, 0)
    return im

def cut(name, nx, ny):
    im = key(Image.open('assets/source/jug6_%s_gen.webp' % name)); w, h = im.width // nx, im.height // ny
    out = []
    for r in range(ny):
        for c in range(nx):
            f = im.crop((c * w, r * h, (c + 1) * w, (r + 1) * h)); out.append(f.crop(f.getbbox()))
    return out

def shrink(f, k):
    s = f.convert('RGBa').resize((round(f.width * k), round(f.height * k)), Image.BOX).convert('RGBA'); px = s.load(); memo = {}
    for y in range(s.height):
        for x in range(s.width):
            r, g, b, a = px[x, y]
            if a < 128: px[x, y] = (0, 0, 0, 0); continue
            q = (r, g, b)
            if q not in memo: memo[q] = min(cols, key=lambda c: (c[0] - r) ** 2 * 2 + (c[1] - g) ** 2 * 4 + (c[2] - b) ** 2 * 3)
            px[x, y] = memo[q] + (255,)
    return s

def upper(im):      # the armour and head: what should stay still while the legs move
    return {(x, y) for y in range(IB[1], IB[1] + int(IH * 0.55)) for x in range(im.width) if im.getpixel((x, y))[3]}
IU = upper(idle)

def place(f):
    y = GROUND - f.height; best = None
    for x in range(-4, CW - f.width + 5):
        c = Image.new('RGBA', (CW, CH)); c.paste(f, (x, y), f)
        n = len(upper(c) & IU)
        if best is None or n > best[0]: best = (n, c)
    return best[1]

for name, nx, ny in (('walk', 2, 4), ('retreat', 2, 4), ('crouch', 1, 3)):
    fr = cut(name, nx, ny)
    k = ((IW * IH) / (fr[0].width * fr[0].height)) ** 0.5      # frame 1 of every sheet is the standing pose
    sheet = Image.new('RGBA', (CW * len(fr), CH))
    fr = tone(fr)
    for i, f in enumerate(fr):
        sheet.paste(place(shrink(f, k)), (i * CW, 0))
    sheet.save(D + name + '.png'); print(name, len(fr), round(k, 3), [sheet.crop((i * CW, 0, (i + 1) * CW, CH)).getbbox() for i in range(len(fr))])

def gif(names, out, ms):
    frames = []
    seq = []
    for n in names:
        s = Image.open(D + n + '.png').convert('RGBA'); seq.append([s.crop((i * CW, 0, (i + 1) * CW, CH)) for i in range(s.width // CW)])
    n = len(seq[0])
    for i in range(n):
        c = Image.new('RGBA', (CW, CH * len(seq)), (58, 56, 66, 255))
        for j, q in enumerate(seq): c.alpha_composite(q[i % len(q)], (0, j * CH))
        frames.append(c.resize((c.width * 4, c.height * 4), 0).convert('RGB'))
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=ms, loop=0)

import sys
if len(sys.argv) > 1:
    gif(['walk', 'retreat'], sys.argv[1] + '/juggernaut_walk.gif', 83)
    s = Image.open(D + 'crouch.png').convert('RGBA'); f = [idle] * 4 + [s.crop((i * CW, 0, (i + 1) * CW, CH)) for i in (0, 1, 2)] + [s.crop((2 * CW, 0, 3 * CW, CH))] * 8 + [s.crop((CW, 0, 2 * CW, CH))]
    g = []
    for i in f:
        c = Image.new('RGBA', (CW, CH), (58, 56, 66, 255)); c.alpha_composite(i); g.append(c.resize((CW * 4, CH * 4), 0).convert('RGB'))
    g[0].save(sys.argv[1] + '/juggernaut_crouch.gif', save_all=True, append_images=g[1:], duration=90, loop=0)
