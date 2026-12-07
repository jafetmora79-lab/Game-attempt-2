# NOTE: its sheets are no longer used (the rig tore the art); see tools/anim/leech_poses.py. Running this overwrites the artist's frames.
"""THE LEECH (and the first-fight Leech, same art): a plump grub with the ringed mouth at the RIGHT (nativeFacing +1) and five pairs of leg spurs. Joints measured on the approved idle frame (168x104, feet anchor (82,96)); cell widened to 200 so lunges never clip.
Identity: a crawling grub. The body NEVER lengthens or shortens: the five leg spurs step in a front-to-back wave (metachronal gait) while the whole body hunches and bobs; attacks coil the body back and the head ring pitches about the neck, then the body pounces as one piece.
Rig: tools/anim/rig2d.py (body ellipse + five 2-bone legs with IK + one rigid head chain). python tools/anim/leech.py"""
import math, os, sys, json, shutil
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (200, 104), (82, 96), 'leech', 'leech'
SRC = 'assets/source/leech_idle_approved.png'
if not os.path.exists(SRC): Image.open('assets/sprites/leech/idle.png').convert('RGBA').crop((0, 0, 168, 104)).save(SRC)
BASE = Image.new('RGBA', CELL, (0, 0, 0, 0)); BASE.alpha_composite(Image.open(SRC).convert('RGBA').crop((0, 0, 168, 104)), (0, 0))
CHAINS = {'L1': [(32, 70), (26, 82), (22, 93)], 'L2': [(52, 72), (49, 84), (49, 95)], 'L3': [(70, 76), (71, 86), (72, 95)], 'L4': [(98, 76), (102, 86), (104, 95)], 'L5': [(128, 80), (133, 88), (136, 93)],
          'H': [(108, 62), (142, 62)]}
R = Rig(BASE, (62, 56, 47, 38), CHAINS, reach=30)
LEGS = ['L1', 'L2', 'L3', 'L4', 'L5']; ORDER = ['L1', 'L3', 'L5', 'L2', 'L4', 'H']
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 16
GAIT = {'L5': ([(0, 4)], 10, 3), 'L4': ([(3, 7)], 10, 3), 'L3': ([(6, 10)], 10, 3), 'L2': ([(9, 13)], 10, 3), 'L1': ([(12, 16)], 10, 3)}
def pose(body=(0, 0, 0), head=0, tips=None, lift=0, ground=None):
    t = {k: (FOOT[k][0], FOOT[k][1] - (lift if k in ('L5', 'L4', 'L3') else lift * 0.6)) for k in LEGS}; t.update(tips or {})
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': {'H': [R.ang0['H'][0] + math.radians(body[2] + head)]}}
def walk(f, fwd=True):
    t = 2 * f; tips = {}
    for k, (w, A, H) in GAIT.items():
        x, y = foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t if fwd else (PERIOD - t) % PERIOD, PERIOD)
        tips[k] = (x if fwd else 2 * FOOT[k][0] - x, y)
    ph = 2 * math.pi * f / 8
    return pose((0, 1 + round(math.sin(ph * 1.0 + 0.5)), -1.5 * math.sin(ph) * (1 if fwd else -1)), -3 * math.sin(ph + 1.0), tips)
def retreat(f): return walk(f, False)
def idle(f):
    ph = 2 * math.pi * f / 16; return pose((0, round(0.9 * math.sin(ph)), 0.6 * math.sin(ph + 0.6)), 1.6 * math.sin(ph - 0.4))
def crouch(f): return pose((0, [3, 6, 8][f], 0), [2, 4, 5][f])
def lowblock(f): return pose((1, [5, 8, 10, 10][f], 1), [6, 10, 12, 12][f])
def block(f): g = (f + 1) / 4; return pose((-2 * g, 4 * g, 2 * g), 12 * g)
def jump(f):
    L = [0, 5, 10, 12, 9, 2][f]; b = [(0, 4, 3), (2, -1, -5), (3, -3, -6), (3, -3, -3), (2, -1, 2), (0, 4, 3)][f]
    return pose(b, [4, -8, -10, -4, 6, 8][f], lift=L)
def hit(f): g = [1, 1.25, .7, .3, 0][f]; return pose((-7 * g, 1 * g, -4 * g), -12 * g, lift=2 * g)
def guardbreak(f): g = [.6, 1, .9, .4][f]; return pose((-12 * g, 2 * g, -8 * g), -22 * g, lift=4 * g)
def ko(f):
    f = min(f, 7); g = [.1, .3, .5, .75, 1, 1, 1, 1][f]; tw = [0, 0, 0, 0, 0, 1, 0, -1][f] if f > 4 else 0
    b = (-5 * g + tw, 9 * g, -5 * (1 - g) - 2 * g); return pose(b, 28 * g + 2 * tw, lift=11 * g)
def attack(f):                   # seq 0,1,2,3,2,1,0 ; active 2-3 (contact peak at frame 3)
    P = [((-3, 2, -3), -8, 0), ((-7, 3, -6), -16, 0), ((9, -3, 3), 2, 3), ((15, 0, 6), 10, 3)][min(f, 3)]; return pose(P[0], P[1], lift=P[2])
def high(f):
    P = [((-3, 2, -4), -6, 0), ((-7, 3, -8), -14, 0), ((8, -5, -2), -12, 3), ((13, -7, -4), -18, 3)][min(f, 3)]; return pose(P[0], P[1], lift=P[2])
def low_(f):                     # 9 frames, seq 0..8 ; active 4-6
    P = [((-3, 2, -3), -8, 0), ((-6, 4, -2), -4, 0), ((-9, 6, 0), 4, 0), ((-4, 7, 3), 10, 0), ((12, 5, 9), 22, 3), ((15, 5, 10), 24, 3), ((13, 5, 9), 22, 3), ((8, 3, 5), 14, 1), ((3, 1, 2), 6, 0)][f]
    return pose(P[0], P[1], lift=P[2])
def special1(f):                 # PARASITIC LUNGE: rear drops, head rears far back, then the whole body launches forward off its legs and the head drives down to bite
    P = [((-5, 3, -5), -14, 0), ((-11, 5, -9), -24, 0), ((12, -3, 2), -4, 8), ((26, -3, 6), 16, 12), ((20, -2, 5), 12, 8), ((10, 0, 2), 5, 3), ((0, 0, 0), 0, 0)][f]
    return pose(P[0], P[1], lift=P[2])
def victory(f):
    ph = 2 * math.pi * f / 16; return pose((0, round(math.sin(ph)), -9 - 1.5 * math.sin(ph)), -10 + 3 * math.sin(ph + .5))
ANIMS = {'idle': (16, idle), 'walk': (8, walk), 'retreat': (8, retreat), 'crouch': (3, crouch), 'jump': (6, jump), 'attack': (7, attack), 'high': (7, high), 'low': (9, low_), 'special1': (7, special1),
         'block': (4, block), 'lowblock': (4, lowblock), 'hit': (5, hit), 'guardbreak': (4, guardbreak), 'ko': (9, ko), 'victory': (16, victory)}
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
