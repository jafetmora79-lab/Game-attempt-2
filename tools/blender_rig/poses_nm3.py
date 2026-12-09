"""NIGHTMARE III choreography (faces LEFT). Same moves as Level 2 on a bigger, faster body."""
import math

import poses_stage2
from poses_stage2 import pose, table
from rigmath import TAU


def idle(f):
    ph = TAU * f / 16
    return pose((0, 1.3 * math.sin(ph), 1.2 * math.sin(ph + 0.6)),
                {'legUL': (1.5 * math.sin(ph + 1.0), -1.8 * max(0.0, math.sin(ph))),
                 'legUR': (-1.5 * math.sin(ph + 2.0), -1.8 * max(0.0, math.sin(ph + 3.0)))},
                horn=(6.0, 5.0), ph=ph)


def walk(f, direction=1):
    """8 frames x 5 ticks at speed 1.62 (8 px a frame): ground feet slide back, 5 frames down, 3 swinging."""
    feet = {}
    for leg, off in (('legLL', 0), ('legC', 3), ('legLR', 5)):
        k = (f + off) % 8
        if k < 5:
            feet[leg] = (direction * (-18 + 36 * k / 4.0), 0.0)
        else:
            u = (k - 4) / 3.0
            feet[leg] = (direction * (18 - 36 * u), -6.0 * math.sin(math.pi * u))
    ph = TAU * f / 8
    for leg, s in (('legUL', 0.0), ('legUR', math.pi)):
        feet[leg] = (-direction * 5.0 * math.sin(ph + s), -3.0 * max(0.0, math.cos(ph + s)))
    return pose((0, 1.2 * abs(math.sin(ph)), -1.0 * math.sin(ph)), feet, horn=(7.0, 6.0), ph=ph * 2)


def retreat(f):
    return walk(7 - f, -1)


ATTACK = [   # 7 x [2,2,2,2,2,3,3], active 3-4
    ((3, 1, 5), {'legUL': (7, -9), 'legLL': (3, -1)}, (8, 8)),
    ((4, 1, 7), {'legUL': (10, -12), 'legLL': (4, -1)}, (10, 10)),
    ((-2, 0, -5), {'legUL': (-10, 4), 'legLL': (-3, 0)}, (14, 14)),
    ((-2, 1, -7), {'legUL': (-11, 14), 'legLL': (-3, 0)}, (16, 16)),
    ((-3, 0, -6), {'legUL': (-11, 10), 'legLL': (-4, 0)}, (12, 12)),
    ((-4, 0, -2), {'legUL': (-12, 4)}, (8, 8)),
    ((0, 0, 0), {}, (6, 5)),
]
HIGH = [     # 7 x [3,3,2,2,2,3,3], active 3-4
    ((3, 1, 6), {'legUL': (4, -6), 'legUR': (2, -4)}, (8, 8)),
    ((-1, -1, -2), {'legUL': (-6, -14)}, (10, 10)),
    ((-3, -2, -4), {'legUL': (-8, -24)}, (14, 14)),
    ((-5, -3, -6), {'legUL': (-9, -30)}, (16, 16)),
    ((-4, -2, -4), {'legUL': (-8, -26)}, (14, 14)),
    ((-1, 0, -1), {'legUL': (-8, -12)}, (10, 10)),
    ((0, 0, 0), {}, (6, 5)),
]
LOW = [      # 7 x [2,2,3,2,2,3,3], active 3-4
    ((3, 3, 3), {'legLL': (6, -1)}, (8, 8)),
    ((0, 3, 0), {'legLL': (-4, 0)}, (8, 8)),
    ((-4, 4, -4), {'legLL': (-22, 0)}, (10, 10)),
    ((-8, 4, -5), {'legLL': (-38, 0)}, (12, 12)),
    ((-6, 3, -4), {'legLL': (-28, 0)}, (10, 10)),
    ((-2, 1, -2), {'legLL': (-10, 0)}, (8, 8)),
    ((0, 0, 0), {}, (6, 5)),
]
HIT = [      # 4 x 4 ticks
    ((6, 1, 8), {'legUL': (4, -4), 'legUR': (3, -3)}, (14, 12)),
    ((9, 2, 11), {'legUL': (6, -6), 'legUR': (5, -5)}, (18, 16)),
    ((4, 1, 4), {'legUL': (2, -3), 'legUR': (2, -3)}, (12, 12)),
    ((0, 0, 0), {}, (6, 5)),
]
BLOCK = [
    ((-1, 1, -2), {'legUL': (-5, 4), 'legUR': (-4, 4)}, (6, 5)),
    ((-1, 3, -3), {'legUL': (-9, 8), 'legUR': (-8, 8)}, (5, 5)),
    ((-1, 4, -3), {'legUL': (-10, 10), 'legUR': (-9, 10)}, (4, 4)),
]
attack, high, low, hit, block = table(ATTACK), table(HIGH), table(LOW), table(HIT), table(BLOCK)

POSE_NAMES = ['neutral', 'rake', 'stab', 'sweep', 'knocked']


def POSES():
    return [pose(), pose((-3, 1, -8), {'legUL': (-13, 14)}), pose((-5, -3, -6), {'legUL': (-9, -30)}),
            pose((-8, 4, -5), {'legLL': (-38, 0)}), pose((9, 2, 11))]


ANIMS = [('Idle', 'idle', idle, [67] * 16),
         ('Walk', 'walk', walk, [83] * 8),
         ('BasicAttack', 'attack', attack, [33, 33, 33, 33, 33, 50, 330]),
         ('HighAttack', 'high', high, [50, 50, 33, 33, 33, 50, 330]),
         ('LowAttack', 'low', low, [33, 33, 50, 33, 33, 50, 330]),
         ('HitReaction', 'hit', hit, [67, 67, 67, 400]),
         ('Block', 'block', block, [50, 50, 500])]

poses_stage2.VN, poses_stage2.VMS = 16, 67
ANIMS.append(('Victory', 'victory', poses_stage2.victory, [67] * 16))


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('nm3', idle(0))
