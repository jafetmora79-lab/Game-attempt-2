"""Stage VI (Specimen 007, final form): a huge fanged carapace crawler on three ground legs with three long curling tendrils on the right. 263x145 cell, feet anchor (131,126), faces LEFT (forward = -x).
Walk = heavy grounded advance: the body stays low, legs plant firmly, the tendrils curl and trail. Attacks: coil back, lunge the whole body (the existing maw bites, no new mouth), tendrils lash on Tendril Lash. python tools/anim/stage6.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (263, 145), (131, 126), 'stage6', 'specimen007'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'LA': [(85, 88), (70, 104), (80, 119)], 'LB': [(92, 102), (84, 114), (88, 125)], 'RG': [(155, 98), (148, 110), (146, 122)],
          'TA': [(148, 62), (155, 45), (170, 36), (186, 42), (198, 50)], 'TB': [(158, 72), (176, 64), (193, 70), (200, 84), (194, 100), (198, 106)],
          'TC': [(162, 90), (176, 100), (172, 116), (186, 116), (196, 122)]}
R = Rig(BASE, (125, 80, 44, 34), CHAINS, reach=8)
FREE = ['TA', 'TB', 'TC']; LEGS = ['LB', 'LA', 'RG']; ORDER = ['TB', 'TA', 'TC', 'RG', 'LA', 'LB']
K = Kit(R, CHAINS, FREE, LEGS, ORDER, {'TA': 45, 'TB': 50, 'TC': 40})
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 24                                                     # 8 frames x 3 ticks; stance 16 ticks x speed 1.55 = ~25 px = 2A
GAIT = {'LA': ([(0, 8)], 12.4, 4), 'RG': ([(0, 8)], 12.4, 4), 'LB': ([(12, 20)], 12.4, 4)}
def walk(f):
    t = 3 * f; ph = 2 * math.pi * t / PERIOD
    tips = {k: foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t, PERIOD) for k, (w, A, H) in GAIT.items()}
    dy = 2 + round(1.5 * math.sin(2 * ph + 0.6)); roll = -2 + (1.2 if 0 <= t % PERIOD < 8 else -1.2 if 12 <= t % PERIOD < 20 else 0)
    return K.pose((-1, dy, roll), tips, {'TA': -4, 'TB': -5, 'TC': -4}, ph, 3.5)
attack = K.prof([-.4, -.8, .7, 1, .8, .5, .2, 0], dx=22, dy=3, roll=7, w={'TA': .5, 'TB': .5, 'TC': .5})
high = K.prof([-.3, -.6, .5, .9, 1, .6, .25, 0], dx=14, dy=-3, roll=6, w={'TA': 1.2, 'TB': .6, 'TC': .4})
low = K.prof([-.4, -.8, .7, 1, .7, .4, .15, 0], dx=20, dy=5, roll=8, w={'TA': .3, 'TB': .5, 'TC': 1.0})
special1 = K.prof([-.3, -.6, -.9, -1, .5, 1, 1, .7, .35, 0], dx=30, dy=2, roll=9, w={'TA': .6, 'TB': .6, 'TC': .6})
special2 = K.prof([-.4, -.8, -1, .6, 1, 1, .6, .3, 0], dx=8, dy=0, roll=4, w={'TA': 2.0, 'TB': 1.8, 'TC': 1.8})
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, {'walk': (8, walk), 'attack': (8, attack), 'high': (8, high), 'low': (8, low), 'special1': (10, special1), 'special2': (9, special2)})
