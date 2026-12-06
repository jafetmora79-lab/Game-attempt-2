"""THE SOVEREIGN: upright apex organism with six tendrils (the approved art is front-on and symmetric; treated as facing RIGHT, nativeFacing +1). Cell 170x150, feet anchor (85,142). Local rig only (tools/anim/rig2d.py).
Identity: deliberate, confident, upright locomotion (planted hips/knees/feet, arms counter-swinging), a crowned head that tracks, six independent tendrils that trail and settle with a travelling wave, and a purple core
and sucker lights that pulse (a palette modulation of the approved violet/pink light pixels only). Two 2-bone legs, two 2-bone arms, a head chain, six 2-bone tendrils. Non-attack animations only;
attack/special/block sheets are placeholders (idle frame 0). python tools/anim/sovereign.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (170, 150), (85, 142), 'sovereign', 'sovereign'
BASE = Image.open('assets/source/sovereign_idle_approved.png').convert('RGBA')
CHAINS = {'LL': [(66, 102), (62, 118), (58, 134)], 'LR': [(90, 102), (100, 118), (108, 134)],
          'AL': [(62, 68), (50, 86), (47, 100)], 'AR': [(94, 68), (108, 84), (113, 100)], 'HD': [(76, 56), (76, 38), (76, 22)],
          'T1': [(52, 70), (38, 56), (28, 58)], 'T2': [(58, 84), (38, 80), (22, 88)], 'T3': [(58, 98), (44, 106), (32, 122)],
          'T4': [(100, 62), (118, 48), (128, 32)], 'T5': [(102, 82), (125, 74), (144, 90)], 'T6': [(100, 98), (120, 106), (136, 122)]}
TENT = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']; LEGS = ['LL', 'LR']; FOOT = {k: CHAINS[k][-1] for k in LEGS}
class GRig(Rig):
    def render(self, pose):
        im = super().render(pose); g = pose.get('glow', 1.0)
        if abs(g - 1.0) > 1e-3:
            px = im.load()
            for y in range(im.height):
                for x in range(im.width):
                    r, gg, b, a = px[x, y]
                    if a and b > 170 and r > 150 and gg < 140:       # the approved violet/pink light pixels (core, eyes, suckers)
                        if g < 1: px[x, y] = (int(r * g), int(gg * g), int(b * g), a)
                        else: k = (g - 1) * 0.7; px[x, y] = (int(r + (255 - r) * k), int(gg + (200 - gg) * k), int(b + (255 - b) * k), a)
        return im
R = GRig(BASE, (78, 76, 20, 30), CHAINS, reach={'default': 14, 'HD': 22, 'AL': 13, 'AR': 13, 'LL': 14, 'LR': 14}, overlap=3)
_render = R.render
def _grounded(pose):
    """ground lock: the lowest ink row of every grounded frame sits on the ground line (the planted foot touches the floor, never hovers or sinks); airborne poses are left alone"""
    im = _render(pose)
    if pose.get('air'): return im
    bb = im.getchannel('A').getbbox()
    if bb and bb[3] != ANCHOR[1]:
        out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.paste(im, (0, ANCHOR[1] - bb[3])); return out
    return im
R.render = _grounded

ORDER = ['T3', 'T6', 'T2', 'T5', 'T1', 'T4', 'LL', 'LR', 'AL', 'AR', 'HD']; FRONT = ['AL', 'AR', 'HD']
def pose(body=(0, 0, 0), step=None, arml=(0, 0), armr=(0, 0), head=0, tent=0.0, ph=0.0, tbase=None, glow=1.0, tips=None):
    """arm = (shoulder, elbow) degrees (+ = forward/down); tent = wave amplitude (deg), ph = wave phase; tbase = per-tendril extra angle offsets {name: deg}"""
    t = {}
    for k in LEGS: dx, lf = (step or {}).get(k, (0, 0)); t[k] = (FOOT[k][0] + dx, FOOT[k][1] - lf)
    t.update(tips or {}); b = math.radians(body[2]); angs = {}
    ang = lambda n, o: [R.ang0[n][0] + b + math.radians(o[0]), R.ang0[n][1] + b + math.radians(o[0] + o[1])]
    angs['AL'] = ang('AL', arml); angs['AR'] = ang('AR', armr); angs['HD'] = [a + b + math.radians(head) for a in R.ang0['HD']]
    for i, n in enumerate(TENT):
        s = 1 if i < 3 else -1; w = tent * math.sin(ph - i * 0.9); w2 = tent * 1.5 * math.sin(ph - i * 0.9 - 0.9); o = (tbase or {}).get(n, 0)
        angs[n] = [R.ang0[n][0] + b + math.radians(s * (w + o)), R.ang0[n][1] + b + math.radians(s * (w2 + o * 1.3))]
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': angs, 'front': FRONT, 'glow': glow}
def gait(f, n, ph, S=14, L=10):
    u = ((f / n) + ph) % 1.0
    if u < 0.58: return (S - 2 * S * u / 0.58, 0)
    v = (u - 0.58) / 0.42; return (-S + 2 * S * v, L * math.sin(math.pi * v))
def walk(f, n=10, sg=1, S=14, L=10, a=1.0):
    s = {'LL': gait(f, n, 0.0, S, L), 'LR': gait(f, n, 0.5, S, L)}
    if sg < 0: s = {k: (-v[0] * .8, v[1] * .8) for k, v in s.items()}
    ph = 2 * math.pi * f / n; sw = 14 * a * math.sin(ph) * sg
    return pose((round(1.5 * math.sin(ph) * a), round(1.8 * abs(math.sin(ph)) * a), 0.5 * math.sin(ph) * a * sg), s, arml=(-sw, -4 * a), armr=(sw, -4 * a), head=-2 * math.sin(ph) * sg, tent=7 * a, ph=ph * -sg - .5, glow=1 + .12 * math.sin(ph * 2))
def retreat(f): return walk(f * 10 // 8, 10, -1, 9, 7, 0.8)
def run(f): return walk(f, 8, 1, 18, 12, 1.4)
def idle(f):
    ph = 2 * math.pi * f / 10; return pose((0, round(.9 * math.sin(ph)), .25 * math.sin(ph)), None, arml=(2 * math.sin(ph - .5), 1.5 * math.sin(ph)), armr=(-2 * math.sin(ph - .5), 1.5 * math.sin(ph)), head=1.2 * math.sin(ph - 1),
                tent=5, ph=ph + math.pi * (f % 2) * 0.0, tbase={'T2': 3 * math.sin(ph * 2), 'T5': -3 * math.sin(ph * 2 + 1)}, glow=1 + .4 * math.sin(ph))
def dashprep(f):
    g = ease(min(1, f / 4)); return pose((-3 * g, round(9 * g), 5 * g), {'LL': (-6 * g, 0), 'LR': (7 * g, 0)}, arml=(-14 * g, -20 * g), armr=(16 * g, -18 * g), head=6 * g, tent=3, ph=0, tbase={k: 6 * g for k in TENT}, glow=1 + .3 * g)
def crouch(f): g = [.3, .7, 1, 1][f]; return pose((0, round(14 * g), 3 * g), {'LL': (-4 * g, 0), 'LR': (5 * g, 0)}, arml=(10 * g, -30 * g), armr=(14 * g, -30 * g), head=6 * g, tent=3, tbase={k: 8 * g for k in TENT})
def jump(f):
    L = [0, 8, 16, 20, 21, 20, 16, 10, 4, 1][f]; return dict(air=f not in (0,), **pose((0, 0, [3, -2, -4, -3, -1, 0, 1, 2, 3, 1][f]), {'LL': (-4, L), 'LR': (5, L * .85)}, arml=(-18, -14), armr=(-14, -12), head=-3, tent=7, ph=f * .9, tbase={k: -4 for k in TENT}, glow=1.2))
def landing(f):
    d = [11, 13, 8, 4, 1, 0][f]; return pose((0, d, [3, 3, 2, 1, 0, 0][f]), {'LL': (-3, 0), 'LR': (3, 0)}, arml=(d * 2, -d), armr=(d * 2, -d), head=[6, 7, 4, 2, 0, 0][f], tent=[2, 2, 5, 8, 6, 4][f], ph=f * 1.1, tbase={k: d for k in TENT})
def hit(f):
    g = [1, 1.3, .6, .15][f]; return pose((-4 * g, round(2 * g), -4 * g), {'LL': (-2 * g, 0)}, arml=(14 * g, 10 * g), armr=(18 * g, 10 * g), head=-8 * g, tent=4 * g + 3, ph=f, tbase={k: 8 * g for k in TENT}, glow=1 - .35 * g)
def heavyhit(f):
    g = [1, 1.4, 1.5, 1.1, .55, .15][f]; fl = math.sin(f * 5) * .25
    return pose((-9 * g, round(4 * g), -8 * g), {'LL': (-6 * g, 1 * g), 'LR': (-4 * g, 0)}, arml=(16 * g, 12 * g), armr=(18 * g, 10 * g), head=-10 * g, tent=5 * g + 3, ph=f * 1.3, tbase={k: 6 * g for k in TENT}, glow=1 - .6 * g + fl)
def guardbreak(f):
    g = [.4, 1, 1.15, 1.1, .6, .2][f]; return pose((-5 * g, round(-1 * g), -6 * g), {'LL': (-5 * g, 0), 'LR': (6 * g, 1 * g)}, arml=(-34 * g, -8 * g), armr=(-34 * g, -8 * g), head=-10 * g, tent=5, ph=f, tbase={k: -7 * g for k in TENT}, glow=1 + .8 * g)
def phase(f):
    g = [.1, .3, .55, .8, 1, 1, .9, .6, .3, .1][f]; s = math.sin(f * 2.6)
    return pose((0, round(2 * g - 4 * g * (f > 3)), -2 * g * s), {'LL': (-2 * g, 0), 'LR': (3 * g, 0)}, arml=(-22 * g, -12 * g), armr=(-22 * g, -12 * g), head=-6 * g, tent=5 + 4 * g, ph=f * 1.4, tbase={k: -9 * g for k in TENT}, glow=1 + 1.2 * g * (0.6 + 0.4 * s * s))
def intro(f):
    g = ease(max(0, min(1, (f - 4) / 7))); hd = ease(max(0, min(1, (f - 3) / 6))); return pose((0, 0, 0), None, arml=(2, 1), armr=(-2, 1), head=-10 * hd + 6 * (1 - hd) * (f < 4), tent=2 + 4 * g, ph=f * .8, tbase={k: -9 * g for k in TENT}, glow=.55 + .75 * g)
def victory(f):
    ph = 2 * math.pi * f / 10; up = 0.5 - 0.5 * math.cos(ph); return pose((0, round(-1 * up), 0), None, arml=(-8 * up, -6 * up), armr=(-8 * up, -6 * up), head=-8 * up, tent=3, ph=ph, tbase={k: 12 * (1 - up) for k in TENT}, glow=1 + .2 * up)
def ko(f):
    g = [.05, .13, .22, .32, .43, .54, .64, .73, .81, .88, .93, .97, 1, 1][f]; leg = lambda a, b: ease(max(0, min(1, (g - a) / b))); sink = round(32 * ease(max(0, (g - .3) / .7)))
    return pose((round(-4 * g), sink, -10 * leg(.4, .6)), {'LL': (-6 * leg(.25, .3), 0), 'LR': (7 * leg(.1, .3), 0)}, arml=(13 * g, 10 * g), armr=(15 * g, 10 * g), head=10 * g, tent=4 * (1 - g) + 1, ph=f * 1.0, tbase={k: 11 * g for k in TENT}, glow=max(.1, 1 - 1.1 * g))
def placeholder(n): return lambda f: idle(0)
ANIMS = {'idle': (10, idle), 'walk': (10, walk), 'retreat': (8, retreat), 'run': (8, run), 'crouch': (4, crouch), 'dashprep': (6, dashprep), 'jump': (10, jump), 'landing': (6, landing), 'hit': (4, hit), 'heavyhit': (6, heavyhit),
         'guardbreak': (6, guardbreak), 'phase': (10, phase), 'intro': (12, intro), 'victory': (10, victory), 'ko': (14, ko),
         'attack': (6, placeholder(6)), 'high': (10, placeholder(10)), 'low': (8, placeholder(8)), 'special1': (16, placeholder(16)), 'special2': (10, placeholder(10)), 'block': (6, placeholder(6)), 'lowblock': (6, placeholder(6)),
         'impale': (10, placeholder(10)), 'leap': (10, placeholder(10)), 'phantom': (8, placeholder(8)), 'counter': (8, placeholder(8))}
IMPORTED = ('idle', 'walk', 'retreat', 'attack', 'impale', 'special1', 'special2', 'phase', 'leap')   # supplied as concept sheets, see sovereign_import.py (the rig must not overwrite them)
ANIMS = {k: v for k, v in ANIMS.items() if k not in IMPORTED}
if __name__ == '__main__':
    for n in ANIMS:
        p = f'assets/sprites/{DIR}/{n}.png'
        if not os.path.exists(p): Image.new('RGBA', CELL).save(p)
    export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
