"""Stage VI, NEW final form (assets/source/stage6_new_sprite.png, from the approved concept): a three-eyed fanged crawler with four bone claws, two long back tentacles over the head and shoulder, and smaller tendrils.
Sprite 150x117 is placed in the 263x145 cell (offset OX,OY) with its lowest claw tip on the feet anchor (131,126). Faces LEFT (forward = -x).
Walk = diagonal claw gait; high = top tentacle arcs over the crown and slams down in front; mid = shoulder tentacle whips across at head height; low = both front claws rake along the ground. Specials are placeholders (to be redone).
python tools/anim/stage6.py"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from rig2d import Rig
from common import *
CELL, ANCHOR, TAG, DIR = (263, 145), (131, 126), 'stage6', 'specimen007'
OX, OY = 58, 10
spr = Image.open('assets/source/stage6_new_sprite.png').convert('RGBA'); BASE = Image.new('RGBA', CELL, (0, 0, 0, 0)); BASE.alpha_composite(spr, (OX, OY))
BASE.save('assets/source/stage6_idle_approved.png')
def P(*pts): return [(x + OX, y + OY) for x, y in pts]
CHAINS = {'FA': P((36, 56), (16, 64), (3, 92)), 'FB': P((38, 66), (22, 76), (24, 104)), 'RA': P((108, 60), (130, 66), (143, 103)), 'RB': P((98, 68), (108, 84), (102, 116)),
          'CL': P((80, 62), (74, 80), (64, 100)),
          'TA': P((104, 30), (116, 10), (135, 7), (147, 18), (140, 27)), 'TB': P((108, 44), (122, 35), (138, 35), (146, 46), (144, 58), (136, 65)),
          'TL': P((40, 42), (30, 30), (22, 30), (23, 40)), 'TD': P((92, 78), (96, 90), (86, 100), (84, 104)), 'TE': P((98, 80), (112, 84), (124, 80))}
R = Rig(BASE, (72 + OX, 48 + OY, 42, 40), CHAINS, reach=11, overlap=6)
FREE = ['TA', 'TB', 'TL', 'TD', 'TE', 'CL']; LEGS = ['FA', 'RB', 'FB', 'RA']; ORDER = ['TB', 'TA', 'TE', 'TD', 'RA', 'RB', 'CL', 'FB', 'FA', 'TL']
K = Kit(R, CHAINS, FREE, LEGS, ORDER, {})
FOOT = {k: CHAINS[k][-1] for k in LEGS}
PERIOD = 24
GAIT = {'FA': ([(0, 8)], 12.4, 4), 'RB': ([(0, 8)], 12.4, 4), 'FB': ([(12, 20)], 12.4, 4), 'RA': ([(12, 20)], 12.4, 4)}
def pose(body=(0, 0, 0), lift=None, amt=None, ph=0.0, lag=3.0, tips=None, front=None, angs=None):
    lift = lift or {}; t = {k: (FOOT[k][0] + lift.get(k, (0, 0))[0], FOOT[k][1] - lift.get(k, (0, 0))[1]) for k in LEGS}; t.update(tips or {})
    p = K.pose(body, t, amt or {}, ph, lag)
    if angs: p['angs'].update(angs)
    if front: p['front'] = front
    return p
def walk(f):
    t = 3 * f; ph = 2 * math.pi * t / PERIOD
    tips = {k: foot_target(w, A, H, FOOT[k][0], FOOT[k][1], t, PERIOD) for k, (w, A, H) in GAIT.items()}
    dy = 2 + round(1.3 * math.sin(2 * ph + 0.6)); roll = -2 + (1.2 if 0 <= t % PERIOD < 8 else -1.2 if 12 <= t % PERIOD < 20 else 0)
    p = K.pose((-1, dy, roll), tips, {'TA': -4, 'TB': -5, 'TL': 3, 'TD': -3, 'TE': -3}, ph, 3.5); return p
def idle(f):
    ph = 2 * math.pi * f / 8; return pose((0, round(1.0 * math.sin(ph)), 0), amt={'TA': 3 * math.sin(ph), 'TB': -3 * math.sin(ph + .6), 'TL': 4 * math.sin(ph + 1.2), 'TD': 3 * math.sin(ph + 2), 'TE': 3 * math.sin(ph + 3), 'CL': 2 * math.sin(ph)}, ph=ph, lag=2.5)
CR = [4, 8, 10]
def crouch(f): return pose((0, CR[f], 0), amt={'TA': -6, 'TB': -6}, lag=1.5)
def lowblock(f): return pose((2, CR[f] + 2, 0), tips={'FA': (FOOT['FA'][0] + 14 * (f + 1) / 3, FOOT['FA'][1] - 3), 'FB': (FOOT['FB'][0] + 10 * (f + 1) / 3, FOOT['FB'][1])}, amt={'TA': 15, 'TB': 12}, lag=1.5)
def jump(f):
    L = [0, 6, 12, 15, 15, 11, 4, 0][f]; return pose((0, 0, 0), lift={k: (0, L) for k in LEGS}, amt={'TA': 8 * (L / 15), 'TB': 6 * (L / 15), 'TL': -6 * (L / 15)}, ph=f * 0.7, lag=3)
def block(f):
    g = (f + 1) / 3; return pose((3 * g, 3 * g, 2 * g), tips={'FA': (FOOT['FA'][0] + 18 * g, FOOT['FA'][1] - 26 * g), 'FB': (FOOT['FB'][0] + 12 * g, FOOT['FB'][1] - 16 * g)}, amt={'TA': 40 * g, 'TB': 30 * g, 'TL': 25 * g}, lag=1.5)
def hit(f):
    b = [(7, 1, 7), (9, 2, 9), (6, 1, 6), (3, 0, 3), (1, 0, 1)][f]; return pose(b, lift={'FA': (0, 2), 'FB': (0, 2)}, amt={'TA': -12 * (1 - f / 4), 'TB': -14 * (1 - f / 4), 'TL': 14 * (1 - f / 4), 'TD': -10 * (1 - f / 4)}, ph=f, lag=4)
def guardbreak(f):
    b = [(6, 1, 6), (10, 3, 11), (12, 4, 13), (10, 3, 10), (6, 1, 5)][f]; s = [0.5, 1, 1, .8, .4][f]
    return pose(b, tips={'FA': (FOOT['FA'][0] - 6 * s, FOOT['FA'][1] - 14 * s), 'FB': (FOOT['FB'][0] - 10 * s, FOOT['FB'][1] - 10 * s)}, amt={'TA': -30 * s, 'TB': -34 * s, 'TL': 30 * s, 'TD': -22 * s, 'TE': -20 * s}, ph=f, lag=5)
def ko(f):
    g = [0.15, .4, .7, .9, 1, 1, 1][f]; return pose((8 * g, 30 * g, 22 * g), lift={k: (0, 22 * g) for k in LEGS}, amt={'TA': -35 * g, 'TB': -40 * g, 'TL': 30 * g, 'TD': -25 * g, 'TE': -25 * g}, lag=2 * (1 - g) + .5)
def victory(f):
    ph = 2 * math.pi * f / 8; s = math.sin(ph)
    return pose((0, -3 + round(s), 0), lift={'FA': (0, 8), 'FB': (0, 4)}, tips={'FA': (FOOT['FA'][0] - 4, FOOT['FA'][1] - 20 - 3 * s)}, amt={'TA': 40 + 8 * s, 'TB': 35 - 8 * s, 'TL': -20, 'TD': 10 * s, 'TE': 8 * s}, ph=ph, lag=5)
# ---- tentacle strikes: the weapon tentacle is bent along a circular arc from its (sliding) root toward a target; blended with its rest curl
def lerp_ang(a, b, w):
    d = (b - a + math.pi) % (2 * math.pi) - math.pi; return a + d * w
def arc_angs(n, hip, tgt, bend):
    L = sum(R.len[n]); dx, dy = tgt[0] - hip[0], tgt[1] - hip[1]; d = max(0.35 * L, min(L * 0.999, math.hypot(dx, dy))); a = math.atan2(dy, dx); lo, hi = 0.0, 2 * math.pi - 0.1
    for _ in range(40):
        m = (lo + hi) / 2
        if (m / (2 * math.sin(m / 2)) if m > 1e-6 else 1) < L / d: lo = m
        else: hi = m
    th = bend * (lo + hi) / 2; out = []; s = 0
    for l in R.len[n]: out.append(a - th / 2 + th * (s + l / 2) / L); s += l
    return out
def strike(n, seq, bend, body, slide=30, extra=None):
    """seq[f] = ((x, y) target in sprite coords, w, claws); w blends the arc over the rest curl; the root slides forward by `slide` px at full strike; the claws dict gives per-frame leg lift/forward offsets"""
    def fn(f):
        (tx, ty), w, cl = seq[f]; b = body[f]; r0 = R.rest[n][0]; hip = (r0[0] + b[0] - slide * w * (w > 0.95), r0[1] + b[1])
        arc = arc_angs(n, hip, (tx + OX, ty + OY), bend); rest = [a + math.radians(b[2]) for a in R.ang0[n]]
        p = pose(b, lift=cl, amt={}, ph=f * .5, lag=2.0, front=[n], angs={n: [lerp_ang(r, a, w) for r, a in zip(rest, arc)]})
        p['hips'] = {n: hip}
        return p
    return fn
BK, FWD, N0 = (5, 1, 3), (-9, 0, -5), (0, 0, 0)
BODY = [BK, (7, 2, 4), FWD, (-12, 0, -6), (-10, 0, -5), (-5, 0, -3), (-2, 0, -1), N0]
NC = {}
attack = strike('TB', [((136, 30), .8, NC), ((142, 20), 1, NC), ((60, 36), 1, NC), ((8, 46), 1, NC), ((14, 46), 1, NC), ((60, 40), .6, NC), ((110, 40), .3, NC), ((146, 46), 0, NC)], -1, BODY)
high = strike('TA', [((130, 10), .8, NC), ((140, -6), 1, NC), ((70, -16), 1, NC), ((22, 10), 1, NC), ((18, 18), 1, NC), ((60, 4), .6, NC), ((110, 6), .3, NC), ((147, 18), 0, NC)], 1, BODY)
def low(f):
    prog = [-.5, -1, .8, 1, .8, .4, .15, 0][f]; fw = max(prog, 0); bk = max(-prog, 0); b = [(4, 3, 2), (6, 6, 3), (-6, 7, -3), (-9, 7, -4), (-7, 6, -3), (-3, 3, -1), (-1, 1, 0), N0][f]
    tips = {'FA': (FOOT['FA'][0] + 8 * bk - 22 * fw, FOOT['FA'][1] - 8 * bk - 4 * fw), 'FB': (FOOT['FB'][0] + 10 * bk - 20 * fw, FOOT['FB'][1] - 10 * bk - 2 * fw)}
    return pose(b, tips=tips, amt={'TD': 30 * fw, 'TE': 24 * fw, 'TA': -10 * bk, 'TB': -8 * bk}, ph=f * .6, lag=2.5)
def sp(vals, dx):   # placeholder specials (redone later): a plain body lunge
    return lambda f: pose((-dx * vals[f], 2 * abs(vals[f]), -6 * vals[f]), amt={'TA': 20 * vals[f], 'TB': 18 * vals[f], 'TL': 10 * vals[f]}, lag=2)
special1 = sp([-.3, -.6, -.9, -1, .5, 1, 1, .7, .35, 0], 18); special2 = sp([-.4, -.8, -1, .6, 1, 1, .6, .3, 0], 8)
ANIMS = {'idle': (8, idle), 'walk': (8, walk), 'crouch': (3, crouch), 'jump': (8, jump), 'attack': (8, attack), 'high': (8, high), 'low': (8, low), 'special1': (10, special1), 'special2': (9, special2),
         'block': (3, block), 'lowblock': (3, lowblock), 'hit': (5, hit), 'guardbreak': (5, guardbreak), 'ko': (7, ko), 'victory': (8, victory)}
if __name__ == '__main__': export(TAG, DIR, CELL, ANCHOR, R, ANIMS)
