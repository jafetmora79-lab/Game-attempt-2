"""Procedural animation for The Leech (zero credits). One approved clean pose (assets/sprites/leech/base.png, 121x68, facing right) is warped per frame:
a travelling body wave, inchworm surge, lunge (head runs ahead of the tail), squash/stretch about the floor, tilt (head rises or sags), head scale (the mouth 'opens' as the
face pushes toward the camera), leg spread / stepping in the low band, hit flash + impact ticks. Inverse mapping with nearest-neighbour sampling keeps every pixel hard.
Writes assets/sprites/leech/<anim>.png with the SAME frame counts as before (so move tables keep working) in a bigger cell, and prints the new cell/anchor for data/creatures.js.
Run:  python -m tools.leech_rig            (writes game strips)      python -m tools.leech_rig --sheet   (contact sheet in the scratch folder, no writes)"""
import sys, math
import numpy as np
from PIL import Image
BASE = np.array(Image.open('assets/sprites/leech/base.png').convert('RGBA'))
BH, BW = BASE.shape[:2]                       # 68 x 121
CELL = (168, 104); OX, OY = 22, 28            # base placed at (OX, OY); anchor = feet centre
ANCHOR = (OX + 60, OY + BH)
TAU = 2 * math.pi
HEAD = (106.0, 36.0)

def warp(p):
    """p: dict of pose parameters (all optional). Returns an RGBA array CELL-sized."""
    W, H = CELL; gy, gx = np.mgrid[0:H, 0:W].astype(float); X = gx - OX; Y = gy - OY       # output pixel in base space
    g = lambda k, d=0.0: p.get(k, d)
    def F(bx, by):
        u = np.clip(bx / 120.0, 0, 1); v = np.clip((BH - by) / BH, 0, 1.2)
        x = bx; y = by
        # horizontal scale about the body centre, vertical about the floor
        x = 60 + (x - 60) * g('sx', 1.0); y = BH - (BH - y) * g('sy', 1.0)
        # head scale (the face pushes forward): smooth weight over the front 25 percent
        w = np.clip((u - 0.72) / 0.2, 0, 1); hs = 1 + (g('hs', 1.0) - 1) * w
        x = HEAD[0] + (x - HEAD[0]) * hs; y = (BH - (BH - HEAD[1]) * g('sy', 1.0)) + (y - (BH - (BH - HEAD[1]) * g('sy', 1.0))) * hs
        # lunge: head runs ahead of the tail
        x = x + g('lunge') * u ** 2
        # travelling waves (only lifts, and never lifts the feet: weight by height)
        wt = np.clip(v / 0.3, 0, 1)
        y = y - g('wave') * (0.5 + 0.5 * np.sin(TAU * (g('wk', 0.9) * u - g('wph')))) * wt
        x = x + g('surge') * np.sin(TAU * (g('sk', 1.0) * u - g('sph')))
        # tilt: head rises (positive) or sags (negative) about the rear third
        y = y - g('tilt') * np.clip((bx - 30) / 90.0, -0.4, 1.1) * 18
        # legs (lower band): spread outward from the centre and shuffle
        lb = np.clip((0.34 - v) / 0.34, 0, 1)
        x = x + (x - 60) * g('spread') * lb + g('step') * np.sin(TAU * (g('stph') + u * 2.2)) * lb
        x = x + g('dx'); y = y + g('dy')
        return x, y
    sx, sy = X.copy(), Y.copy()
    for _ in range(4):                                     # invert the smooth warp by fixed-point iteration
        fx, fy = F(sx, sy); sx = sx - (fx - X) * 0.9; sy = sy - (fy - Y) * 0.9
    ix = np.rint(sx).astype(int); iy = np.rint(sy).astype(int); ok = (ix >= 0) & (ix < BW) & (iy >= 0) & (iy < BH)
    out = np.zeros((H, W, 4), np.uint8); out[ok] = BASE[iy[ok], ix[ok]]
    fl = g('flash')
    if fl > 0: m = out[:, :, 3] > 0; out[m, :3] = (out[m, :3] * (1 - fl) + 255 * fl).astype(np.uint8)
    if g('ticks') > 0:                                      # small impact marks in front of the face (like the reference sheet)
        n = int(g('ticks')); fx0 = OX + 124 + g('dx'); fy0 = OY + 30
        for k in range(n):
            ang = -0.9 + k * 0.9; L = 5 + k % 2 * 2
            for s in range(L): xx = int(fx0 + 4 + s * math.cos(ang) * 1.2); yy = int(fy0 + s * math.sin(ang) * 1.2 + (k - 1) * 4)
            for s in range(L):
                xx = int(fx0 + 4 + s * math.cos(ang) * 1.2); yy = int(fy0 + s * math.sin(ang) * 1.2 + (k - 1) * 4)
                if 0 <= xx < W and 0 <= yy < H: out[yy, xx] = (255, 220, 180, 255)
    from tools.outline import outline
    return np.array(outline(Image.fromarray(out)))

