"""THE BUTCHER: a heavy hunched executioner (faces RIGHT, nativeFacing +1) carrying a huge cleaver on each arm. Cell 263x134, feet anchor (128,120).
Identity: heavy, deliberate steps with real weight transfer; the body drives every strike. Both cleaver arms are two-segment chains (shoulder -> blade) driven by shoulder and elbow angles (constant length, never rotated as one rigid stick from a single pivot while the body stays still: the torso leans and shifts with the swing).
Rig: tools/anim/rig2d.py, two 2-bone legs (IK) + two FK arms. python tools/anim/butcher.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (263, 134), (128, 120), 'butcher', 'butcher'
BASE = idle_base(DIR, TAG, CELL)
CHAINS = {'LR': [(100, 95), (92, 108), (88, 119)], 'LF': [(135, 92), (142, 106), (150, 117)],
          'AR': [(76, 62), (56, 74), (33, 124)], 'AF': [(158, 76), (188, 84), (222, 126)]}
R = Rig(BASE, (122, 66, 58, 40), CHAINS, reach={'default': 24, 'AR': 18, 'AF': 18}, overlap=7)
LEGS = ['LR', 'LF']; ORDER = ['AR', 'LR', 'LF', 'AF']
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 40
GAIT = {'LR': ([(0, 16)], 7, 3), 'LF': ([(20, 36)], 7, 3)}
def pose(body=(0, 0, 0), ar=(0, 0), af=(0, 0), lr=(0, 0), lf=(0, 0), tips=None, swing=None):
    t = {'LR': (FOOT['LR'][0] + lr[0], FOOT['LR'][1] - lr[1]), 'LF': (FOOT['LF'][0] + lf[0], FOOT['LF'][1] - lf[1])}; t.update(tips or {}); b = math.radians(body[2])
    ang = lambda n, o: [R.ang0[n][0] + b + math.radians(o[0]), R.ang0[n][1] + b + math.radians(o[0] + o[1])]
    angs = {'AR': ang('AR', ar), 'AF': ang('AF', af)}
    if swing:   # legs as rigid pendulums from the hip: both segments rotate by the same angle, so nothing bends at the ankle
        for k, d in zip(LEGS, swing): t.pop(k, None); angs[k] = [R.ang0[k][0] + b + math.radians(d), R.ang0[k][1] + b + math.radians(d)]
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': angs}
def walk(f, fwd=True):
    ph = 2 * math.pi * f / 8; sg = 1 if fwd else -1; sw = 16 * math.sin(ph) * sg
    # weight transfer: the body drops onto the planted leg, the cleavers swing against the stride (heavy pendulums); legs swing rigidly from the hip
    return pose((round(2.5 * math.sin(ph)), 2 + round(1.6 * abs(math.sin(ph))), 2.0 * math.sin(ph) * sg), ar=(6 * math.sin(ph + 0.6), 4 * math.sin(ph + 1.2)), af=(-6 * math.sin(ph + 0.6), -4 * math.sin(ph + 1.2)), swing=(sw, -sw))
def retreat(f): return walk(f, False)
def idle(f): ph = 2 * math.pi * f / 8; return pose((0, round(1.2 * math.sin(ph)), 0.7 * math.sin(ph + .4)), ar=(2 * math.sin(ph + 1), 1.5 * math.sin(ph + 1.6)), af=(-2 * math.sin(ph + 1), -1.5 * math.sin(ph + 1.6)))
def crouch(f): d = [4, 8, 10, 10][f]; return pose((0, d, 2 + f), ar=(4 * (f + 1) / 4, 6), af=(-4, -6))
def lowblock(f): d = [6, 10, 12, 12][f]; return pose((-2, d, 3), ar=(-20, -30), af=(-30, -10))
def block(f): g = [.4, .8, 1, 1][f]; return pose((-3 * g, 4 * g, 4 * g), ar=(-10 * g, -20 * g), af=(-50 * g, -20 * g))        # cleavers raised across the chest, body hunched behind them
def jump(f):
    L = [0, 6, 11, 12, 8, 1][f]; b = [(0, 6, 3), (0, -1, -2), (1, -4, -4), (1, -4, -2), (0, -2, 2), (0, 7, 4)][f]
    return pose(b, ar=(-14 * L / 12, -10 * L / 12), af=(-30 * L / 12, -20 * L / 12), lr=(0, L), lf=(0, L * 0.8))
def hit(f): g = [1, 1.3, .7, .25][f]; return pose((-8 * g, 1 * g, -6 * g), ar=(14 * g, 10 * g), af=(22 * g, 16 * g), lr=(0, 1), lf=(0, 1))
def guardbreak(f): g = [.6, 1, 1, .5][f]; return pose((-13 * g, 2 * g, -10 * g), ar=(30 * g, 20 * g), af=(40 * g, 25 * g), lf=(-6 * g, 4 * g))
def ko(f):
    g = [.1, .3, .55, .75, .9, 1, 1, 1][f]
    return pose((-14 * g, 22 * g, -4 * g * 2), ar=(35 * g, 10 * g), af=(25 * g, 5 * g), tips={'LR': (FOOT['LR'][0] - 6 * g, FOOT['LR'][1]), 'LF': (FOOT['LF'][0] + 4 * g, FOOT['LF'][1])})
def victory(f):
    ph = 2 * math.pi * f / 8; return pose((0, round(math.sin(ph)), -2 + math.sin(ph)), ar=(-60 - 6 * math.sin(ph), -20), af=(-75 + 6 * math.sin(ph), -20))
# ---- attacks: (body dx, dy, roll), rear arm (shoulder, elbow), front arm (shoulder, elbow), rear leg (dx, lift), front leg (dx, lift). + = backward/down, - = forward/up for arm angles.
def mk(table):
    def fn(f):
        b, ar, af, lr, lf = table[f]; return pose(b, ar, af, lr, lf)
    return fn
# angles: front cleaver rest points down-forward; NEGATIVE raises it (counter-clockwise), positive tucks it down/back. Windups raise, strikes swing forward-down, recoveries settle.
attack = mk([((-3, 2, -3), (-6, -6), (-30, -10), (0, 0), (0, 0)), ((-6, 3, -6), (-10, -8), (-62, -20), (-3, 0), (0, 0)),
             ((6, 2, 4), (8, 8), (-30, -6), (2, 0), (3, 2)), ((11, 1, 7), (14, 14), (-8, 4), (3, 0), (6, 0)), ((8, 1, 5), (8, 8), (-2, 6), (3, 0), (5, 0)), ((3, 0, 2), (3, 3), (0, 0), (0, 0), (2, 0))])
high = mk([((-2, 1, -3), (-6, -6), (-45, -20), (0, 0), (0, 0)), ((-4, 1, -5), (-10, -10), (-95, -30), (-2, 0), (0, 0)), ((-6, 0, -8), (-14, -12), (-125, -35), (-3, 0), (0, 0)), ((-6, 0, -9), (-14, -12), (-130, -35), (-3, 0), (0, 0)),
           ((9, 4, 8), (10, 12), (-40, -5), (3, 0), (5, 1)), ((7, 3, 6), (8, 8), (-8, 10), (3, 0), (4, 0)), ((3, 1, 3), (4, 4), (4, 4), (1, 0), (2, 0)), ((0, 0, 0), (0, 0), (0, 0), (0, 0), (0, 0))])
low = mk([((-2, 3, -2), (-4, -4), (20, 10), (0, 0), (0, 0)), ((-5, 6, -3), (-8, -6), (38, 14), (-3, 0), (0, 0)), ((-7, 8, -4), (-10, -8), (50, 16), (-4, 0), (0, 0)),
          ((8, 8, 6), (8, 8), (14, 6), (2, 0), (5, 1)), ((11, 7, 7), (10, 10), (-6, -2), (3, 0), (7, 1)), ((8, 5, 5), (8, 6), (-4, 0), (2, 0), (4, 0)), ((3, 2, 2), (3, 3), (4, 3), (0, 0), (1, 0)), ((0, 0, 0), (0, 0), (0, 0), (0, 0), (0, 0))])
# CRUSHING CHARGE: both cleavers raised and drawn back while the body coils, then a shoulder-first drive with both blades forward
special1 = mk([((-2, 4, -2), (-10, -8), (-20, -10), (0, 0), (0, 0)), ((-5, 8, -4), (-30, -10), (-50, -15), (-3, 0), (0, 0)), ((-8, 11, -6), (-50, -14), (-75, -20), (-4, 0), (0, 0)), ((-10, 12, -8), (-55, -14), (-80, -20), (-5, 0), (0, 0)),
               ((18, 6, 11), (-20, 0), (-40, 0), (6, 0), (9, 2)), ((24, 5, 12), (-22, 0), (-35, 0), (7, 0), (11, 0)), ((15, 3, 7), (-8, 0), (-14, 0), (4, 0), (7, 0)), ((6, 1, 3), (-3, 0), (-6, 0), (1, 0), (3, 0))])
ANIMS = {'idle': (8, idle), 'walk': (8, walk), 'crouch': (4, crouch), 'jump': (6, jump), 'attack': (6, attack), 'high': (8, high), 'low': (8, low), 'special1': (8, special1),
         'block': (4, block), 'lowblock': (4, lowblock), 'hit': (4, hit), 'guardbreak': (4, guardbreak), 'ko': (8, ko), 'victory': (8, victory)}
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
