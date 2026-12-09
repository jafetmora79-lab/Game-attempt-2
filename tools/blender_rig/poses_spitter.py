"""THE SPITTER choreography. Faces RIGHT: forward = +x, "front up" is a NEGATIVE angle, jaw opens
with a POSITIVE angle. Frame counts and tick timing follow data/spitter.js (V191)."""
import math

from rigmath import TAU


def pose(body=(0, 0, 0), core=None, jaw=0.0, feet=None):
    """feet: {leg: (dx, dy)} offsets of the planted foot."""
    core = dict(core or {}, jaw=jaw)
    return dict(body=body, core={k: (v, 0, 0) for k, v in core.items()},
                limb={k: (dx, dy, 0) for k, (dx, dy) in (feet or {}).items()})


def extreme_poses():
    return [
        pose(),
        pose(jaw=20),                                                                       # jaw wide
        pose((-5, -4, -11), {'neck': -9, 'head': -8, 'rear': 5}, 20,                        # reared back, spit tell
             {'fore': (1, -7), 'far_fore': (-1, -8)}),
        pose((10, 1, 3), {'neck': -4, 'head': -3, 'rear': -3}, 18,                          # lunge
             {'fore': (11, -3), 'far_fore': (9, -2), 'far_hind': (3, 0)}),
        pose((-2, 5, 2), {'neck': 7, 'head': -2}, 0,                                        # crouch
             {'fore': (4, 0), 'far_fore': (3, 0), 'hind': (-3, 0), 'far_hind': (-1, 0)}),
        pose((-9, 1, -6), {'neck': -6, 'head': -10, 'rear': 5}, 12,                         # recoil
             {'fore': (-1, -5), 'far_fore': (-2, -3)}),
    ]


def table(rows):
    def fn(f):
        return pose(*rows[f])
    return fn


def idle(f):
    """8 frames x 7 ticks: a heavy breath. The body only sinks, so the planted legs never stretch."""
    ph = TAU * f / 8

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))        # zero on frame 0

    breath = 0.5 - 0.5 * math.cos(ph)
    return pose((0, 1.8 * breath, 0), {'neck': w(0.9, 1.4), 'head': w(1.8, -1.8), 'rear': w(0.3, 1.0)},
                3.0 * (0.5 - 0.5 * math.cos(ph - 1.2)) - 3.0 * (0.5 - 0.5 * math.cos(-1.2)) if f else 0.0)


# WALK / RETREAT, 12 frames x 3 ticks at 1 px/tick: a planted foot slides back 3 px per frame.
# Two steps per leg in the strip: 4 frames planted, 2 frames swinging forward.
STEP = (4.5, 1.5, -1.5, -4.5, -1.5, 1.5)
PHASE = {'hind': 0, 'far_fore': 1, 'far_hind': 3, 'fore': 4}


def gait(f, direction, lean):
    feet = {}
    for leg, phase in PHASE.items():
        k = (f + phase) % 6
        lift = {4: -3.5, 5: -3.0}.get(k, 0.0)
        feet[leg] = (direction * STEP[k], lift)
    ph = TAU * f / 6
    return pose((0, 2.6 + 0.7 * math.sin(ph), lean),
                {'neck': 1.5 * math.sin(ph - 1.2), 'head': -1.8 * math.sin(ph - 2.0), 'rear': 1.2 * math.sin(ph - 0.5)},
                0.0, feet)


def walk(f):
    return gait(f, 1, 0.6)


def retreat(f):
    return gait(f, -1, -1.2)


# BITE, 8 frames, ticks [8,8,6,4,4,3,8,8], contact on frame 4. (body, core, jaw, feet)
ATTACK = [
    ((-3, 1, -1), {'neck': -2, 'head': -2}, 0, {}),
    ((-7, 2, -3), {'neck': -6, 'head': -5, 'rear': 3}, 3, {'far_fore': (-4, 0)}),                                    # head drawn back
    ((-8, 5, 1), {'neck': 3, 'head': -3, 'rear': 2}, 9, {}),                                      # coiled low
    ((5, 1, 0), {'neck': -2, 'head': -4, 'rear': -2}, 20,                                         # lunge, wide open
     {'fore': (8, -4), 'far_fore': (6, -3), 'hind': (1.5, 0)}),
    ((12, 0, -3), {'neck': -8, 'head': -5, 'rear': -4}, 11,                                        # CONTACT, snapping shut
     {'fore': (11, -5), 'far_fore': (9, -4), 'far_hind': (5, 0), 'hind': (7, -1)}),
    ((10, 1, -1), {'neck': -2, 'head': -1, 'rear': -2}, 0,                                        # clamped
     {'fore': (9, 0), 'far_fore': (7, 0), 'far_hind': (3, 0), 'hind': (5, 0)}),
    ((4, 1, 0), {'neck': -1}, 0, {'fore': (4, -2), 'far_fore': (3, -1), 'hind': (1.5, 0)}),
    ((0, 0, 0), {}, 0, {}),
]

