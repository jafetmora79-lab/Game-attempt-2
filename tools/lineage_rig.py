"""Articulated cut-out rig for the lineage forms: parts are cut from the approved exact sprite (no redrawing, no credits) and moved with whole-pixel translation and
nearest-neighbour rotation about a pivot. Anatomy therefore never changes between frames. Part regions are polygons in the exact sprite's pixel coordinates.
 python tools/lineage_rig.py   -> docs/jug_attack_rig.png (contact sheet for review)"""
import math
import numpy as np
from PIL import Image, ImageDraw
PARTS = {
    'jug3': dict(
        # name: (polygon, pivot)  pivots sit where the limb joins the body
        L_BIG=([(0, 28), (28, 28), (28, 49), (19, 49), (19, 73), (0, 73)], (27, 42)),
        L_LOW=([(19, 48), (32, 48), (32, 73), (19, 73)], (27, 50)),
        L_TOP=([(15, 4), (31, 4), (31, 24), (23, 34), (15, 34)], (29, 30)),
        R_BIG=([(70, 18), (97, 18), (97, 74), (80, 74), (80, 45), (70, 45)], (71, 38)),
        R_LOW=([(55, 48), (71, 48), (71, 74), (55, 74)], (60, 50))),
    'nm3': dict(
        L_LOW=([(17, 40), (34, 40), (34, 78), (17, 78)], (31, 44)),
        L_BIG=([(0, 18), (31, 18), (31, 43), (18, 43), (18, 64), (0, 64)], (32, 38)),
        R_LOW=([(70, 31), (81, 31), (88, 46), (88, 76), (80, 76), (70, 50)], (72, 38)),
        R_BIG=([(62, 8), (95, 8), (95, 50), (88, 50), (80, 30), (62, 36)], (66, 26)))}
def cut(base, poly):
    m = Image.new('L', base.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); a = np.array(base); k = np.array(m) > 0
    part = a.copy(); part[~k] = 0; rest = a.copy(); rest[k] = 0; return Image.fromarray(part, 'RGBA'), Image.fromarray(rest, 'RGBA')
def rot(part, deg, pivot):
    """clockwise (screen) rotation in degrees about pivot, nearest neighbour"""
    return part.rotate(-deg, resample=Image.NEAREST, center=pivot) if deg else part
def shift(im, dx, dy):
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.alpha_composite(im, (dx, dy)); return out
def squash(im, k, feet):
    """remove k pixel rows from the upper-middle of the body, feet row stays planted (rowdrop-style)"""
    if k <= 0: return im
    a = np.asarray(im); ys = np.where(a[:, :, 3].any(1))[0]; t, b = ys.min(), ys.max(); drop = set(np.linspace(t + (b - t) * .15, b - (b - t) * .2, k).astype(int)); keep = [y for y in range(im.height) if y not in drop]
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.paste(Image.fromarray(a[keep], 'RGBA'), (0, im.height - len(keep))); return out
def pose(canvas, off, parts, spec):
    """spec: dict part -> degrees; 'body' -> (dx, dy, squashRows). Parts are cut from a copy of the sprite placed at `off` inside the canvas."""
    base = Image.new('RGBA', canvas.size, (0, 0, 0, 0)); base.alpha_composite(canvas)
    pieces = {}; rest = base
    for name, (poly, pv) in parts.items():
        P = [(x + off[0], y + off[1]) for x, y in poly]; part, rest = cut(rest, P); pieces[name] = (part, (pv[0] + off[0], pv[1] + off[1]))
    dx, dy, sq = spec.get('body', (0, 0, 0)); out = Image.new('RGBA', canvas.size, (0, 0, 0, 0)); out.alpha_composite(rest)
    for name, (part, pv) in pieces.items(): out.alpha_composite(rot(part, spec.get(name, 0), pv))
    out = squash(out, sq, 0); return shift(out, dx, dy)
