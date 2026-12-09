"""Specimen 007 choreography (faces LEFT: forward = -x)."""
import math

import numpy as np

from rigmath import BONES, CHAINS, TAU, apply, solve, wave


def idle(f):
    ph = TAU * f / 8
    b = math.sin(ph)                                   # breath
    tent = {
        'tentA': dict(curl=wave('tentA', ph, 5.0, 0.55)),
        'tentB': dict(curl=wave('tentB', ph + 2.2, 4.5, 0.55)),
        'tentC': dict(curl=wave('tentC', ph + 4.0, 5.0, 0.7)),
        'tentL': dict(curl=wave('tentL', ph + 1.2, 6.0, 0.7)),
        'tendD': dict(curl=wave('tendD', ph + 3.1, 5.0, 0.8)),
        'tendE': dict(curl=wave('tendE', ph + 5.0, 3.5, 0.8)),
    }
    return dict(body=(0.6 * math.sin(ph - 1.2), -1.6 * b, 0.5 * math.sin(ph - 0.8)),
                core={'carapace': (0, 0, -0.7 * math.sin(ph - 0.5)),
                      'head': (1.4 * math.sin(ph - 1.0), 0, 0),
                      'jaw': (-3.5 * (0.5 - 0.5 * math.cos(ph - 0.6)), 0, 0)},
                tent=tent,
                limb={'clawFA': (0, -1.5 * max(0, math.sin(ph + 2.0)), 0),
                      'clawC': (0, -1.0 * max(0, math.sin(ph + 4.2)), 0)})


# BITE. (body, head (deg, dx, dy), jaw deg, jaws-shut 0..1, claw offsets, secondary phase / amplitude)
# jaw: negative opens, positive closes.  head: positive tips the snout up.
# The two front legs ride with the head (see attack()), so the face never swallows their arms.
# Their entries below are only (extra reach, lift) on top of that.
STEP = {'clawRA': (-8, 0, 0), 'clawRB': (-6, 0, 0), 'clawC': (-6, 0, 0)}
ATTACK = [
    ((3, 1, 2),    (4, 1, 0),    -7, 0.0, {}, (0.6, 5)),
    ((7, 3, 4),    (9, 2, -1),  -16, 0.0, {}, (1.2, 8)),                                      # anticipation, brace
    ((-3, 0, -2),  (8, -1, -2), -24, 0.0, {'clawFA': (-3, -7, 0), 'clawFB': (-3, -5, 0)}, (2.2, 8)),   # launch, full gape
    ((-11, 1, -3), (3, -4, -1), -20, 0.0, {'clawFA': (-5, -6, 0), 'clawFB': (-5, -5, 0), 'clawRA': (-4, -3, 0), 'clawC': (-3, -2, 0)}, (3.0, 10)),
    ((-14, 3, -4), (-6, -5, 1),   6, 1.0, {**STEP, 'clawFA': (-6, 0, 0), 'clawFB': (-6, -2, 0)}, (3.8, 12)),   # impact: jaws shut
    ((-12, 3, -3), (-2, -4, 2),   5, 0.85, {**STEP, 'clawFA': (-5, 0, 0), 'clawFB': (-5, -2, 0)}, (4.6, 9)),    # follow-through
    ((-5, 2, -1),  (2, -1, 0),   -6, 0.2, {'clawFA': (-2, -3, 0), 'clawFB': (-2, -2, 0)}, (5.4, 5)),
    ((0, 0, 0),    (0, 0, 0),     0, 0.0, {}, (0, 0)),
]


def attack(f):
    body, head, jaw, shut, limbs, (ph, amp) = ATTACK[f]
    tent = {}
    for k, off, s in (('tentA', 5.0, 0.7), ('tentB', 0.0, 1.0), ('tentC', 1.3, 1.0),
                      ('tentL', 2.1, 1.0), ('tendD', 3.0, 1.0), ('tendE', 4.1, 0.6)):
        tent[k] = dict(curl=wave(k, ph + off, amp * s, 0.6))
    spec = dict(body=body, core={'head': head, 'jaw': (jaw, 0, 0), 'carapace': (-0.4 * body[2], 0, 0)},
                tent=tent, limb=dict(limbs), shut=shut, behind=0.0 if f == 7 else 1.0)
    face = solve(spec)['head']
    for name in ('clawFA', 'clawFB'):
        root = BONES[CHAINS[name]['bones'][0]]['head']
        carried = apply(face, root) - np.array(root, float)    # how far the shoulder travelled
        extra = limbs.get(name, (0, 0, 0))
        if f < 7:
            spec['limb'][name] = (carried[0] + extra[0], carried[1] + extra[1], 0)
    return spec


