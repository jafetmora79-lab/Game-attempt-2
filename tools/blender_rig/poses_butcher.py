"""THE BUTCHER choreography. Faces RIGHT: forward = +x, positive angle = clockwise on screen, so the
leading cleaver (arm_f) rises with NEGATIVE angles and the trailing one (arm_r) with POSITIVE ones.
Frame counts and tick timing follow data/butcher.js (V191). The jaw stays shut: opening it shows
a see-through slot."""
import math

from rigmath import BONES, TAU, apply, solve

FLOOR = 186.0              # source y of the painted cleaver tips at rest


def pose(body=(0, 0, 0), core=None, arms=None, feet=None):
    """arms: {arm: (shoulder, elbow, wrist) degrees}; feet: {leg: (dx, dy)} offsets of the planted foot."""
    return dict(body=body, core={k: (v, 0, 0) for k, v in (core or {}).items()}, arm=dict(arms or {}),
                limb={k: (dx, dy, 0) for k, (dx, dy) in (feet or {}).items()})


def extreme_poses():
    return [
        pose(),
        pose(core={'jaw': 14, 'neck': -4, 'head': -6}),                                     # roar
        pose((-6, -2, -8), {'neck': 4, 'head': 3},                                          # leading cleaver drawn back
             {'arm_f': (-35, -50, -20), 'arm_r': (8, 4, 0)}, {'leg_f': (-2, 0)}),
        pose((9, 3, 6), {'neck': -3, 'head': -4, 'jaw': 8},                                 # horizontal strike
             {'arm_f': (-30, -8, -8), 'arm_r': (22, 10, 5)}, {'leg_f': (9, 0), 'leg_n': (-2, 0)}),
        pose((-3, -1, -6), {'neck': -3, 'head': -4},                                        # both cleavers raised
             {'arm_f': (-60, -35, -20), 'arm_r': (45, 30, 15)}),
        pose((-1, 6, 4), {'neck': 5, 'head': -3},                                           # sunk, cleavers gathered
             {'arm_f': (-28, 30, 25), 'arm_r': (28, -30, -25)}, {'leg_f': (5, 0), 'leg_n': (-5, 0)}),
    ]


def ground(spec, floor=FLOOR):
    """lift an arm at the shoulder until its cleaver tip is not below the floor."""
    for arm, up in (('arm_f', -1), ('arm_r', 1)):
        a, b, c = spec['arm'].get(arm, (0, 0, 0))
        for _ in range(80):
            spec['arm'][arm] = (a, b, c)
            if apply(solve(spec)[arm + '.blade'], BONES[arm + '.blade']['tail'])[1] <= floor + 0.3:
                break
            a += up
    return spec


def table(rows, floor=FLOOR):
    """rows: (body, core, arm_f, arm_r, feet)"""
    def fn(f):
        body, core, front, rear, feet = rows[f]
        return ground(pose(body, core, {'arm_f': front, 'arm_r': rear}, feet), floor)
    return fn


def idle(f):
    """12 frames x 5 ticks: a heavy heaving breath. Shoulders lead; head, elbows and cleavers follow late."""
    ph = TAU * f / 12

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))        # zero on frame 0

    def rise(lag):
        return (math.cos(lag) - math.cos(ph - lag)) / 2          # 0 on frame 0, up to about 1

    return ground(pose((w(1.6, 1.3), 3.0 * rise(0), w(0.8, 0.7)),
                       {'chest': -4.5 * rise(0.7), 'neck': w(1.5, 2.6), 'head': w(2.5, -4.5)},
                       {'arm_f': (-6.0 * rise(1.0), w(1.8, -5.0), w(2.7, 4.5)),
                        'arm_r': (5.0 * rise(1.4), w(2.2, 5.0), w(3.1, -4.5))}))


# WALK, 12 frames x 4 ticks at 1.1 px/tick: a planted foot slides back 4.4 px per frame.
STEP = ((4.4, 0), (0, 0), (-4.4, 0), (-3.0, -4.0), (0.4, -6.5), (3.8, -3.5))


def walk(f):
    """a lumbering stalk: the body drops onto each step, the chest rolls, the cleavers drag behind."""
    ph = TAU * f / 6

    def s(lag):
        return math.sin(ph - lag)

    return ground(pose((1.6 * s(0.4), 2.6 + 2.2 * math.cos(2 * ph - 0.6), 1.5 + 1.2 * s(0.2)),
                       {'chest': 4.0 * s(0.9), 'neck': 3.0 * math.sin(2 * ph - 2.0), 'head': -3.0 * s(1.4) - 2.5 * math.sin(2 * ph - 2.6)},
                       {'arm_f': (-8 - 9 * s(0.3), -8 * s(1.2), -9 * s(2.1)),
                        'arm_r': (8 - 9 * s(0.3), -8 * s(1.2), -9 * s(2.1))},
                       {'leg_n': STEP[f % 6], 'leg_f': STEP[(f + 3) % 6]}))