# attack facing west (native): the near (left) big claw tucks, then swings out and down; the far claw and lower claws counter-balance
ATTACK = [dict(),
          dict(body=(1, 0, 1), L_BIG=16, R_BIG=-3),
          dict(body=(2, 0, 2), L_BIG=40, R_BIG=-6, L_LOW=-6),
          dict(body=(2, 0, 2), L_BIG=52, R_BIG=-8, L_LOW=-8),
          dict(body=(-2, 0, 1), L_BIG=14, R_BIG=-4, L_LOW=6),
          dict(body=(-5, 1, 0), L_BIG=-16, R_BIG=-4, L_LOW=12, R_LOW=-6),
          dict(body=(-5, 1, 0), L_BIG=-18, R_BIG=-4, L_LOW=12, R_LOW=-6),
          dict(body=(-3, 0, 1), L_BIG=-6, R_BIG=-2, L_LOW=6),
          dict(body=(-1, 0, 0), L_BIG=-2)]
def despeckle(im, minn=2):
    """drop opaque pixels with fewer than `minn` opaque 4-neighbours (cut-seam dust); body pixels always have more"""
    a = np.array(im); o = a[:, :, 3] > 0; n = np.zeros(o.shape, int); n[1:] += o[:-1]; n[:-1] += o[1:]; n[:, 1:] += o[:, :-1]; n[:, :-1] += o[:, 1:]; a[o & (n < minn)] = 0; return Image.fromarray(a, 'RGBA')

MOVES_NM = {
    # quick double slash: the near blade tucks and whips out, the lower blade follows
    'attack': [dict(), dict(body=(1, 0, 1), L_BIG=-18, R_BIG=-4), dict(body=(2, 0, 2), L_BIG=-30, L_LOW=-8, R_BIG=-8), dict(body=(-3, 0, 1), L_BIG=34, L_LOW=14, R_BIG=-6), dict(body=(-5, 1, 0), L_BIG=42, L_LOW=18, R_BIG=-8, R_LOW=-6),
               dict(body=(-3, 0, 1), L_BIG=16, L_LOW=8), dict(body=(-1, 0, 0), L_BIG=4)],
    # both upper blades snap up and cut down
    'high': [dict(), dict(body=(0, 0, 1), L_BIG=20, R_BIG=-20), dict(body=(1, 0, 2), L_BIG=48, R_BIG=-44), dict(body=(-3, 0, 1), L_BIG=10, R_BIG=-8, L_LOW=6), dict(body=(-4, 1, 0), L_BIG=-14, R_BIG=14, L_LOW=10, R_LOW=-6),
             dict(body=(-4, 1, 0), L_BIG=-16, R_BIG=16, L_LOW=10, R_LOW=-6), dict(body=(-1, 0, 1), L_BIG=-4, R_BIG=4)],
    # crouching sweep with the lower blades
    'low': [dict(), dict(body=(1, 0, 3), L_LOW=-14), dict(body=(2, 1, 6), L_LOW=-24, L_BIG=-10), dict(body=(-3, 1, 5), L_LOW=34, L_BIG=8), dict(body=(-5, 1, 4), L_LOW=56, L_BIG=14, R_LOW=-10),
            dict(body=(-5, 1, 4), L_LOW=58, L_BIG=14, R_LOW=-10), dict(body=(-2, 0, 2), L_LOW=24)],
    'hit': [dict(body=(2, 0, 1), L_BIG=8, R_BIG=-8), dict(body=(4, 0, 2), L_BIG=16, R_BIG=-16, L_LOW=8, R_LOW=-8), dict(body=(3, 0, 1), L_BIG=8, R_BIG=-8), dict()],
    'block': [dict(body=(0, 0, 1), L_BIG=-14, R_BIG=14), dict(body=(0, 0, 2), L_BIG=-34, R_BIG=34, L_LOW=-10, R_LOW=10), dict(body=(0, 0, 2), L_BIG=-38, R_BIG=38, L_LOW=-10, R_LOW=10)]}
