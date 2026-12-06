"""THE SPITTER: a hunched, heavy quadruped (faces RIGHT, nativeFacing +1) with two chemical sacs on its back, a bone-plated skull and a hinged lower jaw that drips acid. Cell 220x152, feet anchor (100,118).
Identity: low centre of gravity, alternating (diagonal) grounded steps, heavy controlled foot placement. The head chain pitches the skull and the JAW chain opens and closes on the real hinge: every bite and every spit is a jaw action.
Rig: tools/anim/rig2d.py, four 2-bone legs (IK), rigid head 'H' and hinged jaw 'J'. Sacs are part of the rigid body (cannot be deformed without stretching: flagged). python tools/anim/spitter.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (220, 152), (100, 118), 'spitter', 'spitter'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'L1': [(30, 85), (22, 100), (24, 117)], 'L2': [(58, 88), (60, 102), (65, 117)], 'L3': [(100, 90), (102, 104), (105, 116)], 'L4': [(135, 90), (142, 102), (146, 117)],
          'H': [(150, 80), (192, 82)], 'J': [(152, 98), (188, 106)]}
R = Rig(BASE, (92, 58, 70, 47), CHAINS, reach={'default': 15, 'H': 16, 'J': 10}, overlap=5)
LEGS = ['L1', 'L2', 'L3', 'L4']; ORDER = ['L1', 'L3', 'L2', 'L4', 'H', 'J']
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 32
GAIT = {'L1': ([(0, 10)], 11, 4), 'L3': ([(0, 10)], 11, 4), 'L2': ([(16, 26)], 11, 4), 'L4': ([(16, 26)], 11, 4)}
HR, JR = CHAINS['H'][0], CHAINS['J'][0]
def pose(body=(0, 0, 0), head=0, jaw=0, tips=None, lift=None):
    head = max(-13, min(13, head))
    lift = lift or {}; t = {k: (FOOT[k][0], FOOT[k][1] - lift.get(k, 0)) for k in LEGS}; t.update(tips or {})
    bdx, bdy, br = body; bx, by = R.body[0], R.body[1]; b = math.radians(br)
    def bt(p): x, y = p[0] - bx, p[1] - by; return (bx + bdx + x * math.cos(b) - y * math.sin(b), by + bdy + x * math.sin(b) + y * math.cos(b))
    ha = R.ang0['H'][0] + b + math.radians(head); hh = bt(HR)
    jv = (JR[0] - HR[0], JR[1] - HR[1]); hr = math.radians(head) + b; jh = (hh[0] + jv[0] * math.cos(hr) - jv[1] * math.sin(hr), hh[1] + jv[0] * math.sin(hr) + jv[1] * math.cos(hr))
    ja = R.ang0['J'][0] + hr + math.radians(jaw)
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': {'H': [ha], 'J': [ja]}, 'hips': {'J': jh}}
def walk(f, fwd=True):
    t = 4 * f; tips = {}
    for k, (w, A, H) in GAIT.items():
        x, y = foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t if fwd else (PERIOD - t) % PERIOD, PERIOD); tips[k] = (x if fwd else 2 * FOOT[k][0] - x, y)
    ph = 2 * math.pi * f / 8; sw = 1 if 0 <= t < 10 else -1 if 16 <= t < 26 else 0
    return pose((0, 2 + round(math.sin(2 * ph + .6)), 1.3 * sw * (1 if fwd else -1)), 3 * math.sin(ph), 1.5 + 1.5 * math.sin(2 * ph), tips)
def retreat(f): return walk(f, False)
def idle(f): ph = 2 * math.pi * f / 8; return pose((0, round(math.sin(ph)), 0.5 * math.sin(ph + .5)), 1.8 * math.sin(ph - .5), 3 + 2 * math.sin(ph))
def crouch(f): return pose((0, [4, 8, 10, 10][f], 0), [2, 5, 6, 6][f], 2)
def lowblock(f): return pose((-1, [5, 9, 11, 11][f], 0), [8, 12, 14, 14][f], 0)
def block(f): g = [.4, .8, 1, 1][f]; return pose((-3 * g, 4 * g, 1 * g), 14 * g, 0, tips={'L4': (FOOT['L4'][0] + 7 * g, FOOT['L4'][1])})
def hit(f): g = [1, 1.2, .6, .2][f]; return pose((-7 * g, 1 * g, -3.5 * g), -12 * g, 14 * g, lift={'L4': 2 * g})
def guardbreak(f): g = [.6, 1, 1, .5][f]; return pose((-12 * g, 3 * g, -7 * g), -20 * g, 22 * g, lift={'L4': 5 * g, 'L3': 3 * g})
def ko(f):
    g = [.1, .3, .55, .75, .9, 1, 1, 1][f]
    return pose((-4 * g, 14 * g, 4 * g), 14 * g, 10 + 6 * g)         # all four legs buckle (tips stay planted, the body sinks); head drops, jaw relaxes slack open
def attack(f):                      # bite: lean back, jaw opens wide, snap shut at the contact frame (4)
    P = [((-3, 1, -2), -6, 10), ((-5, 2, -3), -10, 24), ((-4, 2, -2), -8, 34), ((6, 1, 2), 4, 36), ((12, 2, 4), 8, 2), ((10, 1, 3), 6, 6), ((4, 1, 1), 2, 10), ((0, 0, 0), 0, 4)][f]
    return pose(P[0], P[1], P[2], lift={'L4': 3 if f in (3, 4) else 0})
def high(f):                        # ACID SPIT (projectile released at frame 4): rear up, muscles tighten, jaw gapes, thrust and recoil
    P = [((-2, 2, -3), -8, 8), ((-4, 3, -6), -16, 18), ((-5, 3, -8), -22, 30), ((-3, 2, -9), -26, 40), ((4, 0, -4), -14, 46), ((-2, 1, -5), -18, 30), ((-1, 1, -2), -8, 14), ((0, 0, 0), 0, 5)][f]
    return pose(P[0], P[1], P[2])
def special1(f):                    # CHEMICAL BARRAGE: sink and brace, then three rhythmic discharges (frames 5-7), each a gape with a head thrust and a recoil, then slack recovery
    P = [((0, 3, 0), 0, 4), ((-2, 5, -2), -6, 10), ((-3, 6, -4), -12, 22), ((-4, 7, -6), -16, 34), ((-4, 7, -7), -20, 42),
         ((3, 4, -2), -8, 50), ((-3, 6, -6), -18, 34), ((4, 4, -2), -8, 52), ((-1, 3, -3), -6, 24), ((0, 1, 0), 0, 8)][f]
    return pose(P[0], P[1], P[2])
def victory(f):
    ph = 2 * math.pi * f / 6; return pose((-2, -1, -5 - math.sin(ph)), -14 + 2 * math.sin(ph), 30 + 8 * math.sin(ph), lift={'L4': 8})
ANIMS = {'idle': (8, idle), 'walk': (8, walk), 'retreat': (8, retreat), 'crouch': (4, crouch), 'attack': (8, attack), 'high': (8, high), 'special1': (10, special1),
         'block': (4, block), 'lowblock': (4, lowblock), 'hit': (4, hit), 'guardbreak': (4, guardbreak), 'ko': (8, ko), 'victory': (6, victory)}
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
