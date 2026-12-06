"""THE RAVAGER: feral quadruped predator (faces RIGHT after mirroring the approved art, nativeFacing +1). Cell 240x150, feet anchor (120,138). Local rig only (tools/anim/rig2d.py).
Identity: a powerful animal - the spine compresses and extends, shoulders and hips drive the gait, the tail counterbalances, the jaw works. Four 2-bone IK legs (near/far fore and hind), one rigid head chain,
a separate jaw and a three-bone tail. Non-attack animations only; attack/high/low/special1/special2/block/lowblock/counter are placeholder sheets (idle frame 0). python tools/anim/ravager.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (240, 150), (120, 138), 'ravager', 'ravager'
BASE = Image.open('assets/source/ravager_idle_approved.png').convert('RGBA')
CHAINS = {'LR': [(90, 80), (68, 102), (62, 124)], 'LRb': [(105, 92), (108, 108), (116, 124)], 'LF': [(125, 78), (138, 100), (148, 122)], 'LFb': [(160, 88), (175, 104), (190, 122)],
          'T': [(90, 78), (50, 84), (34, 56), (70, 34)], 'H': [(156, 68), (178, 58), (188, 40)], 'J': [(170, 84), (186, 96), (196, 104)]}
R = Rig(BASE, (118, 64, 40, 28), CHAINS, reach={'default': 22, 'T': 20, 'H': 30, 'J': 14}, overlap=4)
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

LEGS = ['LR', 'LRb', 'LF', 'LFb']; FOOT = {k: CHAINS[k][-1] for k in LEGS}; ORDER = ['LRb', 'LFb', 'T', 'LR', 'LF', 'H', 'J']; FRONT = ['LR', 'LF', 'H', 'J']
def pose(body=(0, 0, 0), step=None, head=0, jaw=0, tail=(0, 0, 0)):
    t = {}
    for k in LEGS: dx, lf = (step or {}).get(k, (0, 0)); t[k] = (FOOT[k][0] + dx, FOOT[k][1] - lf)
    b = math.radians(body[2]); h = math.radians(head); j = math.radians(head + jaw)
    angs = {'H': [R.ang0['H'][0] + b + h, R.ang0['H'][1] + b + h], 'J': [R.ang0['J'][0] + b + j, R.ang0['J'][1] + b + j], 'T': [a + b + math.radians(d) for a, d in zip(R.ang0['T'], tail)]}
    return {'body': body, 'tips': t, 'order': ORDER, 'angs': angs, 'front': FRONT}
def gait(f, n, ph, S=17, L=11):
    u = ((f / n) + ph) % 1.0
    if u < 0.55: return (S - 2 * S * u / 0.55, 0)
    v = (u - 0.55) / 0.45; return (-S + 2 * S * v, L * math.sin(math.pi * v))
def legs(f, n, S, L, ph0=0.0, sgn=1):
    d = {'LR': gait(f, n, ph0, S, L), 'LFb': gait(f, n, ph0 + 0.04, S, L), 'LF': gait(f, n, ph0 + 0.5, S, L), 'LRb': gait(f, n, ph0 + 0.54, S, L)}
    return {k: (sgn * v[0], v[1]) for k, v in d.items()}
def walk(f, n=10):
    ph = 2 * math.pi * f / n; return pose((0, round(1.5 * abs(math.sin(ph))), 1.4 * math.sin(2 * ph)), legs(f, n, 17, 11), head=2 * math.sin(ph + 1), jaw=2, tail=(6 * math.sin(ph), 9 * math.sin(ph - .6), 12 * math.sin(ph - 1.2)))
def run(f, n=10):
    ph = 2 * math.pi * f / n; comp = math.sin(ph); return pose((round(3 * comp), round(-2 + 4 * abs(comp))), legs(f, n, 18, 14), head=-4 + 3 * math.sin(ph + .5), jaw=7, tail=(10 * math.sin(ph - .4), 16 * math.sin(ph - 1), 22 * math.sin(ph - 1.6))) if False else \
        pose((round(3 * comp), round(-2 + 4 * abs(comp)), 5 * comp), legs(f, n, 18, 14), head=-4 + 3 * math.sin(ph + .5), jaw=7, tail=(10 * math.sin(ph - .4), 16 * math.sin(ph - 1), 22 * math.sin(ph - 1.6)))
def retreat(f):
    n = 8; ph = 2 * math.pi * f / n; return pose((0, round(1.2 * abs(math.sin(ph))), -1 * math.sin(2 * ph)), legs(f, n, 10, 8, 0, -1), head=3, jaw=3, tail=(-5 * math.sin(ph), -8 * math.sin(ph - .6), -10 * math.sin(ph - 1.2)))
def idle(f):
    ph = 2 * math.pi * f / 8; br = math.sin(2 * ph)    # rapid breathing (two breaths per cycle), twitching tail, restless jaw
    return pose((0, round(0.8 * br), 0.5 * br), None, head=1.5 * math.sin(ph + 1) + 1, jaw=3 * max(0, math.sin(ph * 3)), tail=(4 * math.sin(ph), 8 * math.sin(ph - .8), 14 * math.sin(ph - 1.6)))
def dashprep(f):
    g = ease(min(1, f / 4)); return pose((-4 * g, round(8 * g), 5 * g), {'LR': (-8 * g, 0), 'LRb': (-6 * g, 0), 'LF': (6 * g, 0), 'LFb': (8 * g, 0)}, head=8 * g, jaw=6 * g, tail=(-8 * g, -14 * g, -20 * g))
def crouch(f): g = [.3, .7, 1, 1][f]; return pose((0, round(14 * g), 3 * g), {'LR': (-5 * g, 0), 'LRb': (-4 * g, 0), 'LF': (6 * g, 0), 'LFb': (7 * g, 0)}, head=8 * g, tail=(-6 * g, -10 * g, -14 * g))
def jump(f):
    L = [0, 7, 14, 17, 17, 14, 9, 3][f]; return dict(air=f != 0, **pose((0, 0, [4, -4, -7, -3, 2, 5, 6, 2][f]), {'LR': (-8, L), 'LRb': (-6, L), 'LF': (8, L * .9), 'LFb': (10, L * .9)}, head=[4, -2, -8, -5, 0, 3, 5, 3][f], jaw=[0, 6, 9, 6, 2, 0, 0, 0][f], tail=(-8, -14, -18)))
def landing(f):
    d = [10, 13, 8, 4, 1, 0][f]; return pose((2, d, [-3, -4, -2, -1, 0, 0][f]), {'LF': (3, 0), 'LFb': (5, 0), 'LR': (-2 * d / 10, 0), 'LRb': (-1, 0)}, head=[6, 8, 4, 2, 0, 0][f], jaw=3, tail=(4, 8, 12))
def hit(f):
    g = [1, 1.3, .6, .15][f]; return pose((-6 * g, round(2 * g), -4 * g), {'LF': (-3 * g, 0), 'LFb': (-3 * g, 0)}, head=-10 * g, jaw=8 * g, tail=(8 * g, 14 * g, 18 * g))
def heavyhit(f):
    g = [1, 1.4, 1.5, 1.1, .55, .15][f]; w = math.sin(f * 2.2) * 3
    return pose((-12 * g, round(4 * g), -8 * g), {'LF': (-7 * g, 3 * g), 'LFb': (-6 * g + w, 0), 'LR': (-4 * g, 0), 'LRb': (-5 * g, 2 * g)}, head=-16 * g, jaw=10 * g, tail=(12 * g, 20 * g, 24 * g))
def exhaustion(f):
    ph = 2 * math.pi * f / 8; p = 0.5 + 0.5 * math.sin(ph); return pose((0, round(9 + 2 * p), 5 + 1.5 * p), {'LR': (-5, 0), 'LRb': (-3, 0), 'LF': (4, 0), 'LFb': (6, 0)}, head=14 + 2 * p, jaw=6 * p, tail=(-4, -8, -10))
def guardbreak(f):
    g = [.4, 1, 1.15, 1.1, .6, .2][f]; return pose((-6 * g, round(-3 * g), -9 * g), {'LF': (8 * g, 5 * g), 'LFb': (10 * g, 4 * g), 'LR': (-6 * g, 0), 'LRb': (-5 * g, 0)}, head=-12 * g, jaw=11 * g, tail=(10 * g, 16 * g, 20 * g))
def intro(f):
    if f < 5: return walk((f * 2) % 10)
    g = ease(min(1, (f - 5) / 3)); return pose((0, round(-3 * g), -9 * g), {'LF': (3 * g, 4 * g), 'LFb': (5 * g, 3 * g)}, head=-18 * g, jaw=14 * g, tail=(6 * g, 12 * g, 16 * g))
def victory(f):
    ph = 2 * math.pi * f / 10; up = 0.5 - 0.5 * math.cos(ph); claw = max(0, math.sin(ph * 2)); return pose((0, round(-3 * up), -10 * up), {'LF': (6 * up - 4 * claw, 10 * up + 3 * claw), 'LFb': (8 * up, 4 * up)}, head=-16 * up, jaw=14 * up, tail=(8 * up, 14 * up, 18 * up))
def ko(f):
    g = [.1, .22, .38, .52, .66, .78, .88, .95, 1, 1][f]; e = ease(g); fall = ease(max(0, (g - .35) / .65))
    return pose((round(-8 * g), round(28 * fall + 4 * g), -16 * fall), {'LF': (-4 * e, 0), 'LFb': (2 * e, 0), 'LR': (-6 * e, 0), 'LRb': (-3 * e, 0)}, head=18 * g, jaw=-3 * g, tail=(-12 * g, -22 * g, -30 * g))
def placeholder(n): return lambda f: idle(0)
ANIMS = {'idle': (8, idle), 'walk': (10, walk), 'run': (10, run), 'retreat': (8, retreat), 'crouch': (4, crouch), 'dashprep': (6, dashprep), 'jump': (8, jump), 'landing': (6, landing), 'hit': (4, hit), 'heavyhit': (6, heavyhit),
         'exhaustion': (8, exhaustion), 'guardbreak': (6, guardbreak), 'intro': (10, intro), 'victory': (10, victory), 'ko': (10, ko),
         'attack': (6, placeholder(6)), 'high': (6, placeholder(6)), 'low': (6, placeholder(6)), 'special1': (14, placeholder(14)), 'special2': (10, placeholder(10)), 'block': (6, placeholder(6)), 'lowblock': (6, placeholder(6)), 'counter': (8, placeholder(8))}
if __name__ == '__main__':
    for n in ANIMS:
        p = f'assets/sprites/{DIR}/{n}.png'
        if not os.path.exists(p): Image.new('RGBA', CELL).save(p)
    export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