MOVES = {'jug3': {
    'attack': ATTACK,
    # both big claws rise over the body, then crash down together
    'high': [dict(), dict(body=(0, 0, 1), L_BIG=18, R_BIG=-18), dict(body=(1, 0, 2), L_BIG=45, R_BIG=-45, L_TOP=0), dict(body=(1, 0, 3), L_BIG=62, R_BIG=-62), dict(body=(-2, 0, 1), L_BIG=20, R_BIG=-20),
             dict(body=(-4, 1, 0), L_BIG=-14, R_BIG=14, L_LOW=8, R_LOW=-8), dict(body=(-4, 1, 0), L_BIG=-16, R_BIG=16, L_LOW=8, R_LOW=-8), dict(body=(-2, 0, 1), L_BIG=-6, R_BIG=6)],
    # the body drops and the near claws sweep out along the floor
    'low': [dict(), dict(body=(1, 0, 3), L_BIG=-12, L_LOW=-10), dict(body=(2, 1, 6), L_BIG=-24, L_LOW=-18, R_BIG=-6), dict(body=(2, 1, 6), L_BIG=-26, L_LOW=-20, R_BIG=-6), dict(body=(-2, 1, 5), L_BIG=14, L_LOW=22),
            dict(body=(-4, 1, 4), L_BIG=30, L_LOW=34, R_LOW=-6), dict(body=(-4, 1, 4), L_BIG=32, L_LOW=36, R_LOW=-6), dict(body=(-2, 0, 2), L_BIG=14, L_LOW=14)],
    'hit': [dict(body=(2, 0, 1), L_BIG=8, R_BIG=-8), dict(body=(4, 0, 2), L_BIG=14, R_BIG=-14, L_LOW=6, R_LOW=-6), dict(body=(3, 0, 1), L_BIG=8, R_BIG=-8), dict()],
    # both big claws fold in front of the body
    'block': [dict(body=(0, 0, 1), L_BIG=-16, R_BIG=16), dict(body=(0, 0, 2), L_BIG=-34, R_BIG=34, L_LOW=-6, R_LOW=6), dict(body=(0, 0, 2), L_BIG=-38, R_BIG=38, L_LOW=-6, R_LOW=6)]}}
MOVES['nm3'] = MOVES_NM

import math as _m
def _walk(amp, claw, n=8, bob=1):
    out = []
    for i in range(n):
        t = 2 * _m.pi * i / n; s_ = _m.sin(t); out.append(dict(body=(0, 0, bob if i % 4 in (1, 2) else 0), L_LOW=round(amp * s_), R_LOW=round(-amp * s_), L_BIG=round(claw * -s_), R_BIG=round(claw * s_)))
    return out