# (body, head, jaw, carapace sink, secondary amplitude, phase)
HIT = [
    ((6, 1, 4),   4,  -8, 1.0, 13, 1.5),
    ((10, 4, 6),  5,  -7, 2.0, 18, 2.3),     # compression
    ((8, 3, 5),   3,  -4, 1.5, 15, 3.5),
    ((4, 1, 2),   1,  -2, 0.7, 9, 4.8),
    ((2, 0, 1),  -1,  -1, 0.2, 6, 6.0),
    ((0, 0, 0),   0,   0, 0.0, 0, 0.0),
]


def hit(f):
    body, hd, jw, sink, amp, ph = HIT[f]
    tent = {}
    for k, off, s in (('tentA', 0.0, 0.8), ('tentB', 0.9, 0.7), ('tentC', 1.8, 0.8),
                      ('tentL', 2.6, 1.0), ('tendD', 3.3, 0.9), ('tendE', 4.4, 0.5)):
        tent[k] = dict(curl=wave(k, ph + off, amp * s, 0.75))
    return dict(body=body, core={'head': (hd, 0, 0), 'jaw': (jw, 0, 0), 'carapace': (0, 0, sink)},
                tent=tent, limb={'clawFA': (3 * sink, -2 * sink, 0), 'clawFB': (2 * sink, -sink, 0)})


def strike(rows):
    """same construction as attack(), for other 8-frame moves: rows of (body, head, jaw, shut, limbs, (phase, amp))."""
    def fn(f):
        body, head, jaw, shut, limbs, (ph, amp) = rows[f]
        tent = {}
        for k, off, sc in (('tentA', 5.0, 0.7), ('tentB', 0.0, 1.0), ('tentC', 1.3, 1.0),
                           ('tentL', 2.1, 1.0), ('tendD', 3.0, 1.0), ('tendE', 4.1, 0.6)):
            tent[k] = dict(curl=wave(k, ph + off, amp * sc, 0.6))
        spec = dict(body=body, core={'head': head, 'jaw': (jaw, 0, 0), 'carapace': (-0.4 * body[2], 0, 0)},
                    tent=tent, limb=dict(limbs), shut=shut, behind=0.0 if f == len(rows) - 1 else 1.0)
        face = solve(spec)['head']
        for name in ('clawFA', 'clawFB'):
            root = BONES[CHAINS[name]['bones'][0]]['head']
            carried = apply(face, root) - np.array(root, float)
            extra = limbs.get(name, (0, 0, 0))
            if f < len(rows) - 1:
                spec['limb'][name] = (carried[0] + extra[0], carried[1] + extra[1], 0)
        return spec
    return fn


Z = (0, 0, 0)
HIGH = [   # 8 x 3 ticks, active 2-4: rears up and stabs overhead
    ((3, 1, 2), (6, 1, 0), -8, 0.0, {}, (0.6, 5)),
    ((6, 2, 4), (12, 2, -1), -14, 0.0, {}, (1.2, 8)),
    ((-2, 0, -3), (14, -1, -3), -24, 0.0, {'clawFA': (-2, -16, 0), 'clawFB': (-2, -12, 0)}, (2.2, 8)),
    ((-6, 0, -4), (16, -3, -4), -26, 0.0, {'clawFA': (-3, -20, 0), 'clawFB': (-3, -15, 0)}, (3.0, 10)),
    ((-5, 1, -3), (10, -3, -2), -10, 0.6, {'clawFA': (-3, -14, 0), 'clawFB': (-3, -10, 0)}, (3.8, 12)),
    ((-3, 1, -1), (4, -1, 0), -4, 0.2, {'clawFA': (-2, -5, 0)}, (4.6, 8)),
    ((-1, 0, 0), (1, 0, 0), -1, 0.0, {}, (5.2, 4)),
    ((0, 0, 0), Z, 0, 0.0, {}, (0, 0)),
]
LOW = [    # 8 x [3,3,2,2,3,3,3,3], active 2-3: drops and sweeps the front claws along the floor
    ((2, 2, 1), (-2, 1, 0), -6, 0.0, {}, (0.6, 5)),
    ((5, 4, 3), (-3, 2, 0), -10, 0.0, {}, (1.2, 8)),
    ((-4, 4, -2), (-8, 1, 1), -22, 0.0, {'clawFA': (-8, 0, 0), 'clawFB': (-6, 0, 0)}, (2.2, 8)),
    ((-10, 5, -3), (-9, 0, 1), -20, 0.5, {'clawFA': (-14, 0, 0), 'clawFB': (-12, 0, 0)}, (3.0, 10)),
    ((-9, 4, -2), (-6, 0, 1), -8, 1.0, {'clawFA': (-10, 0, 0), 'clawFB': (-8, 0, 0)}, (3.8, 9)),
    ((-4, 2, -1), (-2, 0, 0), -3, 0.4, {'clawFA': (-3, 0, 0)}, (4.6, 6)),
    ((-1, 1, 0), (0, 0, 0), 0, 0.0, {}, (5.2, 3)),
    ((0, 0, 0), Z, 0, 0.0, {}, (0, 0)),
]
BLOCK = [  # 3 x 3 ticks, holds the last: hunkers behind the carapace, jaws shut
    ((2, 2, 1), (-2, 1, 0), -4, 0.4, {}, (1.0, 5)),
    ((3, 3, 2), (-4, 1, 0), -2, 0.8, {}, (1.6, 4)),
    ((3, 4, 2), (-5, 1, 0), 0, 1.0, {}, (2.0, 3)),
]
high, low, block = strike(HIGH), strike(LOW), strike(BLOCK)


