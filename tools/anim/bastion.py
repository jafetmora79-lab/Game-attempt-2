"""THE BASTION: armored arthropod (faces RIGHT after mirroring the approved art, nativeFacing +1). Cell 240x150, feet anchor (120,138). Local rig only (tools/anim/rig2d.py).
Identity: heavy, planted, six-count gait; armor plates are rigid (they ride their leg or the shell), only joints move. Rear, middle and front legs are 2-bone IK chains; the head+horn is one rigid chain
with an independent jaw. Non-attack animations only: attack/high/low/special1/block/lowblock are placeholder sheets (idle frame 0) until the final sheets are supplied. python tools/anim/bastion.py"""
import math, os, sys, shutil
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (240, 150), (120, 138), 'bastion', 'bastion'
BASE = Image.open('assets/source/bastion_idle_approved.png').convert('RGBA')
CHAINS = {'LR': [(50, 92), (50, 110), (46, 128)], 'LM': [(112, 90), (110, 110), (106, 128)], 'LF': [(172, 98), (176, 112), (178, 128)],
          'H': [(128, 84), (160, 96), (196, 96)], 'J': [(132, 102), (142, 112), (150, 120)], 'HN': [(196, 96), (193, 72), (188, 44)]}
R = Rig(BASE, (96, 64, 66, 30), CHAINS, reach={'default': 24, 'H': 40, 'J': 10, 'HN': 24}, overlap=4)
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

LEGS = ['LR', 'LM', 'LF']; FOOT = {k: CHAINS[k][-1] for k in LEGS}; ORDER = ['LR', 'LM', 'LF', 'H', 'J', 'HN']; FRONT = ['LF', 'H', 'J', 'HN']
def pose(body=(0, 0, 0), step=None, head=0, jaw=0, tips=None):
    """step: {leg: (dx, lift)} foot offset from its rest spot; head/jaw in degrees (negative raises the head/horn); tips overrides"""
    t = {}
    for k in LEGS:
        dx, lf = (step or {}).get(k, (0, 0)); t[k] = (FOOT[k][0] + dx, FOOT[k][1] - lf)
    t.update(tips or {}); b = math.radians(body[2]); h = math.radians(head); j = math.radians(head + jaw)
    angs = {'H': [R.ang0['H'][0] + b + h, R.ang0['H'][1] + b + h], 'J': [R.ang0['J'][0] + b + j, R.ang0['J'][1] + b + j], 'HN': [a + b + h for a in R.ang0['HN']]}
    bx, by = R.body[0], R.body[1]
    def bt(p): x, y = p[0] - bx, p[1] - by; c, s = math.cos(b), math.sin(b); return (bx + body[0] + x * c - y * s, by + body[1] + x * s + y * c)
    hn = R.chain_pts('H', bt(CHAINS['H'][0]), angs['H'])[2]
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': angs, 'front': FRONT, 'hips': {'HN': hn}}
def gait(f, n, ph, S=14, L=8):
    """one leg's foot offset at frame f of n: 62% stance (foot slides back under the body, planted), 38% swing (lifted arc forward)"""
    u = ((f / n) + ph) % 1.0
    if u < 0.62: return (S - 2 * S * u / 0.62, 0)
    v = (u - 0.62) / 0.38; return (-S + 2 * S * v, L * math.sin(math.pi * v))
def walk(f, n=10, sg=1):
    s = {'LR': gait(f, n, 0.0 if sg > 0 else 0.0), 'LF': gait(f, n, 0.0), 'LM': gait(f, n, 0.5)}
    if sg < 0: s = {k: (-v[0], v[1]) for k, v in s.items()}
    ph = 2 * math.pi * f / n; return pose((0, round(1.4 * abs(math.sin(ph))), 0.9 * math.sin(ph) * sg), s, head=1.5 * math.sin(ph * 2) * 0.6, jaw=1.0)
def retreat(f): 
    n = 8; s = {'LR': gait(f, n, 0.0), 'LF': gait(f, n, 0.0), 'LM': gait(f, n, 0.5)}; s = {k: (-v[0] * 0.7, v[1] * 0.8) for k, v in s.items()}
    ph = 2 * math.pi * f / n; return pose((0, round(1.2 * abs(math.sin(ph))), -0.7 * math.sin(ph)), s, head=2.5 + 1.0 * math.sin(ph), jaw=0.5)
def idle(f):
    ph = 2 * math.pi * f / 8; return pose((0, round(1.0 * math.sin(ph)), 0.35 * math.sin(ph)), None, head=1.4 * math.sin(ph + 0.8), jaw=2.5 * max(0, math.sin(ph + 1.8)))