EXTRA = {
 'jug3': {
  'walk': _walk(9, 5, 8, 1),
  'jump': [dict(body=(0, 0, 3), L_BIG=8, R_BIG=-8), dict(L_BIG=-24, R_BIG=24, L_LOW=-12, R_LOW=12), dict(L_BIG=-28, R_BIG=28, L_LOW=-14, R_LOW=14), dict(L_BIG=-18, R_BIG=18, L_LOW=-8, R_LOW=8), dict(body=(0, 0, 4), L_BIG=10, R_BIG=-10)],
  'crouch': [dict(body=(0, 0, 3)), dict(body=(0, 1, 6), L_BIG=-8, R_BIG=8), dict(body=(0, 1, 8), L_BIG=-10, R_BIG=10)],
  'lowblock': [dict(body=(0, 1, 6), L_BIG=-24, R_BIG=24), dict(body=(0, 1, 8), L_BIG=-34, R_BIG=34, L_LOW=-8, R_LOW=8), dict(body=(0, 1, 8), L_BIG=-36, R_BIG=36, L_LOW=-8, R_LOW=8)],
  'guardbreak': [dict(body=(3, 0, 1), L_BIG=-20, R_BIG=20), dict(body=(6, 0, 2), L_BIG=24, R_BIG=-24, L_LOW=10, R_LOW=-10), dict(body=(6, 1, 3), L_BIG=34, R_BIG=-34, L_LOW=12, R_LOW=-12), dict(body=(3, 0, 1), L_BIG=14, R_BIG=-14)],
  'ko': [dict(body=(3, 0, 1), L_BIG=16, R_BIG=-16), dict(body=(5, 1, 3), L_BIG=30, R_BIG=-30, L_LOW=12, R_LOW=-12), dict(body=(6, 1, 6), L_BIG=44, R_BIG=-44, L_LOW=18, R_LOW=-18), dict(body=(6, 1, 9), L_BIG=56, R_BIG=-56, L_LOW=24, R_LOW=-24), dict(body=(6, 1, 12), L_BIG=64, R_BIG=-64, L_LOW=30, R_LOW=-30), dict(body=(6, 1, 12), L_BIG=66, R_BIG=-66, L_LOW=30, R_LOW=-30)],
  # CARAPACE GUARD: claws fold into an armoured shell (frames 2-5 absorb hits), then the shell crashes forward
  'special1': [dict(), dict(body=(0, 0, 1), L_BIG=-18, R_BIG=18), dict(body=(0, 0, 2), L_BIG=-38, R_BIG=38, L_LOW=-8, R_LOW=8), dict(body=(0, 0, 3), L_BIG=-42, R_BIG=42, L_LOW=-10, R_LOW=10), dict(body=(0, 0, 3), L_BIG=-42, R_BIG=42, L_LOW=-10, R_LOW=10),
               dict(body=(-4, 0, 2), L_BIG=-30, R_BIG=30, L_LOW=6), dict(body=(-8, 1, 0), L_BIG=-14, R_BIG=14, L_LOW=14, R_LOW=-6), dict(body=(-8, 1, 0), L_BIG=-12, R_BIG=12, L_LOW=14, R_LOW=-6), dict(body=(-4, 0, 1), L_BIG=-4), dict(body=(-1, 0, 0))]},
 'nm3': {
  'walk': _walk(10, 8, 8, 0),
  'jump': [dict(body=(0, 0, 3), L_BIG=10, R_BIG=-10), dict(L_BIG=-30, R_BIG=30, L_LOW=-14, R_LOW=14), dict(L_BIG=-36, R_BIG=36, L_LOW=-16, R_LOW=16), dict(L_BIG=-24, R_BIG=24, L_LOW=-10, R_LOW=10), dict(body=(0, 0, 4), L_BIG=12, R_BIG=-12)],
  'crouch': [dict(body=(0, 0, 3)), dict(body=(0, 1, 6), L_LOW=-10), dict(body=(0, 1, 8), L_LOW=-14, R_LOW=6)],
  'lowblock': [dict(body=(0, 1, 6), L_BIG=-26, R_BIG=26), dict(body=(0, 1, 8), L_BIG=-36, R_BIG=36, L_LOW=-10, R_LOW=10), dict(body=(0, 1, 8), L_BIG=-38, R_BIG=38, L_LOW=-10, R_LOW=10)],
  'guardbreak': [dict(body=(3, 0, 1), L_BIG=-16, R_BIG=16), dict(body=(6, 0, 2), L_BIG=26, R_BIG=-26, L_LOW=10, R_LOW=-10), dict(body=(6, 1, 3), L_BIG=36, R_BIG=-36, L_LOW=14, R_LOW=-14), dict(body=(3, 0, 1), L_BIG=14, R_BIG=-14)],
  'ko': [dict(body=(3, 0, 1), L_BIG=18, R_BIG=-18), dict(body=(5, 1, 3), L_BIG=34, R_BIG=-34, L_LOW=12, R_LOW=-12), dict(body=(6, 1, 6), L_BIG=48, R_BIG=-48, L_LOW=18, R_LOW=-18), dict(body=(6, 1, 9), L_BIG=60, R_BIG=-60, L_LOW=24, R_LOW=-24), dict(body=(6, 1, 12), L_BIG=70, R_BIG=-70, L_LOW=30, R_LOW=-30), dict(body=(6, 1, 12), L_BIG=72, R_BIG=-72, L_LOW=30, R_LOW=-30)],
  # PREDATORY DASH: crouch to a pounce, blades forward, a long streaking lunge, then a recovery slash
  'special1': [dict(), dict(body=(2, 0, 3), L_BIG=-20, L_LOW=-10, R_BIG=-10), dict(body=(3, 1, 5), L_BIG=-26, L_LOW=-14, R_BIG=-12), dict(body=(-6, 0, 1), L_BIG=40, L_LOW=16, R_BIG=-10), dict(body=(-10, 0, 0), L_BIG=46, L_LOW=20, R_BIG=-12, R_LOW=-8),
               dict(body=(-10, 0, 0), L_BIG=46, L_LOW=20, R_BIG=-12, R_LOW=-8), dict(body=(-6, 0, 1), L_BIG=24, L_LOW=10), dict(body=(-2, 0, 1), L_BIG=8), dict(body=(-1, 0, 0))]}}
