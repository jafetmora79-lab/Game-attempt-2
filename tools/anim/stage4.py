"""Stage IV (Devourer, armoured): heavy crowned carapace on three ground legs (left, centre, right) with two big arms. 204x116 cell, feet anchor (115,97), faces LEFT (forward = -x).
Walk = heavy tripod stomp: the left and right legs plant together while the centre leg steps; low lift, small bob. python tools/anim/stage4.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (204, 116), (115, 97), 'stage4', 'stage4'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'LL': [(96, 70), (85, 74), (79, 96)], 'CL': [(121, 72), (127, 84), (133, 96)], 'RL': [(138, 66), (151, 75), (155, 91)],
          'LA': [(96, 48), (86, 35), (76, 45), (72, 58), (70, 75)], 'RA': [(140, 52), (152, 52), (159, 62), (160, 72)]}
R = Rig(BASE, (123, 46, 27, 26), CHAINS, reach=7)
FREE = ['LA', 'RA']; LEGS = ['LL', 'CL', 'RL']; ORDER = ['RA', 'LA', 'RL', 'CL', 'LL']
K = Kit(R, CHAINS, FREE, LEGS, ORDER, {'LA': 50, 'RA': 45})
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 24                                                     # 8 frames x 3 ticks; stance 16 ticks x speed 1.3 = ~21 px = 2A
GAIT = {'LL': ([(0, 8)], 10.4, 4), 'RL': ([(0, 8)], 10.4, 4), 'CL': ([(12, 20)], 10.4, 4)}
def walk(f):
    t = 3 * f; ph = 2 * math.pi * t / PERIOD
    tips = {k: foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t, PERIOD) for k, (w, A, H) in GAIT.items()}
    dy = 2 + round(1.5 * math.sin(2 * ph + 0.6)); roll = -2.5 + (1.5 if 0 <= t % PERIOD < 8 else -1.5 if 12 <= t % PERIOD < 20 else 0)
    return K.pose((-1, dy, roll), tips, {'LA': 5, 'RA': -4}, ph, 3)
attack = K.prof([-.4, -.8, .7, 1, .8, .5, .2, 0], dx=18, dy=4, roll=8, w={'RA': .8})
high = K.prof([-.3, -.6, .5, .9, 1, .6, .25, 0], dx=10, dy=-3, roll=7, w={'LA': 1.2, 'RA': 1.2})
low = K.prof([-.4, -.8, .7, 1, .7, .4, .15, 0], dx=15, dy=6, roll=9, w={'LA': 1.1, 'RA': .6})
special1 = K.prof([-.3, -.6, -.9, -1, .5, 1, 1, .7, .35, 0], dx=22, dy=3, roll=10)
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, {'walk': (8, walk), 'attack': (8, attack), 'high': (8, high), 'low': (8, low), 'special1': (10, special1)})
