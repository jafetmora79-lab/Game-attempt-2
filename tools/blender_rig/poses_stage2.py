"""LEVEL 2 choreography. Faces LEFT: forward = -x. Torso angle: negative leans forward (top goes left).
Foot offsets are world offsets from the rest tip, so (0, 0) = planted. Frame counts and ticks are the game's."""
import math

from rigmath import TAU

GROUND = ('legLL', 'legLR', 'legC')
UPPER = ('legUL', 'legUR')


def pose(body=(0, 0, 0), feet=None, horn=(0.0, 0.0), ph=0.0):
    spec = dict(body=body, core={}, shut=0.0, limb={}, tent={})
    for name, (dx, dy) in (feet or {}).items():
        spec['limb'][name] = (dx, dy, 0)
    a, b = horn
    spec['tent']['hornL'] = dict(curl=[a * math.sin(ph - 0.5 * i) for i in range(3)])
    spec['tent']['hornR'] = dict(curl=[b * math.sin(ph + 1.0 - 0.5 * i) for i in range(5)])
    return spec


def extreme_poses():
    return [pose(), pose((-9, 1, -9), {'legUL': (-30, 12)}), pose((-5, -3, -6), {'legUL': (-20, -32)}),
            pose((3, 3, -4), {'legLL': (-28, 0)}), pose((9, 2, 11))]


def idle(f):
    """12 frames x 5 ticks: a slow breath, horns drift, the raised legs shift a little."""
    ph = TAU * f / 12
    return pose((0, 1.1 * math.sin(ph), 1.2 * math.sin(ph + 0.6)),
                {'legUL': (1.2 * math.sin(ph + 1.0), -1.5 * max(0.0, math.sin(ph))),
                 'legUR': (-1.2 * math.sin(ph + 2.0), -1.5 * max(0.0, math.sin(ph + 3.0))),
                 'legLL': (0, 0), 'legLR': (0, 0), 'legC': (0, 0)},
                horn=(6.0, 7.0), ph=ph)


def walk(f, direction=1):
    """12 frames x 2 ticks at speed 1.25: planted feet slide back 2.5 px a frame, 8 frames down, 4 up."""
    feet = {}
    for leg, off in (('legLL', 0), ('legC', 4), ('legLR', 8)):
        k = (f + off) % 12
        if k < 8:
            feet[leg] = (direction * (-10 + 20 * k / 7.0), 0.0)
        else:
            u = (k - 8) / 3.0
            feet[leg] = (direction * (10 - 20 * u), -5.0 * math.sin(math.pi * u))
    ph = TAU * f / 12
    for leg, s in (('legUL', 0.0), ('legUR', math.pi)):
        feet[leg] = (-direction * 4.0 * math.sin(ph + s), -2.5 * max(0.0, math.cos(ph + s)))
    return pose((0, 0.9 * abs(math.sin(TAU * f / 6)), -1.0 * math.sin(ph)), feet, horn=(7.0, 8.0), ph=ph * 2)


def retreat(f):
    return walk(11 - f, -1)


def table(rows):
    def fn(f):
        body, feet, horn = rows[f]
        return pose(body, feet, horn, ph=f * 0.9)
    return fn