for _k, _v in EXTRA.items(): MOVES[_k].update(_v)

# ---- Stage IV-VI part maps (polygons in each exact sprite's pixel coordinates; pivots where the limb joins the body)
PARTS.update({
 'jug4': dict(L_LOW=([(22, 44), (36, 44), (36, 70), (22, 70)], (30, 46)), L_BIG=([(0, 26), (18, 26), (18, 64), (0, 64)], (18, 38)),
              R_LOW=([(50, 44), (68, 44), (68, 70), (50, 70)], (58, 46)), R_BIG=([(84, 24), (103, 24), (103, 70), (86, 70), (84, 52)], (84, 36))),
 'jug5': dict(L_LOW=([(30, 46), (50, 46), (50, 76), (30, 76)], (40, 48)), L_BIG=([(0, 30), (18, 30), (18, 76), (0, 76)], (18, 48)),
              R_LOW=([(76, 60), (96, 60), (96, 76), (76, 76)], (84, 60)), R_BIG=([(76, 34), (113, 34), (113, 76), (96, 76), (96, 60), (76, 60)], (78, 45))),
 'jug6': dict(L_LOW=([(42, 52), (64, 52), (64, 83), (42, 83)], (52, 52)), L_BIG=([(0, 40), (40, 40), (40, 83), (0, 83)], (40, 52)),
              R_LOW=([(84, 52), (112, 52), (112, 83), (84, 83)], (98, 52)), R_BIG=([(112, 40), (183, 40), (183, 83), (112, 83)], (116, 52))),
 'nm4': dict(L_LOW=([(12, 36), (30, 36), (30, 68), (12, 68)], (28, 40)), L_BIG=([(0, 4), (28, 4), (28, 36), (12, 36), (12, 66), (0, 66)], (28, 30)),
             R_LOW=([(64, 30), (84, 30), (84, 68), (64, 68)], (68, 32)), R_BIG=([(84, 10), (114, 10), (114, 60), (84, 60)], (84, 26))),
 'nm5': dict(L_LOW=([(2, 30), (30, 30), (30, 62), (2, 62)], (30, 34)), L_BIG=([(0, 2), (34, 2), (34, 30), (0, 30)], (34, 22)),
             R_LOW=([(66, 28), (84, 28), (84, 62), (66, 62)], (70, 30)), R_BIG=([(84, 8), (121, 8), (121, 60), (84, 60)], (84, 24))),
 'nm6': dict(L_TOP=([(0, 3), (56, 3), (56, 44), (8, 44), (8, 62), (0, 62)], (56, 28)), R_TOP=([(96, 0), (193, 0), (193, 74), (158, 74), (158, 44), (96, 44)], (100, 26)),
             L_LOW=([(60, 48), (92, 48), (92, 76), (60, 76)], (88, 50)), L_BIG=([(8, 44), (44, 44), (44, 82), (0, 82), (0, 62), (8, 62)], (44, 52)),
             R_LOW=([(92, 44), (112, 44), (112, 82), (92, 82)], (104, 46)), R_BIG=([(112, 44), (158, 44), (158, 82), (112, 82)], (118, 50)))})
PAD = {'nm6': (40, 46, 14), 'jug6': (14, 14, 6)}      # extra canvas (side, top) so rotated limbs and wings are never clipped
def ghost(im):
    """phase frames: checkerboard of whole pixels (no alpha blending, stays crisp)"""
    a = np.array(im); yy, xx = np.indices(a.shape[:2]); a[((xx + yy) % 2 == 1)] = 0; return Image.fromarray(a, 'RGBA')