def walk(f, direction=1):
    """8 frames x 3 ticks at speed 1.55 (4.65 px a frame): planted claws slide back, 5 frames down, 3 swinging."""
    ph = TAU * f / 8
    limb = {}
    for name, off, st in (('clawC', 0, 11), ('clawRB', 3, 11), ('clawRA', 5, 11), ('clawFB', 2, 9), ('clawFA', 6, 9)):
        k = (f + off) % 8
        if k < 5:
            limb[name] = (direction * (-st + 2 * st * k / 4.0), 0.0, 0)
        else:
            u = (k - 4) / 3.0
            limb[name] = (direction * (st - 2 * st * u), -7.0 * math.sin(math.pi * u), 0)
    tent = {k: dict(curl=wave(k, ph * 2 + o, 5.0, 0.6)) for k, o in (('tentA', 0.0), ('tentB', 1.1), ('tentC', 2.2), ('tentL', 3.3), ('tendD', 4.4), ('tendE', 5.5))}
    return dict(body=(0, 1.2 * abs(math.sin(ph)), -0.8 * math.sin(ph)), core={'jaw': (-3 * (0.5 - 0.5 * math.cos(ph)), 0, 0)},
                tent=tent, limb=limb)


def retreat(f):
    return walk(7 - f, -1)


def hit5(f):
    return hit((0, 1, 2, 3, 5)[f])


def extreme_poses():
    neutral = {}
    gape, shut = attack(2), attack(4)
    recoil = hit(1)
    curl = dict(body=(0, -4, -3), core={'head': (-5, 0, 0), 'jaw': (-12, 0, 0)},
                tent={k: dict(curl=[(14 if k != 'tendE' else 6) * ((i + 1) / len(c['bones'])) for i in range(len(c['bones']))])
                      for k, c in CHAINS.items() if c['kind'] == 'tentacle'},
                limb={'clawFA': (-8, -16, 0), 'clawC': (-5, -8, 0)})
    return [neutral, gape, shut, recoil, curl]


POSE_NAMES = ['neutral', 'bite_gape', 'bite_shut', 'extreme_recoil', 'extreme_curl']
POSES = extreme_poses
# (action, report folder name, frame function, per-frame GIF milliseconds)
def victory(f):
    """8 frames x 5 ticks: rears up, head tips back and the jaw gapes in a roar, front claws raised, tentacles flare, then settles."""
    env = (0.0, 0.5, 0.9, 1.0, 1.0, 0.85, 0.45, 0.1)[f]
    ph = TAU * f / 8
    roar = env * (1.0 if f in (3, 4) else 0.8)
    tent = {n: dict(curl=wave(n, ph + o, 5.0 + 9.0 * env, 0.6)) for n, o in
            (('tentA', 0), ('tentB', 2.2), ('tentC', 4.0), ('tentL', 1.2), ('tendD', 3.1), ('tendE', 5.0))}
    return dict(body=(-2 * env, -3 * env, 8 * env),
                core={'carapace': (0, 0, -3 * env), 'head': (7 * env, 0, -1 * env), 'jaw': (-24 * roar + 6 * math.sin(ph * 2) * env, 0, 0)},
                tent=tent,
                limb={'clawFA': (-3 * env, -13 * env, 0), 'clawFB': (-1 * env, -10 * env, 0), 'clawC': (0, -2 * env, 0)})


ANIMS = [('Idle', 'idle', idle, [83] * 8),
         ('Walk', 'walk', walk, [50] * 8),
         ('BasicAttack', 'attack', attack, [50, 50, 33, 33, 50, 50, 50, 330]),
         ('HighAttack', 'high', high, [50] * 7 + [330]),
         ('LowAttack', 'low', low, [50, 50, 33, 33, 50, 50, 50, 330]),
         ('HitReaction', 'hit', hit5, [50, 50, 50, 50, 400]),
         ('Block', 'block', block, [50, 50, 500])]
ANIMS.append(('Victory', 'victory', victory, [83] * 8))


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('007', idle(0))