ease = lambda t: t * t * (3 - 2 * t)
def seq(vals, n):                      # hold-interpolated keyframes: vals = list of (param dict) keys, spread over n frames
    out = []
    for i in range(n):
        f = i / max(1, n - 1) * (len(vals) - 1); a = int(f); b = min(len(vals) - 1, a + 1); t = ease(f - a); d = {}
        for k in set(vals[a]) | set(vals[b]): d[k] = vals[a].get(k, 0) * (1 - t) + vals[b].get(k, 0) * t
        for k in ('sx', 'sy', 'hs'):
            if k not in vals[a] and k not in vals[b]: pass
            else: d[k] = vals[a].get(k, 1) * (1 - t) + vals[b].get(k, 1) * t
        out.append(d)
    return out

def idle(n):
    return [dict(sy=1 + 0.018 * math.sin(TAU * i / n), sx=1 - 0.008 * math.sin(TAU * i / n), wave=1.0, wk=0.8, wph=i / n, surge=0.6, sph=i / n, hs=1 + 0.012 * math.sin(TAU * i / n + 1), tilt=0.05 * math.sin(TAU * i / n)) for i in range(n)]
def walk(n):
    return [dict(sx=1 + 0.05 * math.sin(TAU * i / n), sy=1 - 0.02 * math.sin(TAU * i / n), surge=3.0, sph=i / n, sk=1.0, wave=1.6, wph=-i / n, wk=1.0, step=2.6, stph=i / n, lunge=1.5 * math.sin(TAU * i / n), hs=1.015) for i in range(n)]
def crouch(n): return seq([dict(), dict(sy=0.9, sx=1.03, spread=0.08), dict(sy=0.82, sx=1.06, spread=0.14, lunge=-2)], n)
def jump(n): return seq([dict(sy=0.88, sx=1.04), dict(sy=1.1, sx=0.96, tilt=0.5, wave=1.5, wph=0.1), dict(sy=1.04, tilt=0.7, hs=1.05, spread=0.1), dict(sy=1.02, tilt=0.2, spread=0.2), dict(sy=1.06, tilt=-0.25, sx=0.98), dict(sy=0.88, sx=1.05, spread=0.1)], n)
def attack(n): return seq([dict(sy=1.04, sx=0.97, lunge=-3, tilt=0.15), dict(sy=0.95, sx=0.94, lunge=-7, hs=0.98, tilt=0.2, surge=1), dict(sy=0.92, sx=1.08, lunge=11, hs=1.12, tilt=-0.1, wave=1.5, wph=0.4), dict(sy=0.9, sx=1.12, lunge=15, hs=1.18, tilt=-0.15), dict(sy=0.94, sx=1.06, lunge=9, hs=1.1), dict(sy=0.98, sx=1.02, lunge=3, hs=1.03), dict(sy=1.0, lunge=0)], n)
def high(n): return seq([dict(sy=1.0, tilt=0.1), dict(sy=1.08, sx=0.94, lunge=-4, tilt=0.8, hs=0.98), dict(sy=1.14, sx=0.95, lunge=-1, tilt=1.35, hs=1.04, wave=1.5), dict(sy=1.1, lunge=8, tilt=1.7, hs=1.18), dict(sy=1.08, lunge=11, tilt=1.55, hs=1.2), dict(sy=1.04, lunge=4, tilt=0.9, hs=1.08), dict(sy=1.0, tilt=0.3), dict(sy=1.0)], n)
def low(n): return seq([dict(), dict(sy=0.9, sx=0.95, lunge=-5, spread=0.1), dict(sy=0.8, sx=0.94, lunge=-7, spread=0.16, tilt=-0.2), dict(sy=0.76, sx=1.04, lunge=2, spread=0.2, tilt=-0.5), dict(sy=0.74, sx=1.16, lunge=14, spread=0.25, tilt=-0.7, hs=1.12), dict(sy=0.75, sx=1.18, lunge=16, spread=0.25, tilt=-0.7, hs=1.14), dict(sy=0.78, sx=1.1, lunge=10, spread=0.2, tilt=-0.5, hs=1.08), dict(sy=0.88, sx=1.02, lunge=3, spread=0.1), dict(sy=0.96, spread=0.03)], n)
def special(n): return seq([dict(sy=1.0), dict(sy=0.9, sx=0.9, lunge=-8, spread=0.12, tilt=0.3, hs=0.96), dict(sy=0.84, sx=0.88, lunge=-11, spread=0.2, tilt=0.35, hs=0.95), dict(sy=0.82, sx=1.24, lunge=17, tilt=-0.3, hs=1.22, wave=1.8, wph=0.5), dict(sy=0.8, sx=1.26, lunge=19, tilt=-0.3, hs=1.24), dict(sy=0.84, sx=1.18, lunge=14, hs=1.16), dict(sy=0.94, sx=1.04, lunge=3, hs=1.04)], n)
def block(n): return seq([dict(sy=0.94, sx=1.02, lunge=-1), dict(sy=0.84, sx=1.06, lunge=-4, spread=0.14, hs=0.96), dict(sy=0.8, sx=1.07, lunge=-5, spread=0.18, hs=0.95, surge=1.2), dict(sy=0.8, sx=1.07, lunge=-5, spread=0.18, hs=0.95, surge=-1.2)], n)
def lowblock(n): return seq([dict(sy=0.88, sx=1.04), dict(sy=0.76, sx=1.09, lunge=-4, spread=0.2, hs=0.95), dict(sy=0.72, sx=1.1, lunge=-5, spread=0.24, hs=0.94, surge=1.2), dict(sy=0.72, sx=1.1, lunge=-5, spread=0.24, hs=0.94, surge=-1.2)], n)
def hit(n): return seq([dict(sx=0.88, sy=1.06, dx=-7, lunge=-6, tilt=-0.6, flash=0.3, hs=0.95), dict(sx=0.92, sy=1.04, dx=-5, lunge=-4, tilt=-0.5, flash=0.12), dict(sx=0.96, sy=1.02, dx=-3, lunge=-2, tilt=-0.25), dict(sx=0.99, dx=-1, surge=1.5, sph=0.1), dict(sx=1.0)], n)
def guardbreak(n): return seq([dict(sx=0.88, sy=1.05, dx=-6, lunge=-6, tilt=-0.7, flash=0.28), dict(sx=0.86, sy=0.96, dx=-10, lunge=-9, tilt=-1.0, spread=0.18, surge=2.0), dict(sx=0.9, sy=0.9, dx=-8, lunge=-7, tilt=-0.8, spread=0.2, surge=-2.0), dict(sx=0.94, sy=0.95, dx=-4, lunge=-3, tilt=-0.4, spread=0.1)], n)
def ko(n): return seq([dict(sx=0.9, sy=1.04, dx=-5, tilt=-0.5, flash=0.28), dict(sx=0.92, sy=0.96, dx=-8, tilt=-1.0, lunge=-6, spread=0.1), dict(sx=0.98, sy=0.86, dx=-9, tilt=-1.4, spread=0.2, lunge=-4), dict(sx=1.08, sy=0.7, dx=-8, tilt=-1.7, spread=0.3), dict(sx=1.14, sy=0.58, dx=-6, tilt=-1.5, spread=0.4, lunge=2), dict(sx=1.12, sy=0.62, dx=-5, tilt=-1.0, spread=0.38), dict(sx=1.16, sy=0.54, dx=-4, tilt=-0.6, spread=0.45, lunge=3), dict(sx=1.18, sy=0.5, dx=-4, tilt=-0.3, spread=0.5, lunge=4), dict(sx=1.18, sy=0.49, dx=-4, tilt=-0.2, spread=0.5, lunge=4)], n)
def victory(n): return [dict(sy=1.04 + 0.04 * math.sin(TAU * i / n), sx=0.97, tilt=0.9 + 0.7 * math.sin(TAU * i / n), lunge=3 * math.sin(TAU * i / n), hs=1.1 + 0.1 * math.sin(TAU * i / n), wave=2.2, wph=i / n, wk=1.0, surge=1.2, sph=i / n) for i in range(n)]