# BASIC ATTACK, 8 frames, ticks [3,3,2,2,3,3,3,3], active 2-3: rears back, the front leg rakes forward and down.
ATTACK = [
    ((0, 0, 0), {}, (6, 7)),
    ((3, 1, 5), {'legUL': (7, -9), 'legLL': (3, -1)}, (10, 10)),
    ((-4, 0, -6), {'legUL': (-24, 4), 'legLL': (-5, 0)}, (14, 14)),
    ((-9, 1, -9), {'legUL': (-34, 14), 'legLL': (-8, 0)}, (16, 16)),
    ((-7, 0, -6), {'legUL': (-22, 10), 'legLL': (-6, 0)}, (10, 10)),
    ((-3, 0, -2), {'legUL': (-10, 4)}, (8, 8)),
    ((-1, 0, 0), {'legUL': (-3, 1)}, (6, 7)),
    ((0, 0, 0), {}, (6, 7)),
]
# HIGH, 8 x 3 ticks, active 2-4: rears up and stabs the front leg overhead.
HIGH = [
    ((0, 0, 0), {}, (6, 7)),
    ((3, 1, 6), {'legUL': (4, -6), 'legUR': (2, -4)}, (10, 10)),
    ((-3, -2, -4), {'legUL': (-14, -26)}, (14, 14)),
    ((-5, -3, -6), {'legUL': (-22, -34)}, (16, 16)),
    ((-4, -2, -4), {'legUL': (-18, -28)}, (14, 14)),
    ((-1, 0, -1), {'legUL': (-8, -12)}, (10, 10)),
    ((0, 0, 0), {'legUL': (-2, -3)}, (7, 8)),
    ((0, 0, 0), {}, (6, 7)),
]
# LOW, 8 x [3,3,2,2,3,3,3,3], active 2-3: drops and sweeps the front lower leg along the floor.
LOW = [
    ((0, 1, 0), {}, (6, 7)),
    ((3, 3, 3), {'legLL': (6, -1)}, (8, 8)),
    ((-3, 3, -4), {'legLL': (-18, 0)}, (10, 10)),
    ((-6, 3, -5), {'legLL': (-30, 0)}, (12, 12)),
    ((-5, 2, -4), {'legLL': (-22, 0)}, (10, 10)),
    ((-2, 1, -2), {'legLL': (-10, 0)}, (8, 8)),
    ((0, 0, 0), {'legLL': (-2, 0)}, (6, 7)),
    ((0, 0, 0), {}, (6, 7)),
]
# HIT, 5 x 3 ticks: thrown back, raised legs flail, then settles.
HIT = [
    ((6, 1, 8), {'legUL': (4, -4), 'legUR': (3, -3)}, (14, 12)),
    ((9, 2, 11), {'legUL': (6, -6), 'legUR': (5, -5)}, (18, 16)),
    ((6, 1, 6), {'legUL': (2, -3), 'legUR': (2, -3)}, (14, 14)),
    ((2, 0, 2), {}, (10, 10)),
    ((0, 0, 0), {}, (6, 7)),
]
# BLOCK, 3 x 3 ticks, holds the last: hunkers down behind its front legs.
BLOCK = [
    ((-1, 1, -2), {'legUL': (-4, 4), 'legUR': (-3, 4)}, (6, 7)),
    ((-1, 3, -3), {'legUL': (-7, 8), 'legUR': (-6, 8)}, (5, 6)),
    ((-1, 4, -3), {'legUL': (-8, 10), 'legUR': (-7, 10)}, (4, 5)),
]
attack, high, low, hit, block = table(ATTACK), table(HIGH), table(LOW), table(HIT), table(BLOCK)

POSE_NAMES = ['neutral', 'rake', 'stab', 'sweep', 'knocked']
POSES = extreme_poses
ANIMS = [('Idle', 'idle', idle, [83] * 12),
         ('Walk', 'walk', walk, [33] * 12),
         ('BasicAttack', 'attack', attack, [50, 50, 33, 33, 50, 50, 50, 330]),
         ('HighAttack', 'high', high, [50] * 7 + [330]),
         ('LowAttack', 'low', low, [50, 50, 33, 33, 50, 50, 50, 330]),
         ('HitReaction', 'hit', hit, [50, 50, 50, 50, 400]),
         ('Block', 'block', block, [50, 50, 500])]

ENV = (0.0, -0.25, 0.1, 0.5, 0.8, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.85, 0.6, 0.35, 0.15, 0.03)
VN, VMS = 12, 83      # Level 2: 12 frames x 5 ticks


def victory(f):
    """16 frames, same shape as the spiderpose victory: crouch, rear up, upper legs wave overhead, hold, settle."""
    g = f * 16.0 / VN
    i0 = int(g)
    env = ENV[i0] + (ENV[min(i0 + 1, 15)] - ENV[i0]) * (g - i0)
    beat = math.sin(TAU * (g - 4) / 4.0) if 4 <= g <= 11 else 0.0
    up = max(env, 0.0)
    feet = {leg: (4 * env + 3 * math.sin(TAU * g / 8.0 + i * math.pi) * env, -20 * env - 4 * math.sin(TAU * g / 8.0 + i * math.pi) * env)
            for i, leg in enumerate(UPPER)}
    return pose((-3 * up + 2 * min(env, 0.0), -3 * up + 2 * beat * up - 3 * min(env, 0.0), 13 * up + 4 * min(env, 0.0)), feet,
                (6 + 10 * up, 7 + 10 * up), ph=g * 0.9)


ANIMS.append(('Victory', 'victory', victory, [VMS] * VN))


# Devourer victory v2 (threat display, 30 frames) replaces the generic one for Level 2 only; nm3 keeps `victory` above.
import victory_devourer as _VD

_vf, _vms = _VD.victory_anim('stage2', idle(0))
_if, _ims = _VD.hold_idle('stage2', idle(0))
ANIMS[-1] = ('Victory', 'victory', _vf, _vms)
ANIMS.append(('VictoryIdle', 'vidle', _if, _ims))
