"""Stage III (Devourer, early): central eye body, two long ground legs (L2 front, L3 rear), two top horns and five long tendrils. Joints measured on the approved idle frame (199x132 cell, feet anchor (113,113), faces LEFT = forward is -x).
Walk = aggressive forward-leaning stalk on the two legs with the tendrils trailing; attacks = coil back, lunge with the front tendrils, recover. python tools/anim/stage3.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (199, 132), (113, 113), 'stage3', 'stage3'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'L2': [(94, 80), (88, 92), (89, 113)], 'L3': [(120, 80), (128, 92), (124, 110)],
          'UL': [(94, 58), (82, 47), (70, 53), (70, 65)], 'L1': [(95, 72), (80, 72), (72, 85), (72, 99)],
          'TR': [(122, 50), (133, 38), (145, 33), (149, 43)],
          'RB': [(124, 66), (138, 58), (152, 55), (161, 64), (158, 76), (146, 84), (142, 94), (152, 99), (160, 95)],
          'R2': [(126, 66), (138, 64), (147, 68), (146, 76)],
          'H1': [(103, 55), (98, 45), (94, 38)], 'H2': [(112, 55), (110, 43), (108, 33)]}
R = Rig(BASE, (112, 70, 19, 19), CHAINS, reach=9)
ORDER = ['RB', 'R2', 'TR', 'H1', 'H2', 'L3', 'L2', 'UL', 'L1']
FOOT = {k: CHAINS[k][-1] for k in ('L2', 'L3')}
# sign per chain so a positive amount swings the tip FORWARD (toward -x): measured from the rest geometry
def _sign(n):
    a = rel(R, n, *[10] * (len(CHAINS[n]) - 1)); p = R.chain_pts(n, R.rest[n][0], a); return 1 if p[-1][0] < R.rest[n][-1][0] else -1
SGN = {n: _sign(n) for n in ('UL', 'L1', 'TR', 'RB', 'R2', 'H1', 'H2')}
def fk(n, amt, ph=0.0, lag=0.0):
    """swing chain n forward by `amt` degrees at the tip (growing toward the tip); ph/lag add a travelling wave"""
    k = len(CHAINS[n]) - 1; return rel(R, n, *[SGN[n] * (amt * (i + 1) / k + lag * math.sin(ph - 0.9 * i)) for i in range(k)])
PERIOD = 24                                                    # 8 frames x 3 ticks; two legs alternate, stance 16 ticks x speed 1.35 = ~22 px = 2A
LEGS = {'L2': ([(0, 8)], 10.8, 5), 'L3': ([(12, 20)], 10.8, 5)}
def tendrils(amt, ph, extra=None):
    d = {'UL': fk('UL', amt['UL'], ph, 5), 'L1': fk('L1', amt['L1'], ph + 0.8, 5), 'TR': fk('TR', amt['TR'], ph + 1.6, 4), 'RB': fk('RB', amt['RB'], ph + 2.4, 3),
         'R2': fk('R2', amt['R2'], ph + 3.0, 4), 'H1': fk('H1', amt['H1'], ph, 1.5), 'H2': fk('H2', amt['H2'], ph + 1, 1.5)}
    return d
def walk(f):
    t = 3 * f; ph = 2 * math.pi * t / PERIOD
    tips = {k: foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t, PERIOD) for k, (w, A, H) in LEGS.items()}
    sw = 'L2' if 0 <= t % PERIOD < 8 else ('L3' if 12 <= t % PERIOD < 20 else None)
    dy = 3 - (1 if sw else 0) * 0 + round(1.2 * math.sin(2 * ph - 1.2)); roll = -4 + (-2 if sw == 'L2' else 2 if sw == 'L3' else 0)
    amt = {'UL': 6, 'L1': 5, 'TR': -4, 'RB': -6, 'R2': -4, 'H1': 2, 'H2': 2}
    return {'body': (-1, dy, roll), 'tips': tips, 'order': ORDER, 'angs': tendrils(amt, ph)}
# attacks: per frame (body dx, dy, roll), foot slide (leg tips follow the body by this share), tendril forward amounts
def mk(table):
    def fn(f):
        (dx, dy, rl), amt, lift = table[f]; tips = {k: (FOOT[k][0] + dx * 0.55, FOOT[k][1] - (lift if k == 'L2' else 0)) for k in FOOT}
        return {'body': (dx, dy, rl), 'tips': tips, 'order': ORDER, 'angs': tendrils(amt, 0.0)}
    return fn
Z = lambda **kw: dict({'UL': 0, 'L1': 0, 'TR': 0, 'RB': 0, 'R2': 0, 'H1': 0, 'H2': 0}, **kw)
ATK = [((4, 2, 4), Z(UL=-25, L1=-20, TR=-15, RB=-20, R2=-15, H1=-8, H2=-8), 0), ((9, 4, 8), Z(UL=-40, L1=-35, TR=-30, RB=-30, R2=-25, H1=-14, H2=-14), 0),
       ((-14, 1, -9), Z(UL=40, L1=35, TR=30, RB=25, R2=25, H1=10, H2=10), 3), ((-24, 0, -13), Z(UL=60, L1=55, TR=40, RB=35, R2=35, H1=14, H2=14), 5),
       ((-22, 1, -10), Z(UL=45, L1=40, TR=30, RB=25, R2=25, H1=10, H2=10), 3), ((-14, 1, -6), Z(UL=25, L1=20, TR=15, RB=15, R2=15, H1=5, H2=5), 1),
       ((-6, 0, -3), Z(UL=10, L1=8, TR=6, RB=6, R2=6), 0), ((0, 0, 0), Z(), 0)]
attack = mk(ATK)
SC = {'UL': 60, 'L1': 55, 'TR': 40, 'RB': 35, 'R2': 35, 'H1': 14, 'H2': 14}
def prof(vals, dx=24, dy=0, roll=13, w=None, lift=5):
    """a move from one intensity curve p (negative = coil back, positive = strike forward); w re-weights chains"""
    w = dict({k: 1.0 for k in SC}, **(w or {})); tab = []
    for p in vals:
        k = p if p > 0 else p * 0.65
        tab.append(((-dx * p, dy * (abs(p) if dy > 0 else p), -roll * p), Z(**{n: SC[n] * w[n] * k for n in SC}), lift * max(0, p)))
    return mk(tab)
high = prof([-.3, -.6, .5, .9, 1, .6, .25, 0], dx=14, dy=-4, roll=9, w={'UL': 1.1, 'TR': 1.3, 'L1': .6, 'RB': .7})
low = prof([-.4, -.8, .7, 1, .7, .4, .15, 0], dx=20, dy=5, roll=11, w={'L1': 1.2, 'UL': .8, 'TR': .5, 'RB': .6})
special1 = prof([-.3, -.6, -.9, -1, .5, 1, 1, .7, .35, 0], dx=28, dy=0, roll=14, w={'RB': 1.1})
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, {'walk': (8, walk), 'attack': (8, attack), 'high': (8, high), 'low': (8, low), 'special1': (10, special1)})