ANIMS = {'idle': idle(16), 'walk': walk(8), 'crouch': crouch(3), 'jump': jump(6), 'attack': attack(7), 'high': high(7), 'low': low(9), 'special1': special(7), 'block': block(4),
         'lowblock': lowblock(4), 'hit': hit(5), 'guardbreak': guardbreak(4), 'ko': ko(9), 'victory': victory(16)}

if __name__ == '__main__':
    sheet = '--sheet' in sys.argv; frames = {a: [warp(p) for p in ps] for a, ps in ANIMS.items()}
    rest = warp({}); assert (rest[OY:OY + BH, OX:OX + BW][..., 3] == BASE[..., 3]).all(), 'rest pose silhouette must equal the approved sprite'
    if sheet:
        order = ['attack', 'high', 'low', 'special1', 'block', 'hit', 'ko', 'walk']; Wc, Hc = CELL; mx = max(len(frames[a]) for a in order)
        out = Image.new('RGBA', (mx * Wc, len(order) * Hc), (40, 30, 40, 255))
        for r, a in enumerate(order):
            for i, f in enumerate(frames[a]): out.alpha_composite(Image.fromarray(f), (i * Wc, r * Hc))
        out.save(sys.argv[sys.argv.index('--sheet') + 1] if len(sys.argv) > sys.argv.index('--sheet') + 1 else 'leech_sheet.png'); print('sheet written')
    else:
        for a, fs in frames.items():
            strip = Image.new('RGBA', (CELL[0] * len(fs), CELL[1]), (0, 0, 0, 0))
            for i, f in enumerate(fs): strip.paste(Image.fromarray(f), (i * CELL[0], 0))
            strip.save('assets/sprites/leech/%s.png' % a)
        print('cell', list(CELL), 'anchor', list(ANCHOR))