Z = (0, 0, 0)
REST = (Z, {}, Z, Z, {})
# ATTACK, 12 frames, active 6-7: dip, wind the whole upper body back, whip through, overshoot, settle.
ATTACK = [
    REST,
    ((-1, 5, 2), {'chest': 3, 'neck': 4, 'head': -3}, (-14, 8, 10), (-3, -4, 0), {}),
    ((-5, 4, -3), {'chest': -5, 'neck': 3, 'head': 2}, (-26, -22, -6), (10, -6, -6), {}),
    ((-8, 1, -6), {'chest': -9, 'neck': 5, 'head': 3}, (-28, -46, -24), (18, 2, -8), {'leg_f': (-2, -2)}),
    ((-10, -1, -8), {'chest': -11, 'neck': 7, 'head': 5}, (-34, -62, -42), (22, 8, -4), {'leg_f': (-3, -5)}),
    ((2, 3, 3), {'chest': 2, 'neck': -2, 'head': -3}, (-26, -34, -38), (16, 14, 12), {'leg_f': (5, -5)}),
    ((10, 5, 7), {'chest': 8, 'neck': -6, 'head': -8}, (-55, -10, -9), (30, 14, 14), {'leg_f': (10, 0), 'leg_n': (-3, 0)}),
    ((13, 5, 8), {'chest': 10, 'neck': -7, 'head': -7}, (-67, -6, 1), (38, 18, 16), {'leg_f': (11, 0), 'leg_n': (-3, 0)}),
    ((11, 6, 8), {'chest': 11, 'neck': -2, 'head': -2}, (-10, 12, 18), (30, 2, 0), {'leg_f': (10, 0), 'leg_n': (-3, 0)}),
    ((5, 3, 2), {'chest': 2, 'neck': 3, 'head': 3}, (-20, -8, -4), (12, -8, -10), {'leg_f': (6, -3)}),
    ((1, 2, -1), {'chest': -2, 'neck': 1}, (-5, 4, 6), (2, -2, -3), {'leg_f': (1, 0)}),
    REST,
]

# HIT, 4 frames x 3 ticks: snapped back, head and cleavers whip after the body, then a rebound.
HIT = [
    ((-4, 0, -8), {'chest': -10, 'neck': -2, 'head': 7}, (-8, 4, 16), (52, -4, -14), {'leg_f': (-4, -4)}),
    ((-6, 2, -9), {'chest': -11, 'neck': -2, 'head': -9}, (-6, 18, 16), (64, 22, 16), {'leg_f': (-7, -1)}),
    ((-3, 5, 1), {'chest': 5, 'neck': 4, 'head': 3}, (-12, 12, 18), (18, -10, 2), {'leg_f': (-4, 0)}),
    ((-1, 2, 0), {'chest': 1, 'neck': -1, 'head': -2}, (-4, -2, -3), (3, -3, -4), {}),
]

LOW_FEET = {'leg_f': (6, 0), 'leg_n': (-6, 0)}


def low_feet(k, dx=0):
    return {leg: (x * k + dx, y * k) for leg, (x, y) in LOW_FEET.items()}


def sink(k, front=(-26, 30, 24), rear=(26, -28, -24), dx=0, drop=13):
    return ((-2 * k + dx, drop * k, 5 * k), {'neck': 6 * k, 'head': -5 * k},
            tuple(v * k for v in front), tuple(v * k for v in rear), low_feet(k))


CROUCH = [sink(0.4), sink(0.75), sink(1.0), sink(1.0)]
LB = ((-18, 45, 12), (30, -42, -30))
LOWBLOCK = [sink(0.5, *LB), sink(0.85, *LB, dx=-2), sink(1.0, *LB, dx=-3), sink(1.0, *LB, dx=-3)]