# HIT, 4 frames x 3 ticks.
HIT = [
    ((-9, 1, -6), {'neck': -6, 'head': -10, 'rear': 5}, 14, {'fore': (-1, -6), 'far_fore': (-5, -3)}),
    ((-11, 2, -5), {'neck': -4, 'head': -6, 'rear': 6}, 16, {'fore': (-3, -5), 'far_fore': (-6, -2)}),
    ((-6, 3, -2), {'neck': 2, 'head': -1, 'rear': 2}, 9, {'far_fore': (-2, 0)}),
    ((-2, 1, 0), {'neck': 1}, 3, {}),
]

# BLOCK, 4 frames x 3 ticks, holds the last: braces back, head tucked.
BLOCK = [
    ((-2, 2, 0), {'neck': 3, 'head': 1}, 4, {}),
    ((-4, 3, 1), {'neck': 5, 'head': 2, 'rear': -2}, 6, {}),
    ((-5, 4, 1), {'neck': 6, 'head': 3, 'rear': -2}, 6, {}),
    ((-5, 4, 1), {'neck': 6, 'head': 3, 'rear': -2}, 6, {}),
]

# GUARD BREAK, 4 frames x 8 ticks: front thrown up, then sags.
BREAK = [
    ((-6, -2, -10), {'neck': -5, 'head': -7, 'rear': 5}, 14, {'fore': (0, -8), 'far_fore': (-3, -8)}),
    ((-6, 2, -4), {'neck': -8, 'head': -9, 'rear': 3}, 20, {'fore': (-2, 0), 'far_fore': (-5, -1)}),
    ((-4, 4, 1), {'neck': 6, 'head': 2}, 12, {}),
    ((-3, 3, 1), {'neck': 5, 'head': 1}, 8, {}),
]

# CROUCH / LOW BLOCK, 4 frames x 3 ticks, hold the last: head to the floor, fore feet slid forward.
LOW_FEET = {'fore': (6, 0), 'far_fore': (3, 0), 'hind': (-4, 0), 'far_hind': (-2, 0)}


def sink(k, jaw, dx=0):
    return ((-2 * k + dx, 7 * k, 2.5 * k), {'neck': 8 * k, 'head': -5 * k}, jaw,
            {leg: (x * k, y * k) for leg, (x, y) in LOW_FEET.items()})


CROUCH = [sink(0.4, 0), sink(0.75, 0), sink(1.0, 0), sink(1.0, 0)]
LOWBLOCK = [sink(0.45, 3, -1), sink(0.8, 4, -3), sink(1.0, 4, -4), sink(1.0, 4, -4)]

attack, hit, block, guardbreak, crouch, lowblock = (table(t) for t in (ATTACK, HIT, BLOCK, BREAK, CROUCH, LOWBLOCK))


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


POSE_NAMES = ['neutral', 'jaw_open', 'rear_back', 'lunge', 'crouch', 'recoil']
POSES = extreme_poses
# Acid Spit, Chemical Barrage, victory and KO keep the existing art (sac glow, collapse).
ANIMS = [('Idle', 'idle', idle, ms([7] * 8)),
         ('Walk', 'walk', walk, ms([3] * 12)),
         ('Retreat', 'retreat', retreat, ms([3] * 12)),
         ('Bite', 'attack', attack, ms([8, 8, 6, 4, 4, 3, 8, 24])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('Block', 'block', block, ms([3, 3, 3, 30])),
         ('LowBlock', 'lowblock', lowblock, ms([3, 3, 3, 30])),
         ('Crouch', 'crouch', crouch, ms([3, 3, 3, 30])),
         ('GuardBreak', 'guardbreak', guardbreak, ms([8, 8, 8, 30]))]