def dashprep(f):
    g = ease(min(1, f / 4)); return pose((-3 * g, round(9 * g), 2.5 * g), {'LR': (-7 * g, 0), 'LM': (-3 * g, 0), 'LF': (6 * g, 0)}, head=9 * g, jaw=-2 * g, tips={'LR': (FOOT['LR'][0] - 7 * g, FOOT['LR'][1]), 'LF': (FOOT['LF'][0] + 6 * g, FOOT['LF'][1])})
def crouch(f): g = [.3, .7, 1, 1][f]; return pose((0, round(8 * g), 1.5 * g), {k: (0, 0) for k in LEGS}, head=5 * g)
def jump(f):
    L = [0, 6, 12, 15, 15, 12, 7, 2][f]; return dict(air=f != 0, **pose((0, 0, [-1, -3, -3, -1, 1, 2, 3, 1][f]), {'LR': (-4, L), 'LM': (0, L * 1.1), 'LF': (6, L)}, head=[2, -4, -6, -4, 0, 3, 4, 2][f], jaw=[0, 4, 6, 4, 0, 0, 0, 0][f]))
def landing(f):
    d = [10, 12, 8, 4, 1, 0][f]; return pose((0, d, [3, 3, 2, 1, 0, 0][f]), {'LR': (-3 * d / 12, 0), 'LM': (0, 0), 'LF': (3 * d / 12, 0)}, head=[6, 7, 4, 2, 0, 0][f], jaw=0)
def hit(f):
    g = [1, 1.3, .6, .15][f]; return pose((-5 * g, round(2 * g), -3 * g), {'LF': (-3 * g, 0), 'LM': (-2 * g, 0), 'LR': (-1 * g, 0)}, head=-8 * g, jaw=5 * g)
def heavyhit(f):
    g = [1, 1.4, 1.5, 1.1, .5, .12][f]; return pose((-10 * g, round(3 * g), -6 * g), {'LF': (-6 * g, 0), 'LM': (-5 * g, 0), 'LR': (-4 * g, 2 * g)}, head=-15 * g, jaw=8 * g)
def guardbreak(f):
    g = [.4, 1, 1.15, 1.1, .6, .2][f]; return pose((-6 * g, round(-2 * g), -7 * g), {'LF': (7 * g, 2 * g), 'LM': (-2 * g, 0), 'LR': (-8 * g, 0)}, head=-18 * g, jaw=12 * g)
def intro(f):
    if f < 4: p = walk(f * 2 % 10); return p
    g = ease(min(1, (f - 4) / 3)); return pose((0, round(-2 * g), -3 * g * (1 + 0.5 * math.sin(f))), {k: (0, 0) for k in LEGS}, head=-20 * g, jaw=10 * g * (0.6 + 0.4 * math.sin(f * 1.7) ** 2))
def victory(f):
    ph = 2 * math.pi * f / 8; up = 0.5 - 0.5 * math.cos(ph); return pose((round(-1 * up), round(-3 * up), -7 * up), {'LF': (4 * up, 9 * up), 'LM': (0, 0), 'LR': (-2 * up, 0)}, head=-14 * up, jaw=9 * up)
def ko(f):
    g = [.1, .25, .45, .6, .75, .88, .96, 1, 1, 1][f]; leg = lambda a, b: ease(max(0, min(1, (g - a) / b)))
    sink = round(26 * ease(g)); return pose((round(-6 * g), sink, -9 * g), {'LF': (8 * leg(0, .3), 0), 'LM': (3 * leg(.2, .3), 0), 'LR': (-4 * leg(.4, .3), 0)},
        head=18 * g, jaw=-4 * g, tips={'LF': (FOOT['LF'][0] + 8 * leg(0, .3), FOOT['LF'][1] - 0), 'LM': (FOOT['LM'][0] + 3 * leg(.2, .3), FOOT['LM'][1]), 'LR': (FOOT['LR'][0] - 4 * leg(.4, .3), FOOT['LR'][1])})
def placeholder(n):
    return lambda f: idle(0)
ANIMS = {'idle': (8, idle), 'walk': (10, walk), 'retreat': (8, retreat), 'crouch': (4, crouch), 'dashprep': (6, dashprep), 'jump': (8, jump), 'landing': (6, landing), 'hit': (4, hit), 'heavyhit': (6, heavyhit),
         'guardbreak': (6, guardbreak), 'intro': (10, intro), 'victory': (8, victory), 'ko': (10, ko),
         'attack': (6, placeholder(6)), 'high': (6, placeholder(6)), 'low': (8, placeholder(8)), 'special1': (12, placeholder(12)), 'block': (6, placeholder(6)), 'lowblock': (6, placeholder(6)), 'counter': (8, placeholder(8)), 'charge': (10, placeholder(10))}
if __name__ == '__main__':
    for n in ANIMS:
        p = f'assets/sprites/{DIR}/{n}.png'
        if not os.path.exists(p): Image.new('RGBA', (CELL[0], CELL[1])).save(p)
    export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
