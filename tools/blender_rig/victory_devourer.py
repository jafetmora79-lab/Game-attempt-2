"""Victory displays for the first three Devourer forms (Level 2, Stage III, Stage IV), faces LEFT.

Predatory threat displays, not celebrations. 30 frames (2.5 s at 83 ms): anticipation 0-4, expansion 5-13,
signature move 14-21, dominant hold 22-25, recovery 26-29. Frame 0 and frame 29 are the combat stance (the form's
idle frame 0), so the loop starts and ends on it.

Every pose is a spec for rigmath.solve (body, limb tip offsets for the planted two-bone IK claws, tentacle curls in
degrees per bone). Safe ranges (SAFE_*) are clamped when a pose is built and checked again by qa_victory.py.
"""
import copy
import math
import os

import numpy as np

from rigmath import BONES, CHAINS, TAU, ang, wrap

N = 30
MS = 83
PHASES = dict(anticipation=(0, 4), expansion=(5, 13), signature=(14, 21), hold=(22, 25), recovery=(26, 29))


def sm(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def key(f, pts):
    """eased piecewise value through (frame, value) keys"""
    if f <= pts[0][0]:
        return pts[0][1]
    for (f0, v0), (f1, v1) in zip(pts, pts[1:]):
        if f <= f1:
            return v0 + (v1 - v0) * sm((f - f0) / float(f1 - f0))
    return pts[-1][1]


def bump(f, a, b, power=1.0):
    u = (f - a) / float(b - a)
    return math.sin(math.pi * u) ** power if 0.0 <= u <= 1.0 else 0.0


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def lerp_spec(a, b, t):
    """spec a at t=0 -> spec b at t=1 (body, limb offsets, tentacle curls)"""
    s = copy.deepcopy(a)
    s['body'] = tuple(x + (y - x) * t for x, y in zip(a['body'], b['body']))
    for n, v in b['limb'].items():
        o = a['limb'].get(n, (0, 0, 0))
        s['limb'][n] = tuple(x + (y - x) * t for x, y in zip(o, v))
    for n, v in b['tent'].items():
        o = a['tent'].get(n, dict(curl=[0.0] * len(v['curl'])))['curl']
        s['tent'][n] = dict(curl=[x + (y - x) * t for x, y in zip(o, v['curl'])])
    return s


def unfurl_deltas(name, target_deg):
    """curls that straighten a curled chain along target_deg: bone 0 turns onto the target, every later bone undoes the
    turn the painted curve made between it and its parent, so the chain opens progressively from the root."""
    bones = CHAINS[name]['bones']
    a = [ang(np.subtract(BONES[b]['tail'], BONES[b]['head'])) for b in bones]
    return [wrap(target_deg - a[0])] + [wrap(a[i - 1] - a[i]) for i in range(1, len(bones))]


class Builder:
    """base = the form's idle frame 0 spec. Adds clamped deltas."""

    def __init__(self, base, limb_safe=None, curl_safe=48.0):
        self.base = base
        self.limb_safe = limb_safe or {}
        self.curl_safe = curl_safe

    def spec(self, body=(0, 0, 0), limbs=None, tents=None):
        s = copy.deepcopy(self.base)
        s['body'] = tuple(b + d for b, d in zip(s['body'], body))
        for n, (dx, dy) in (limbs or {}).items():
            (x0, x1), (y0, y1) = self.limb_safe.get(n, ((-99, 99), (-99, 99)))
            o = s['limb'].get(n, (0, 0, 0))
            s['limb'][n] = (o[0] + clamp(dx, x0, x1), o[1] + clamp(dy, y0, y1), 0)
        for n, c in (tents or {}).items():
            cur = s['tent'].get(n, dict(curl=[0.0] * len(c)))['curl']
            s['tent'][n] = dict(curl=[clamp(x + d, -self.curl_safe, self.curl_safe) for x, d in zip(cur, c)])
        return s


# ----------------------------------------------------------------------------------------------- LEVEL 2: small, nervous spider
LIMB_SAFE_STAGE2 = {'legUL': ((-18, 2), (-8, 10)), 'legUR': ((-2, 18), (-8, 10)),
                    'legLL': ((-4, 4), (-2, 2)), 'legLR': ((-4, 4), (-2, 2)), 'legC': ((-2, 2), (-2, 2))}


def stage2(base):
    b = Builder(base, LIMB_SAFE_STAGE2)

    def victory(f):
        # 1 stance, 2 lower the body on planted claws, 3 spread the outer claws, 4 rise on extended legs,
        # 5 two short twitches, 6 hold, 7 return
        dy = key(f, [(0, 0), (4, 3.5), (7, 3.5), (13, -0.2), (25, -0.2), (29, 0)])     # the painted legs are already fully extended: rise = straighten back up
        spread = key(f, [(0, 0), (4, 0), (11, 1), (25, 1), (29, 0)])
        tw = bump(f, 14, 17, 1.5) + bump(f, 18, 21, 1.5)
        twb = bump(f, 15, 18, 1.5) + bump(f, 19, 22, 1.5)         # the right claw trails the left by a frame
        breath = 0.5 * math.sin(TAU * (f - 22) / 8.0) * bump(f, 21, 27)
        body = (0, dy + breath, 1.0 * spread - 0.6 * tw)
        limbs = {'legUL': (-8.5 * spread + 2 * tw, -2 * spread + 4 * tw), 'legUR': (8.5 * spread - 2 * twb, -2 * spread + 4 * twb)}
        flare = spread * (1.0 + 0.5 * tw)
        tents = {'hornL': [-3 * flare, -3 * flare, -4 * flare], 'hornR': [2 * flare, 3 * flare, 3 * flare, 3 * flare, 3 * flare]}
        return b.spec(body, limbs, tents)
    return victory


# ----------------------------------------------------------------------------------------------- STAGE III: tentacled frenzy
STAGE3_TENT = {   # name: (target direction deg, fraction of the full unfurl, start frame, bone lag in frames)
    'tTL': (-128.0, 0.85, 5.0, 0.7),
    'tTR': (-52.0, 0.85, 7.0, 0.7),
    'tMR': (-8.0, 0.15, 6.0, 0.4),
    'tS': (24.0, 0.35, 9.0, 0.6),
}
LIMB_SAFE_STAGE3 = {'Lup': ((-8, 4), (-4, 4)), 'Llow': ((-5, 5), (-2, 2)), 'C1': ((-2, 2), (-2, 2)), 'Rl': ((-4, 8), (-3, 4))}


def stage3(base):
    b = Builder(base, LIMB_SAFE_STAGE3)
    delta = {n: unfurl_deltas(n, t[0]) for n, t in STAGE3_TENT.items()}

    def victory(f):
        # 2 compress the torso, 3-4 unfurl upper and side tentacles root-to-tip, 5 curling wave, 6 pulsation, 7 hold, 8 retract
        dy = key(f, [(0, 0), (4, 3.5), (7, 2.5), (13, 0.0), (29, 0)])
        pulse = 1.2 * (0.5 - 0.5 * math.cos(TAU * (f - 14) / 4.0)) * bump(f, 13, 22, 0.5)
        spread = key(f, [(0, 0), (6, 0), (12, 1), (25, 1), (29, 0)])
        tents = {}
        for i, (n, (target, cap, start, lag)) in enumerate(STAGE3_TENT.items()):
            if os.environ.get('VT') and n not in os.environ['VT'].split(','):
                continue
            nb = len(CHAINS[n]['bones'])
            curl = []
            for j in range(nb):
                opening = sm((f - start - lag * j) / 5.0)
                closing = sm((f - 24.0 - 0.25 * j) / 4.0)
                u = cap * opening * (1.0 - closing)
                wave_amp = (4 + 10 * (j + 1) / nb) * bump(f, 13 + i, 25, 0.6) * (0.55 if n in ('tMR', 'tS') else 1.0)
                wv = wave_amp * math.sin(TAU * (f - 14 - 2 * i) / 8.0 - 0.9 * j)
                curl.append(u * delta[n][j] + wv)
            tents[n] = curl
        limbs = {'Lup': (-4.5 * spread, -1.5 * spread), 'Rl': (3 * spread, 0)}
        body = (0, dy + pulse, 0.8 * math.sin(TAU * (f - 14) / 8.0) * bump(f, 13, 22))
        return b.spec(body, limbs, tents)
    return victory


# ----------------------------------------------------------------------------------------------- STAGE IV: armoured territorial slam
LIMB_SAFE_STAGE4 = {'A': ((-8, 4), (-6, 8)), 'B': ((-8, 6), (-14, 2)), 'E': ((-4, 8), (-4, 3)), 'F': ((-4, 8), (-14, 2)), 'G': ((-4, 8), (-6, 6))}


def stage4(base):
    b = Builder(base, LIMB_SAFE_STAGE4)

    def slam(f, a, c, rise=11.0):
        """lift over frames a..a+2, strike on c; returns (lift 0..1, impact decay 0..1)"""
        lift = sm((f - a) / 2.0) * (1.0 - (1.0 if f >= c else 0.0)) if f <= c else 0.0
        hit = math.exp(-1.1 * (f - c)) * math.cos(1.2 * (f - c)) if f >= c else 0.0
        return lift, max(hit, -0.35)

    def victory(f):
        # 2 widen the stance, 3 lower, 4 extend and raise the shell, 5-7 slam front-left then front-right, 8 recoil,
        # 9 hold the dominant stance, 10 return
        wide = key(f, [(0, 0), (3, 1), (25, 1), (29, 0)])
        dy = key(f, [(0, 0), (3, 4.5), (6, 4.5), (12, 1.5), (25, 1.5), (29, 0)])     # legs are painted fully extended: lower, then straighten
        l1, h1 = slam(f, 13, 16)
        l2, h2 = slam(f, 18, 21)
        shake = 2.6 * (max(h1, 0) + max(h2, 0)) if f <= 24 else 0.0
        breath = 0.4 * math.sin(TAU * (f - 22) / 8.0) * bump(f, 21, 27)
        body = (0, dy + shake + abs(breath), 0.9 * (h1 - h2))
        limbs = {'A': (-4 * wide, 0), 'B': (-2.5 * wide - 1.5 * l1, -6 * l1), 'E': (2.5 * wide, 0), 'F': (3 * wide + 1.5 * l2, -6 * l2), 'G': (3 * wide, 0)}
        return b.spec(body, limbs)
    return victory


# ----------------------------------------------------------------------------------------------- LEVEL 1: small round specimen
STAGE1_TENT = {'tA': (-100, 0.9, 5, 0.9), 'tUL': (-125, 0.9, 3, 0.9), 'tML': (-170, 0.8, 4, 0.9), 'tR': (-20, 0.8, 4, 0.9)}   # target heading deg, cap, start frame, lag per bone


def stage1(base):
    """bristle display: the body drops, every arm and the antenna unfurl outward root to tip, a ripple runs along them
    while the legs splay, hold, then everything folds back"""
    b = Builder(base, curl_safe=48)
    delta = {n: unfurl_deltas(n, t[0]) for n, t in STAGE1_TENT.items()}
    legs = {'gL1': (-1.0, 0.0), 'gL2': (-0.6, 0.0), 'gC': (0.0, 0.0), 'gR': (1.0, 0.0)}

    def victory(f):
        dy = key(f, [(0, 0), (4, 2.5), (7, 2.0), (13, 0.0), (29, 0)])
        pulse = 0.9 * (0.5 - 0.5 * math.cos(TAU * (f - 14) / 4.0)) * bump(f, 13, 22, 0.5)
        tents = {}
        for i, (n, (target, cap, start, lag)) in enumerate(STAGE1_TENT.items()):
            nb = len(CHAINS[n]['bones'])
            curl = []
            for j in range(nb):
                opening = sm((f - start - lag * j) / 5.0)
                closing = sm((f - 24.0 - 0.25 * j) / 4.0)
                u = cap * opening * (1.0 - closing)
                wv = (3 + 7 * (j + 1) / nb) * bump(f, 13 + i, 25, 0.6) * math.sin(TAU * (f - 14 - 2 * i) / 8.0 - 0.9 * j)
                curl.append(u * delta[n][j] + wv)
            tents[n] = curl
        splay = key(f, [(0, 0), (6, 0), (12, 1), (25, 1), (29, 0)])
        for n, (sx, _) in legs.items():
            nb = len(CHAINS[n]['bones'])
            tents[n] = [sx * 14 * splay * (1 - 0.4 * j) for j in range(nb)]
        return b.spec((0, dy + pulse, 0.6 * math.sin(TAU * (f - 14) / 8.0) * bump(f, 13, 22)), None, tents)
    return victory


BUILDERS = {'stage1': stage1, 'stage2': stage2, 'stage3': stage3, 'stage4': stage4}


def victory_anim(monster, idle0):
    fn = BUILDERS[monster](idle0)
    return fn, [MS] * N


def hold_idle(monster, idle0, n=16):
    """Subtle victory idle for a result screen that stays up: predatory stillness. The dominant pose at 30 % with a slow
    breath, starting and ending on the combat stance so the loop is seamless."""
    fn = BUILDERS[monster](idle0)
    hold = fn(24)

    def vidle(f):
        t = 0.30 * (0.5 - 0.5 * math.cos(TAU * f / n))
        s = lerp_spec(idle0, hold, t)
        s['body'] = (s['body'][0], s['body'][1] + 0.5 * math.sin(TAU * f / n), s['body'][2])
        return s
    return vidle, [MS] * n
