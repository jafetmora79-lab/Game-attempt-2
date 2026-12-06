"""Stage V (Devourer, final-wild): crowned heavy body, two ground legs (left, right), shorter centre legs, two big arms and two long whip tendrils. 239x139 cell, feet anchor (121,119), faces LEFT (forward = -x).
Walk = powerful alternating stride with restrained arm and whip sway. python tools/anim/stage5.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (239, 139), (121, 119), 'stage5', 'stage5'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'LG': [(97, 84), (88, 96), (90, 118)], 'RG': [(148, 82), (158, 90), (162, 112)], 'CL': [(122, 88), (115, 100), (118, 111)], 'CR': [(135, 95), (128, 103), (128, 111)],
          'LA': [(97, 60), (86, 52), (78, 56), (76, 63)], 'LM': [(98, 76), (82, 74), (73, 84), (74, 101)], 'RA': [(145, 66), (156, 70), (166, 78), (169, 87)],
          'T1': [(140, 52), (152, 46), (165, 45), (173, 52), (174, 57)], 'T2': [(145, 62), (155, 56), (165, 56), (171, 60)]}
R = Rig(BASE, (123, 64, 28, 22), CHAINS, reach=7)
FREE = ['LA', 'LM', 'RA', 'T1', 'T2']; LEGS = ['LG', 'RG', 'CL', 'CR']; ORDER = ['T1', 'T2', 'RA', 'RG', 'CR', 'CL', 'LM', 'LG', 'LA']
K = Kit(R, CHAINS, FREE, LEGS, ORDER, {'LA': 55, 'LM': 50, 'RA': 50, 'T1': 45, 'T2': 45})
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 24                                                     # 8 frames x 3 ticks; stance 16 ticks x speed 1.45 = ~23 px = 2A
GAIT = {'LG': ([(0, 8)], 11.6, 5), 'RG': ([(12, 20)], 11.6, 5), 'CL': ([(12, 20)], 5, 3), 'CR': ([(0, 8)], 5, 3)}
def walk(f):
    t = 3 * f; ph = 2 * math.pi * t / PERIOD
    tips = {k: foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t, PERIOD) for k, (w, A, H) in GAIT.items()}
    dy = 2 + round(1.2 * math.sin(2 * ph + 0.6)); roll = -3 + (-1.5 if 0 <= t % PERIOD < 8 else 1.5 if 12 <= t % PERIOD < 20 else 0)
    return K.pose((-1, dy, roll), tips, {'LA': 5, 'LM': 4, 'RA': -4, 'T1': -5, 'T2': -4}, ph, 3)
attack = K.prof([-.4, -.8, .7, 1, .8, .5, .2, 0], dx=20, dy=3, roll=9, w={'T1': .7, 'T2': .7})
high = K.prof([-.3, -.6, .5, .9, 1, .6, .25, 0], dx=12, dy=-4, roll=8, w={'LA': 1.2, 'RA': 1.2, 'LM': .6})
low = K.prof([-.4, -.8, .7, 1, .7, .4, .15, 0], dx=17, dy=6, roll=10, w={'LM': 1.2, 'LA': .8, 'T1': .5, 'T2': .5})
special1 = K.prof([-.3, -.6, -.9, -1, .5, 1, 1, .7, .35, 0], dx=24, dy=3, roll=11)
special2 = K.prof([-.4, -.8, -1, .6, 1, 1, .6, .3, 0], dx=8, dy=0, roll=6, w={'T1': 2.3, 'T2': 2.3, 'LA': .5, 'LM': .4, 'RA': .6})
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, {'walk': (8, walk), 'attack': (8, attack), 'high': (8, high), 'low': (8, low), 'special1': (10, special1), 'special2': (9, special2)})