def winged(specs, f):
    return [dict(sp, L_TOP=f(i, len(specs)), R_TOP=-f(i, len(specs))) for i, sp in enumerate(specs)]
for _k in ('jug4', 'jug5', 'jug6'): MOVES[_k] = MOVES['jug3']
for _k in ('nm4', 'nm5'): MOVES[_k] = MOVES['nm3']
def _soft(specs, k): return [{n: (round(v * k) if n in ('L_BIG', 'R_BIG', 'L_LOW', 'R_LOW') else v) for n, v in sp.items()} for sp in specs]
MOVES['nm6'] = {k: winged(v, {'walk': lambda i, n: round(14 * _m.sin(2 * _m.pi * i / n)), 'jump': lambda i, n: [20, -30, -42, -20, 14][i], 'block': lambda i, n: 40, 'hit': lambda i, n: 12, 'guardbreak': lambda i, n: 24,
                              'ko': lambda i, n: -20 - 8 * i, 'crouch': lambda i, n: 10 * i, 'lowblock': lambda i, n: 36}.get(k, lambda i, n: 8)) for k, v in {k_: _soft(v_, 0.55) for k_, v_ in MOVES['nm3'].items()}.items()}
# ---- abilities: pose lists per ability name (jug / nm families); each is used as the special1 or special2 sheet
ABIL = {
 'CARAPACE GUARD': EXTRA['jug3']['special1'],
 'SEISMIC SLAM': [dict(), dict(body=(0, 0, 1), L_BIG=18, R_BIG=-18), dict(body=(0, 0, 2), L_BIG=48, R_BIG=-48), dict(body=(0, 0, 3), L_BIG=64, R_BIG=-64), dict(body=(0, 0, 3), L_BIG=66, R_BIG=-66),
                  dict(body=(-2, 1, 1), L_BIG=-8, R_BIG=8, L_LOW=8, R_LOW=-8), dict(body=(-4, 2, 0), L_BIG=-26, R_BIG=26, L_LOW=14, R_LOW=-14), dict(body=(-4, 2, 0), L_BIG=-30, R_BIG=30, L_LOW=14, R_LOW=-14),
                  dict(body=(-3, 1, 1), L_BIG=-12, R_BIG=12), dict(body=(-1, 0, 0))],
 'BONE BREAKER': [dict(), dict(body=(1, 0, 1), L_BIG=20, R_BIG=-6), dict(body=(2, 0, 2), L_BIG=46, R_BIG=-10, L_LOW=-6), dict(body=(3, 0, 3), L_BIG=60, R_BIG=-12, L_LOW=-8), dict(body=(3, 0, 3), L_BIG=62, R_BIG=-12, L_LOW=-8),
                  dict(body=(-5, 1, 1), L_BIG=-22, R_BIG=-4, L_LOW=12), dict(body=(-9, 1, 0), L_BIG=-34, R_BIG=-6, L_LOW=16, R_LOW=-8), dict(body=(-9, 1, 0), L_BIG=-36, R_BIG=-6, L_LOW=16, R_LOW=-8),
                  dict(body=(-5, 0, 1), L_BIG=-14, L_LOW=8), dict(body=(-2, 0, 1), L_BIG=-4), dict(body=(-1, 0, 0))],
 'LIVING FORTRESS': [dict(), dict(body=(0, 0, 2), L_BIG=-24, R_BIG=24), dict(body=(0, 0, 4), L_BIG=-42, R_BIG=42, L_LOW=-10, R_LOW=10), dict(body=(0, 0, 5), L_BIG=-46, R_BIG=46, L_LOW=-12, R_LOW=12), dict(body=(0, 0, 5), L_BIG=-46, R_BIG=46, L_LOW=-12, R_LOW=12),
                     dict(body=(0, 0, 5), L_BIG=-44, R_BIG=44, L_LOW=-12, R_LOW=12), dict(body=(-4, 0, 3), L_BIG=-30, R_BIG=30, L_LOW=6), dict(body=(-8, 1, 0), L_BIG=-12, R_BIG=12, L_LOW=14, R_LOW=-6), dict(body=(-8, 1, 0), L_BIG=-10, R_BIG=10, L_LOW=14, R_LOW=-6),
                     dict(body=(-4, 0, 1), L_BIG=-4), dict(body=(-1, 0, 0))],
 'PREDATORY DASH': EXTRA['nm3']['special1'],
 'AERIAL REND': [dict(), dict(body=(1, 0, 3), L_BIG=-20, R_BIG=-10), dict(body=(2, 0, 4), L_BIG=-28, R_BIG=-14, L_LOW=-10), dict(body=(0, 0, 0), L_BIG=40, R_BIG=-40, L_LOW=14, R_LOW=-14), dict(body=(-4, 0, 0), L_BIG=52, R_BIG=-52, L_LOW=18, R_LOW=-18),
                 dict(body=(-6, 1, 0), L_BIG=-18, R_BIG=18, L_LOW=10, R_LOW=-10), dict(body=(-6, 1, 0), L_BIG=-22, R_BIG=22, L_LOW=10, R_LOW=-10), dict(body=(-3, 0, 1), L_BIG=-8, R_BIG=8), dict(body=(-1, 0, 0))],
 'PHANTOM STRIKE': [dict(), dict(body=(2, 0, 3), L_BIG=-18, R_BIG=-8), dict(body=(0, 0, 0), L_BIG=-26, R_BIG=-14, ghost=1), dict(body=(-10, 0, 0), L_BIG=44, L_LOW=16, R_BIG=-10, ghost=1), dict(body=(-14, 0, 0), L_BIG=50, L_LOW=20, R_BIG=-12, ghost=1),
                    dict(body=(-4, 0, 1), L_BIG=40, L_LOW=14, R_BIG=-10), dict(body=(-6, 1, 0), L_BIG=46, L_LOW=18, R_BIG=-12), dict(body=(-4, 0, 1), L_BIG=20, L_LOW=8), dict(body=(-1, 0, 0), L_BIG=4)],
 'APEX PREDATOR': [dict(), dict(body=(2, 0, 4), L_BIG=-22, R_BIG=-22, L_LOW=-10, R_LOW=10), dict(body=(3, 1, 6), L_BIG=-30, R_BIG=-30, L_LOW=-14, R_LOW=14), dict(body=(-8, 0, 0), L_BIG=44, R_BIG=-44, L_LOW=16, R_LOW=-16), dict(body=(-12, 0, 0), L_BIG=52, R_BIG=-52, L_LOW=20, R_LOW=-20),
                   dict(body=(-12, 0, 0), L_BIG=20, R_BIG=-20, L_LOW=-10, R_LOW=10), dict(body=(-8, 0, 0), L_BIG=-40, R_BIG=40, L_LOW=-18, R_LOW=18), dict(body=(-6, 1, 1), L_BIG=-44, R_BIG=44, L_LOW=-18, R_LOW=18), dict(body=(-3, 0, 1), L_BIG=-14, R_BIG=14), dict(body=(-1, 0, 0))]}
def pose_ghosted(canvas, off, parts, spec):
    im = pose(canvas, off, parts, spec); return ghost(im) if spec.get('ghost') else im
def frames_spec(fid, specs, canvas, off): return [despeckle(pose_ghosted(canvas, off, PARTS[fid], s)) for s in specs]
def frames(fid, name, canvas, off): return frames_spec(fid, MOVES[fid][name], canvas, off)
def attack_frames(fid, canvas, off): return frames(fid, 'attack', canvas, off)
if __name__ == '__main__':
    base = Image.open('assets/source/lineages/juggernaut_III_exact.png').convert('RGBA'); cw, ch = base.width + 24, base.height + 12
    cv = Image.new('RGBA', (cw, ch), (0, 0, 0, 0)); off = (12, 6); cv.alpha_composite(base, off)
    fr = attack_frames('jug3', cv, off); s = Image.new('RGBA', (cw * 9, ch), (36, 28, 26, 255))
    for i, f in enumerate(fr): s.alpha_composite(f, (i * cw, 0))
    s.resize((s.width * 2, s.height * 2), Image.NEAREST).save('docs/jug_attack_rig.png'); print('ok', s.size)
