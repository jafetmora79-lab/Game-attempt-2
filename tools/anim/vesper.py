"""VESPER (Fight 04): a mantis-like winged blade fighter (faces RIGHT). Cell 190x146, feet anchor (84,133).
Rig (tools/anim/rig2d.py): wing (2 segments, membrane follows), two scythe blades (outer AF, inner AB), two legs, head. Legs swing rigidly from the hip (no ankle break); the body drives every strike.
Flight height (special1/special2) is applied by the engine (`lift`), so these frames only pose the body, wings and blades. python tools/anim/vesper.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (190, 146), (84, 133), 'vesper', 'vesper'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'W': [(72, 38), (44, 30), (18, 54)], 'LR': [(66, 88), (60, 104), (60, 121)], 'LF': [(98, 92), (98, 108), (104, 121)],
          'AB': [(118, 88), (128, 108), (138, 128)], 'AF': [(120, 84), (150, 86), (166, 112)], 'H': [(105, 62), (128, 66), (150, 68)]}
R = Rig(BASE, (92, 68, 36, 32), CHAINS, reach={'default': 14, 'W': 60, 'LR': 24, 'LF': 24, 'AF': 18, 'AB': 18, 'H': 18}, overlap=7)
LEGS = ['LR', 'LF']; ORDER = ['W', 'LR', 'LF', 'AB', 'AF', 'H']
FOOT = {k: CHAINS[k][-1] for k in LEGS}
def pose(body=(0, 0, 0), W=(0, 0), AF=(0, 0), AB=(0, 0), H=(0, 0), swing=None, lr=(0, 0), lf=(0, 0), tips=None):
    t = {'LR': (FOOT['LR'][0] + lr[0], FOOT['LR'][1] - lr[1]), 'LF': (FOOT['LF'][0] + lf[0], FOOT['LF'][1] - lf[1])}; t.update(tips or {}); b = math.radians(body[2])
    ang = lambda n, o: [R.ang0[n][0] + b + math.radians(o[0]), R.ang0[n][1] + b + math.radians(o[0] + o[1])]
    angs = {n: ang(n, o) for n, o in (('W', W), ('AF', AF), ('AB', AB), ('H', H))}
    if swing:    # rigid pendulum legs
        for k, d in zip(LEGS, swing): t.pop(k, None); angs[k] = [R.ang0[k][0] + b + math.radians(d), R.ang0[k][1] + b + math.radians(d)]
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': angs, 'front': ['AB', 'AF', 'H']}
S = lambda f, n: math.sin(2 * math.pi * f / n)
def idle(f): return pose((0, round(1.2 * S(f, 8)), 0.6 * S(f + 1, 8)), W=(4 * S(f, 8), 3 * S(f + 1, 8)), AF=(2 * S(f + 2, 8), 2), AB=(-2 * S(f + 2, 8), 1), H=(2 * S(f + 3, 8), 0))
def walk(f, sg=1):
    s = S(f, 8); return pose((round(1.5 * s), 1 + round(1.2 * abs(s)), 1.5 * s * sg - (2 if sg < 0 else 0)), W=(6 * S(f + 2, 8), 5 * S(f + 3, 8)), AF=(-3 * s, -2), AB=(3 * s, 2), H=(2 * S(f + 3, 8), 0), swing=(14 * s * sg, -14 * s * sg))
def retreat(f): return walk(f, -1)
def crouch(f): d = [3, 6, 8, 8][f]; return pose((0, d, 2 + f), W=(-10 - 4 * f, -6), AF=(-12, -10), AB=(-8, -6), H=(-4, 0))
def block(f): g = [.4, .8, 1, 1][f]; return pose((-2 * g, 4 * g, 3 * g), W=(-22 * g, -10), AF=(-62 * g, -30 * g), AB=(-50 * g, -30 * g), H=(4 * g, 0))
def lowblock(f): g = [.4, .8, 1, 1][f]; return pose((-2 * g, 9 * g, 4 * g), W=(-26 * g, -10), AF=(10 * g, 8 * g), AB=(14 * g, 8 * g), H=(6 * g, 0))
def hit(f): g = [1, 1.3, .7, .2][f]; return pose((-7 * g, 1, -6 * g), W=(24 * g, 12 * g), AF=(16 * g, 10 * g), AB=(14 * g, 10 * g), H=(-12 * g, 0))
def guardbreak(f): g = [.6, 1, 1, .5][f]; return pose((-11 * g, 2, -10 * g), W=(30 * g, 14 * g), AF=(-70 * g, -20 * g), AB=(-60 * g, -20 * g), H=(-14 * g, 0), lf=(-4 * g, 3 * g))
def ko(f):
    g = [.1, .3, .55, .75, .9, 1, 1, 1][f]
    return pose((-12 * g, 24 * g, -10 * g), W=(-48 * g, -10), AF=(30 * g, 12), AB=(24 * g, 10), H=(10 * g, 0), tips={'LR': (FOOT['LR'][0] - 8 * g, FOOT['LR'][1]), 'LF': (FOOT['LF'][0] + 6 * g, FOOT['LF'][1])})
def victory(f): s = S(f, 6); return pose((0, round(s), -2), W=(34 + 8 * s, 10), AF=(-75 - 6 * s, -20), AB=(-65 + 6 * s, -20), H=(-8, 0))
def intro(f): g = f / 5; return pose((0, round(2 * (1 - g)), 2 * (1 - g)), W=(-24 + 62 * g, 8), AF=(-10 - 55 * g, -15), AB=(-8 - 45 * g, -15), H=(-3 - 5 * g, 0))
def mk(table):
    def fn(f): return pose(*table[f])
    return fn
# BLADE SLASH (7 frames, contact 3): blade pulls back (0-1), body winds (2), sweeps (3), follow-through (4-6)
attack = mk([((-2, 1, -3), (4, 0), (-35, -12), (-10, 0), (-2, 0)), ((-5, 2, -6), (8, 0), (-85, -25), (-15, 0), (-5, 0)), ((3, 1, 3), (6, 0), (-60, -20), (-8, 0), (0, 0)),
             ((10, 0, 7), (-4, 0), (-12, -22), (0, 0), (3, 0)), ((8, 0, 5), (-2, 0), (4, -6), (0, 0), (2, 0)), ((4, 0, 2), (0, 0), (2, 0), (0, 0), (0, 0)), ((0, 0, 0), (0, 0), (0, 0), (0, 0), (0, 0))])
# DOUBLE SLASH (10 frames, contacts 3 and 7): front blade strike, a visible reset (4-6), then the inner blade strikes
high = mk([((-2, 1, -3), (4, 0), (-35, -12), (0, 0), (-2, 0)), ((-5, 2, -6), (8, 0), (-85, -25), (0, 0), (-5, 0)), ((3, 1, 3), (6, 0), (-60, -20), (0, 0), (0, 0)), ((10, 0, 7), (-4, 0), (-12, -22), (0, 0), (3, 0)),
           ((6, 0, 3), (0, 0), (2, 0), (-20, -10), (1, 0)), ((0, 1, -2), (4, 0), (0, 0), (-60, -20), (-2, 0)), ((-4, 1, -5), (8, 0), (0, 0), (-95, -25), (-4, 0)), ((10, 0, 7), (-4, 0), (0, 0), (-18, -25), (3, 0)),
           ((6, 0, 3), (0, 0), (0, 0), (-4, -6), (2, 0)), ((0, 0, 0), (0, 0), (0, 0), (0, 0), (0, 0))])
# DIVING STRIKE (9 frames): crouch, take-off, climb, hover with blades raised (tell), dive, impact, landing recovery
special1 = mk([((-2, 7, 3), (-14, -6), (-15, -10), (-10, -6), (-4, 0)), ((-4, 3, -4), (30, 10), (-30, -12), (-20, -8), (-6, 0)), ((-6, 0, -8), (48, 16), (-55, -16), (-40, -12), (-8, 0)), ((-6, -2, -9), (56, 16), (-75, -22), (-60, -16), (-10, 0)),
               ((-8, -2, -12), (60, 18), (-95, -28), (-80, -20), (-12, 0)), ((14, 0, 20), (-30, -10), (-18, -10), (-12, -8), (8, 0)), ((18, 8, 14), (-20, -10), (-8, 0), (-4, 0), (6, 0)), ((10, 12, 8), (-12, -6), (10, 6), (10, 6), (3, 0)), ((3, 5, 3), (0, 0), (2, 0), (2, 0), (0, 0))])
# WING GLIDE (8 frames): crouch, take-off, long glide with wings wide and blades tucked, landing
special2 = mk([((-2, 6, 2), (-12, -6), (-12, -8), (-8, -6), (-3, 0)), ((-4, 1, -5), (34, 12), (14, 6), (12, 6), (-5, 0)), ((-5, -1, -8), (50, 16), (28, 10), (24, 10), (-8, 0)), ((-4, -2, -6), (58, 16), (34, 12), (30, 12), (-8, 0)),
               ((-4, -2, -6), (58, 16), (34, 12), (30, 12), (-8, 0)), ((2, 0, 2), (30, 10), (18, 8), (14, 8), (-3, 0)), ((6, 5, 6), (6, 0), (-6, -6), (-4, -4), (2, 0)), ((2, 2, 2), (0, 0), (0, 0), (0, 0), (0, 0))])
ANIMS = {'idle': (8, idle), 'walk': (8, walk), 'retreat': (8, retreat), 'crouch': (4, crouch), 'attack': (7, attack), 'high': (10, high), 'special1': (9, special1), 'special2': (8, special2),
         'block': (4, block), 'lowblock': (4, lowblock), 'hit': (4, hit), 'guardbreak': (4, guardbreak), 'ko': (8, ko), 'victory': (6, victory), 'intro': (6, intro)}
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
