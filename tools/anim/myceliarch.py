"""THE MYCELIARCH: collective fungal overlord (faces RIGHT after mirroring the approved art, nativeFacing +1). Cell 190x150, feet anchor (95,138). Local rig only (tools/anim/rig2d.py).
Identity: heavy organic steps with real weight transfer, secondary motion everywhere - the big cap sways on its stalk, the back cluster of small caps lags behind, the flower arm swings from the shoulder - and the
glowing growths pulse (a palette modulation of the approved glow pixels only; nothing new is drawn). Three 2-bone IK legs, a cap chain, a cluster chain, a flower-arm chain. Non-attack animations only;
attack/high/low/special/block sheets are placeholders (idle frame 0). Spore effects are separate effects (not baked into the sprites). python tools/anim/myceliarch.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (190, 150), (95, 138), 'myceliarch', 'myceliarch'
BASE = Image.open('assets/source/myceliarch_idle_approved.png').convert('RGBA')
CHAINS = {'LR': [(45, 100), (40, 115), (42, 128)], 'LM': [(100, 100), (104, 115), (106, 128)], 'LF': [(138, 108), (142, 120), (145, 130)],
          'CL': [(66, 74), (50, 56), (40, 34)], 'CAP': [(100, 62), (118, 46), (140, 40)], 'AF': [(112, 94), (134, 92), (150, 90)]}
class GRig(Rig):
    def render(self, pose):
        im = super().render(pose); g = pose.get('glow', 1.0)
        if abs(g - 1.0) > 1e-3:
            px = im.load()
            for y in range(im.height):
                for x in range(im.width):
                    r, gg, b, a = px[x, y]
                    if a and r > 200 and gg > 110 and b < 90:        # the approved orange/yellow glow nodes only
                        if g < 1: px[x, y] = (int(r * g), int(gg * g * 0.9), int(b * g), a)
                        else: k = (g - 1) * 0.6; px[x, y] = (int(r + (255 - r) * k), int(gg + (255 - gg) * k), int(b + (200 - b) * k), a)
        return im
R = GRig(BASE, (96, 84, 32, 22), CHAINS, reach={'default': 22, 'CL': 26, 'CAP': 40, 'AF': 26}, overlap=4)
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

LEGS = ['LR', 'LM', 'LF']; FOOT = {k: CHAINS[k][-1] for k in LEGS}; ORDER = ['CL', 'LR', 'LM', 'LF', 'CAP', 'AF']; FRONT = ['LF', 'CAP', 'AF']
def pose(body=(0, 0, 0), step=None, cap=0, cluster=0, arm=0, glow=1.0, tips=None):
    t = {}
    for k in LEGS: dx, lf = (step or {}).get(k, (0, 0)); t[k] = (FOOT[k][0] + dx, FOOT[k][1] - lf)
    t.update(tips or {}); b = math.radians(body[2])
    angs = {'CAP': [a + b + math.radians(cap) for i, a in enumerate(R.ang0['CAP'])], 'CL': [a + b + math.radians(cluster) for i, a in enumerate(R.ang0['CL'])],
            'AF': [a + b + math.radians(arm) for i, a in enumerate(R.ang0['AF'])]}
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': angs, 'front': FRONT, 'glow': glow}
def gait(f, n, ph, S=15, L=8):
    u = ((f / n) + ph) % 1.0
    if u < 0.6: return (S - 2 * S * u / 0.6, 0)
    v = (u - 0.6) / 0.4; return (-S + 2 * S * v, L * math.sin(math.pi * v))
def walk(f, n=10, sg=1):
    s = {'LR': gait(f, n, 0.0), 'LF': gait(f, n, 0.0), 'LM': gait(f, n, 0.5)}
    if sg < 0: s = {k: (-v[0] * .75, v[1] * .8) for k, v in s.items()}
    ph = 2 * math.pi * f / n; return pose((0, round(1.6 * abs(math.sin(ph))), 1.0 * math.sin(ph) * sg), s, cap=-3 * math.sin(ph - .8), cluster=6 * math.sin(ph - 1.4), arm=4 * math.sin(ph - .4), glow=1 + .15 * math.sin(ph))
def retreat(f): return walk(f * 10 // 8, 10, -1)
def idle(f):
    ph = 2 * math.pi * f / 10; return pose((0, round(.9 * math.sin(ph)), .3 * math.sin(ph)), None, cap=2.4 * math.sin(ph - .9), cluster=3.5 * math.sin(ph - 1.6), arm=2 * math.sin(ph - .5), glow=1 + .35 * math.sin(ph * 2))
def regen(f):
    ph = 2 * math.pi * f / 8; return pose((0, round(.8 * math.sin(ph)), 0), None, cap=1.5 * math.sin(ph), cluster=2 * math.sin(ph - 1), arm=1, glow=1.0 + .7 * max(0, math.sin(ph - 0.3)) if f % 2 == 0 else 1.0 + .25 * math.sin(ph))
def dashprep(f):
    g = ease(min(1, f / 4)); return pose((-3 * g, round(8 * g), 2 * g), {'LR': (-5 * g, 0), 'LM': (-2 * g, 0), 'LF': (5 * g, 0)}, cap=8 * g, cluster=-8 * g, arm=-10 * g, glow=1 - .2 * g)
def crouch(f): g = [.3, .7, 1, 1][f]; return pose((0, round(12 * g), 1.5 * g), {k: (0, 0) for k in LEGS}, cap=6 * g, cluster=-5 * g, arm=-8 * g)
def jump(f):
    L = [0, 6, 11, 13, 13, 10, 6, 2][f]; return dict(air=f != 0, **pose((0, 0, [2, -2, -3, -1, 1, 2, 3, 1][f]), {'LR': (-3, L), 'LM': (0, L * 1.1), 'LF': (4, L)}, cap=[3, -6, -9, -5, 3, 8, 6, 2][f], cluster=[0, 8, 12, 8, -4, -8, -4, 0][f], arm=[0, -8, -12, -8, 4, 8, 4, 0][f], glow=1.15))
def landing(f):
    d = [9, 11, 7, 3, 1, 0][f]; return pose((0, d, 0), {'LR': (-2, 0), 'LM': (0, 0), 'LF': (2, 0)}, cap=[-8, -10, -5, 3, 4, 0][f], cluster=[10, 12, 6, -4, -3, 0][f], arm=[8, 10, 4, -3, -2, 0][f])
def hit(f):
    g = [1, 1.3, .6, .15][f]; return pose((-4 * g, round(2 * g), -3 * g), {'LF': (-2 * g, 0)}, cap=-8 * g, cluster=10 * g, arm=-10 * g, glow=1 - .6 * g)
def heavyhit(f):
    g = [1, 1.4, 1.5, 1.1, .55, .15][f]; return pose((-8 * g, round(4 * g), -6 * g), {'LF': (-5 * g, 0), 'LM': (-4 * g, 0), 'LR': (-3 * g, 2 * g)}, cap=-9 * g, cluster=10 * g, arm=-12 * g, glow=1 - .75 * g)
def guardbreak(f):
    g = [.4, 1, 1.15, 1.1, .6, .2][f]; return pose((-5 * g, round(-2 * g), -6 * g), {'LF': (6 * g, 3 * g), 'LM': (-2 * g, 0), 'LR': (-5 * g, 0)}, cap=-14 * g, cluster=14 * g, arm=-34 * g, glow=1 + .4 * g)
def intro(f):
    g = ease(min(1, f / 8)); p2 = 2 * math.pi * f / 6; return pose((0, round(10 * (1 - g)), 0), {'LR': (0, 0), 'LM': (0, 0), 'LF': (0, 0)}, cap=-12 * g + 2 * math.sin(p2), cluster=8 * g, arm=-20 * g, glow=0.5 + 0.8 * g)
def victory(f):
    ph = 2 * math.pi * f / 10; up = 0.5 - 0.5 * math.cos(ph); return pose((0, round(-2 * up), 0), {k: (0, 0) for k in LEGS}, cap=-10 * up, cluster=10 * up, arm=-36 * up, glow=1 + .5 * up)
def ko(f):
    g = [.08, .2, .34, .46, .58, .68, .78, .86, .93, .97, 1, 1][f]; leg = lambda a, b: ease(max(0, min(1, (g - a) / b))); sink = round(24 * ease(max(0, (g - .2) / .8)))
    return pose((round(-3 * g), sink, -6 * g), {'LF': (6 * leg(0, .35), 0), 'LM': (2 * leg(.15, .3), 0), 'LR': (-5 * leg(.3, .3), 0)}, cap=12 * g, cluster=-10 * g, arm=14 * g, glow=max(.15, 1 - 1.05 * g))
def placeholder(n): return lambda f: idle(0)
ANIMS = {'idle': (10, idle), 'walk': (10, walk), 'retreat': (8, retreat), 'crouch': (4, crouch), 'dashprep': (6, dashprep), 'jump': (8, jump), 'landing': (6, landing), 'hit': (4, hit), 'heavyhit': (6, heavyhit),
         'regen': (8, regen), 'guardbreak': (6, guardbreak), 'intro': (12, intro), 'victory': (10, victory), 'ko': (12, ko),
         'attack': (8, placeholder(8)), 'high': (8, placeholder(8)), 'low': (8, placeholder(8)), 'special1': (14, placeholder(14)), 'special2': (10, placeholder(10)), 'block': (6, placeholder(6)), 'lowblock': (6, placeholder(6)), 'spore': (8, placeholder(8)), 'bloom': (10, placeholder(10)), 'eruption': (10, placeholder(10))}
if __name__ == '__main__':
    for n in ANIMS:
        p = f'assets/sprites/{DIR}/{n}.png'
        if not os.path.exists(p): Image.new('RGBA', CELL).save(p)
    export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
