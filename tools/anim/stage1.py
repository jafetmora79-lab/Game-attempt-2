"""Stage I (SPECIMEN) animations: a small parasite - eye body, four short legs/spurs below, two curling feeler arms at the sides, a top spike and an antenna.
Joints measured on the approved idle frame (114x82 cell, feet anchor (66,63), natively faces LEFT). Walk = a low creeping skitter on the three bottom legs; attack = coil, leap and grab with the feelers.
 python tools/anim/stage1.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (114, 82), (66, 63), 'stage1', 'stage1'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'A': [(71, 32), (70, 27), (73, 22)], 'TL': [(58, 36), (52, 32)], 'AL': [(58, 44), (52, 45), (46, 50)], 'AR': [(79, 44), (84, 45), (88, 50)],
          'LL': [(60, 54), (57, 58), (56, 62)], 'LC': [(69, 57), (69, 60), (68, 64)], 'LR': [(75, 54), (79, 58), (82, 61)]}
R = Rig(BASE, (68, 45, 13, 13), CHAINS)
FOOT = {k: CHAINS[k][-1] for k in CHAINS}; ORDER = ['A', 'TL', 'AR', 'AL', 'LR', 'LC', 'LL']
PERIOD = 16                                                    # ticks per stride: 8 frames x 2 ticks, ~15 px at speed 0.95
LEGS = {'LL': ([(0, 4)], 4.5, 3), 'LC': ([(5, 9)], 4.0, 3), 'LR': ([(10, 14)], 4.5, 3)}
def walk(f):
    t = 2 * f; ph = 2 * math.pi * t / PERIOD
    tips = {k: foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t, PERIOD) for k, (w, A, H) in LEGS.items()}
    sw = [k for k, (w, A, H) in LEGS.items() if any(a <= t % PERIOD < b for a, b in w)]
    roll = {'LL': 2.5, 'LC': 0, 'LR': -2.5}[sw[0]] if sw else 0
    return {'body': (0, 3 + (1 if sw else 0) * 0, roll), 'tips': tips, 'order': ORDER,
            'angs': {'AL': rel(R, 'AL', 18 * math.sin(ph + 1), 30 * math.sin(ph + 1.8)), 'AR': rel(R, 'AR', -18 * math.sin(ph + 1), -30 * math.sin(ph + 1.8)),
                     'A': rel(R, 'A', 9 * math.sin(ph - 1.2), 14 * math.sin(ph - 1.9)), 'TL': rel(R, 'TL', 14 * math.sin(ph + 0.5))}}
G = lambda **kw: dict({k: FOOT[k] for k in LEGS}, **kw)
def tipsin(dy): return {k: (FOOT[k][0], FOOT[k][1] - dy) for k in LEGS}
# attack: (body dx, dy, roll), foot lift, feeler/spike angle offsets. forward = -x. active frames 2-3, contact peak at 3
ATK = [((1, 2, 4), 0, (-25, -40), (25, 40), -20), ((3, 4, 8), 0, (-45, -70), (45, 60), -30),
       ((-7, -3, -6), 5, (30, 25), (-10, -20), 25), ((-17, -5, -9), 7, (55, 35), (-30, -30), 40),
       ((-15, -2, -6), 3, (40, 25), (-20, -20), 30), ((-9, 0, -3), 1, (15, 10), (-10, -10), 10), ((-3, 0, -1), 0, (0, 0), (0, 0), 0), ((0, 0, 0), 0, (0, 0), (0, 0), 0)]
def attack(f):
    (dx, dy, rl), lift, al, ar, tl = ATK[f]
    return {'body': (dx, dy, rl), 'tips': tipsin(lift), 'order': ORDER, 'angs': {'AL': rel(R, 'AL', *al), 'AR': rel(R, 'AR', *ar), 'TL': rel(R, 'TL', tl)}}
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, {'walk': (8, walk), 'attack': (8, attack)})