# LOW SWEEP, 12 frames, active 6-7: sink, front cleaver wound back, then swept along the floor.
LOW = [
    REST,
    sink(0.25),
    sink(0.5),
    sink(0.85, (-24, 40, 30)),
    ((-6, 12, 3), {'neck': 5, 'head': -4}, (-18, 55, 40), (26, -28, -22), low_feet(1)),
    ((-3, 12, 6), {'neck': 4, 'head': -4}, (-14, 36, 24), (30, -18, -14), low_feet(1)),
    ((8, 13, 9), {'neck': 3, 'head': -6}, (-8, -4, -4), (38, -6, -4), {'leg_f': (10, 0), 'leg_n': (-6, 0)}),
    ((11, 13, 10), {'neck': 2, 'head': -6}, (-18, -14, -12), (42, -4, -2), {'leg_f': (11, 0), 'leg_n': (-6, 0)}),
    ((9, 12, 8), {'neck': 3, 'head': -4}, (-6, 2, 0), (34, -10, -8), {'leg_f': (10, 0), 'leg_n': (-5, 0)}),
    sink(0.8),
    sink(0.35),
    REST,
]

# CRUSHING CHARGE, 12 frames, active 4-7: coil, leap with cleavers spread, crash down, recover.
CHARGE = [
    REST,
    ((-3, 3, -3), {'head': 2}, (-8, -4, 0), (14, 6, 2), {}),
    ((-6, 7, 1), {'neck': 4, 'head': -3}, (-14, 20, 14), (20, 4, 0), low_feet(0.6)),
    ((-8, 9, 3), {'neck': 5, 'head': -4}, (-16, 22, 16), (24, 6, 2), low_feet(0.8)),
    ((4, -5, 8), {'neck': -2, 'head': -5}, (-6, 12, 8), (38, 14, 8), {'leg_n': (-9, -6), 'leg_f': (4, -9)}),
    ((7, -3, 5), {'neck': -2, 'head': -3}, (-44, -22, -14), (22, 8, 4), {'leg_n': (-8, -4), 'leg_f': (10, -5)}),
    ((9, -8, 8), {'neck': -4, 'head': -5}, (-36, -12, -8), (44, 16, 10), {'leg_n': (-9, -8), 'leg_f': (2, -11)}),
    ((12, 4, 15), {'neck': -6, 'head': -9}, (-38, -6, -8), (48, 20, 10), {'leg_n': (-10, -5), 'leg_f': (6, -2)}),
    ((8, 12, 10), {'neck': 2, 'head': -6}, (-4, 0, 0), (30, -14, -10), {'leg_f': (10, 0), 'leg_n': (-6, 0)}),
    ((5, 9, 7), {'neck': 3, 'head': -4}, (-8, 14, 10), (24, -18, -14), {'leg_f': (8, 0), 'leg_n': (-5, 0)}),
    ((2, 4, 2), {'neck': 1}, (-8, 14, 12), (8, -2, 0), {'leg_f': (3, 0), 'leg_n': (-2, 0)}),
    REST,
]

# JUMP, 6 frames x 5 ticks: gathered, trailing cleaver up, both spread, and back.
GATHER = ((0, 7, 4), {'neck': 4, 'head': -3}, (-26, 32, 26), (26, -30, -26), low_feet(0.6))
RISE = ((1, -1, -5), {'head': -2}, (-4, 30, 14), (44, 12, 6), {'leg_n': (-3, -5), 'leg_f': (-5, -8)})
APEX = ((0, -1, 2), {'head': -2}, (-30, -8, -4), (32, 12, 6), {'leg_n': (4, -10), 'leg_f': (-7, -10)})
JUMP = [GATHER, RISE, APEX, APEX, RISE, GATHER]

attack, hit, crouch, lowblock, low, special1 = (table(t) for t in (ATTACK, HIT, CROUCH, LOWBLOCK, LOW, CHARGE))
jump = table(JUMP)


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


POSE_NAMES = ['neutral', 'roar', 'draw_back', 'strike', 'raised', 'gathered']
POSES = extreme_poses
# high, block, guard break, KO and victory keep the existing art (upright, front-facing or collapsed).
ANIMS = [('Idle', 'idle', idle, ms([5] * 12)),
         ('Walk', 'walk', walk, ms([4] * 12)),
         ('Attack', 'attack', attack, ms([3, 3, 2, 2, 2, 2, 2, 4, 4, 4, 4, 24])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('Charge', 'special1', special1, ms([6, 8, 10, 10, 2, 1, 1, 2, 12, 5, 4, 24])),
         ('Jump', 'jump', jump, ms([5] * 5 + [30])),
         ('Low', 'low', low, ms([3, 3, 4, 4, 4, 4, 3, 3, 6, 6, 6, 24])),
         ('Crouch', 'crouch', crouch, ms([3, 3, 3, 30])),
         ('LowBlock', 'lowblock', lowblock, ms([3, 3, 3, 30]))]
