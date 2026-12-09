"""THE BASTION choreography. Faces RIGHT: forward = +x, positive angle = clockwise on screen, so the
head and horns rise with NEGATIVE angles and dip with POSITIVE ones.
Frame counts and tick timing follow data/bastion.js (V191)."""


import math

from rigmath import BONES, TAU, apply, solve


def pose(body=(0, 0, 0), core=None, feet=None):
    """feet: {leg: (dx, dy)} offsets of the planted foot."""
    return dict(body=body, core={k: (v, 0, 0) for k, v in (core or {}).items()},
                limb={k: (dx, dy, 0) for k, (dx, dy) in (feet or {}).items()})


def extreme_poses():
    return [
        pose(),
        pose((-3, 2, 2), {'neck': 5, 'head': 5, 'hump': -3},                                   # head lowered
             {'leg_ff': (2, 0)}),
        pose((5, -1, -3), {'neck': -6, 'head': -8, 'hump': 3},                                 # horn thrust up
             {'leg_ff': (4, 0), 'leg_mn': (2, 0)}),
        pose((7, 3, 3), {'neck': 4, 'head': 3},                                                # low sweep
             {'leg_ff': (6, 0), 'leg_mn': (3, 0), 'leg_rn': (-3, 0), 'leg_rf': (-2, 0)}),
        pose((-3, 5, 0), {'neck': 3, 'head': 2, 'hump': -4},                                   # braced low
             {'leg_ff': (4, 0), 'leg_mn': (3, 0), 'leg_rn': (-3, 0), 'leg_rf': (-2, 0)}),
        pose((0, -2, -1), {'neck': -2, 'head': -3, 'hump': 3},                                 # a step
             {'leg_rn': (6, -4), 'leg_ff': (5, -4), 'leg_mn': (-5, 0), 'leg_rf': (-3, 0)}),
    ]


def ground(spec):
    """a planted foot that is out of reach would lift off: draw it in under the body until it stands."""
    for leg, (dx, dy, a) in list(spec['limb'].items()):
        if dy:
            continue
        rest = BONES[leg + '.blade']['tail']
        hip = apply(solve(spec)[leg + '.upper'], BONES[leg + '.upper']['head'])[0]
        step = 0.25 if hip > BONES[leg + '.blade']['head'][0] + dx else -0.25
        for _ in range(48):
            spec['limb'][leg] = (dx, 0, a)
            if abs(apply(solve(spec)[leg + '.blade'], rest)[1] - rest[1]) <= 0.4:
                break
            dx += step
    return spec


def full(body=(0, 0, 0), neck=0, head=0, hump=0, rn=(0, 0), mn=(0, 0), rf=(0, 0), ff=(0, 0)):
    return ground(pose(body, {'neck': neck, 'head': head, 'hump': hump},
                       {'leg_rn': rn, 'leg_mn': mn, 'leg_rf': rf, 'leg_ff': ff}))


def table(rows):
    return lambda f: full(**rows[f])


def spread(k):
    """feet set wider as the body sinks."""
    return dict(rn=(-3 * k, 0), rf=(-2 * k, 0), mn=(3 * k, 0), ff=(4 * k, 0))


def idle(f):
    """12 frames x 6 ticks: a slow heavy breath; the rear shell, neck and head follow in turn."""
    ph = TAU * f / 12

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))        # zero on frame 0

    breath = 0.5 - 0.5 * math.cos(ph)
    return full((w(0.2, 0.5), 2.4 * breath, w(0.4, 0.45)), neck=w(1.0, 1.5), head=w(1.8, -1.9), hump=w(0.7, 2.0))


# WALK / RETREAT, 4 frames, diagonal pairs. A planted foot moves speed x ticks per frame (8 / 7.7 px).
def gait(k, step):
    return ((step / 2, 0), (-step / 2, 0), (-step * 0.3, -3.5), (step * 0.3, -3.5))[k % 4]


def stride(f, step, lean):
    k = f if step > 0 else 3 - f
    a, b = gait(k, abs(step)), gait(k + 2, abs(step))
    ph = TAU * f / 4
    return full((0.8 * math.sin(ph), 3.2 + 0.8 * math.cos(2 * ph), lean + 0.9 * math.sin(ph)),
                neck=1.8 * math.sin(ph - 1.2), head=-2.2 * math.sin(ph - 2.0), hump=2.4 * math.sin(2 * ph - 1.0),
                mn=a, rf=a, rn=b, ff=b)


def walk(f):
    return stride(f, 8.0, 0.8)


def retreat(f):
    return stride(f, -7.7, -1.0)


# HORN JAB, 12 frames, active 6-7: head lowers and loads, the horns drive forward and up, settle.
ATTACK = [
    dict(body=(-1, 1, 0.5), neck=2, head=1),
    dict(body=(-3, 2, 1), neck=4, head=3, hump=-1, **spread(0.3)),
    dict(body=(-5, 3, 2), neck=6, head=4, hump=-2, **spread(0.5)),
    dict(body=(-6, 4, 2.5), neck=6, head=5, hump=-3, **spread(0.6)),
    dict(body=(-3, 4, 1), neck=5, head=4, hump=-3, rn=(-2, 0), rf=(-1, 0), mn=(2, 0), ff=(2, -3)),
    dict(body=(5, 2, -1), neck=0, head=-1, hump=-1, rn=(-3, 0), mn=(3, 0), ff=(6, -3)),
    dict(body=(10, 1, -1.5), neck=-8, head=-9, hump=3, rn=(-3, 0), rf=(-2, 0), mn=(4, 0), ff=(8, 0)),
    dict(body=(11, 1, -1.5), neck=-8, head=-11, hump=4, rn=(-3, 0), rf=(-2, 0), mn=(4, 0), ff=(8, 0)),
    dict(body=(9, 1.5, -1), neck=-6, head=-8, hump=2, rn=(-3, 0), rf=(-2, 0), mn=(4, 0), ff=(7, 0)),
    dict(body=(6, 1, -1), neck=-1, head=-3, hump=-2, rn=(-2, 0), mn=(3, 0), ff=(5, 0)),
    dict(body=(2, 1.5, 0.5), neck=2, head=1, hump=-1, mn=(1, 0), ff=(2, -2)),
    dict(body=(0, 0.5, 0), neck=0.5, head=0.5),
]

# LOW HORN SWEEP, 12 frames, active 5-6: sink and draw back, sweep the horns along the ground, long recovery.
LOW = [
    dict(body=(-1, 1, 0.5), neck=2, head=1),
    dict(body=(-4, 3, 0), neck=2, head=0, hump=-2, **spread(0.5)),
    dict(body=(-7, 4, -1), neck=0, head=-3, hump=-3, **spread(0.8)),
    dict(body=(-8, 5, -1), neck=-1, head=-4, hump=-4, **spread(1.0)),
    dict(body=(-2, 6, 2), neck=4, head=2, hump=-2, **spread(1.0)),
    dict(body=(9, 6, 4), neck=6, head=4, hump=1, rn=(-4, 0), rf=(-3, 0), mn=(4, 0), ff=(8, 0)),
    dict(body=(13, 5, 4), neck=5, head=1, hump=4, rn=(-5, 0), rf=(-3, 0), mn=(4, 0), ff=(9, 0)),
    dict(body=(12, 4, 2), neck=1, head=-4, hump=3, rn=(-5, 0), rf=(-3, 0), mn=(4, 0), ff=(9, 0)),
    dict(body=(9, 4, 1), neck=0, head=-4, hump=0, rn=(-4, 0), rf=(-2, 0), mn=(3, 0), ff=(8, 0)),
    dict(body=(6, 3, 1), neck=2, head=0, hump=-2, **spread(0.7)),
    dict(body=(3, 2, 0.5), neck=2, head=1, hump=-1, **spread(0.35)),
    dict(body=(0.5, 0.5, 0), neck=0.5, head=0.5),
]

# FORTRESS CHARGE, 12 frames, active 5-6: brace, coil, gallop with the horns forward, brake and settle.
CHARGE = [
    dict(body=(-1, 1, 0.5), neck=2, head=1),
    dict(body=(-4, 3, 1.5), neck=5, head=3, hump=-2, **spread(0.5)),
    dict(body=(-7, 5, 3), neck=6, head=4, hump=-4, **spread(1.0)),
    dict(body=(-9, 5, 3), neck=6, head=5, hump=-4, rn=(-3, 0), rf=(-2, 0), mn=(3, 0), ff=(4, -3)),
    dict(body=(-2, 2, 1), neck=5, head=4, hump=1, rn=(-5, 0), rf=(-3, -3), mn=(-2, -4), ff=(6, -4)),
    dict(body=(8, -1, 1), neck=4, head=3, hump=4, rn=(-6, -3), rf=(4, -3), mn=(5, -3), ff=(7, 0)),
    dict(body=(11, 3, 4), neck=5, head=3, hump=-1, rn=(5, 0), rf=(-4, 0), mn=(-5, 0), ff=(-3, -4)),
    dict(body=(9, 4, 2), neck=1, head=-5, hump=3, rn=(-4, 0), rf=(3, -3), mn=(5, 0), ff=(8, 0)),
    dict(body=(5, 4, -2), neck=-2, head=-5, hump=-2, rn=(-3, 0), mn=(4, 0), ff=(7, 0)),
    dict(body=(2, 3, 0), neck=2, head=0, hump=-3, **spread(0.6)),
    dict(body=(0.5, 1.5, 0.5), neck=1.5, head=1, hump=-1, **spread(0.25)),
    dict(body=(0, 0.3, 0), neck=0.3, head=0.3),
]


# braced poses overshoot a little and settle
def sink(k, drop=5, neck=3, head=2, back=-1, hump=-3, lag=0.0):
    return dict(body=(back * k, drop * k, 1.5 * k), neck=neck * k, head=head * k + lag, hump=hump * k, **spread(min(k, 1.0)))


CROUCH = [sink(0.4, lag=-1), sink(0.8, lag=-0.5), sink(1.08, lag=1), sink(1.0)]

# WIND-UP before the charge, 6 frames: weight back, head down, the front foot scrapes.
DASHPREP = [
    sink(0.35, back=-4, lag=-1),
    sink(0.65, back=-5),
    dict(sink(0.85, back=-6), ff=(8, -4)),
    dict(sink(1.0, back=-6, lag=1), ff=(5, -1)),
    dict(sink(1.0, back=-7), ff=(0, 0)),
    sink(1.05, back=-8, neck=5, head=4, lag=0.5),
]

BLOCK = [sink(k, neck=6, head=3, back=-4, lag=lag) for k, lag in ((0.4, -1.5), (0.8, -0.5), (1.1, 2), (0.95, 0), (1.02, -0.5), (1.0, 0))]
LOWBLOCK = [sink(k, drop=7, neck=5, head=3, back=-3, hump=-5, lag=lag)
            for k, lag in ((0.4, -1.5), (0.75, -0.5), (1.07, 1.5), (0.96, 0), (1.01, 0), (1.0, 0))]

# JUMP, 8 frames x 6 ticks: gather, push off, legs drawn up, reach for the ground.
JUMP = [
    sink(0.9, lag=1),
    dict(body=(0, -1, -4), neck=-2, head=-1, hump=-4, rn=(-4, 0), rf=(-3, -2), mn=(0, -3), ff=(3, -5)),
    dict(body=(0, -2, -2), neck=-1, head=-3, hump=1, rn=(-2, -5), rf=(-1, -5), mn=(0, -6), ff=(1, -6)),
    dict(body=(0, -2, 0), neck=1, head=-2, hump=4, rn=(2, -6), rf=(1, -5), mn=(-2, -6), ff=(-1, -6)),
    dict(body=(0, -2, 1.5), neck=2, head=0, hump=4, rn=(2, -6), rf=(1, -5), mn=(-2, -6), ff=(-1, -5)),
    dict(body=(0, -1, 2.5), neck=2, head=2, hump=2, rn=(0, -4), rf=(0, -3), mn=(0, -4), ff=(2, -3)),
    dict(body=(0, 0, 1), neck=0, head=1, hump=1, rn=(-2, -1), rf=(-1, -1), mn=(2, -1), ff=(3, -1)),
    dict(sink(0.7, lag=-1)),
]

# LANDING, 6 frames: the weight arrives, the head and shell bounce after it, and it rises.
LANDING = [sink(1.0, drop=6, head=0, hump=2, lag=-2), sink(1.15, drop=6, neck=5, head=4, hump=-5),
           sink(0.9, lag=1.5, hump=-2), sink(0.55, hump=1, lag=-0.5), sink(0.2, hump=1.5, lag=-1), sink(0.0)]

# HIT, 4 frames x 3 ticks: shoved back, head snaps, the shell follows a frame later.
HIT = [
    dict(body=(-5, 1, -2.5), neck=-5, head=-6, hump=-2, ff=(-2, -3)),
    dict(body=(-9, 2, -2), neck=-2, head=-3, hump=4, rn=(-4, 0), mn=(-3, 0), ff=(-5, 0)),
    dict(body=(-5, 3, 0.5), neck=3, head=3, hump=1, rn=(-2, 0), mn=(-2, 0), ff=(-3, 0)),
    dict(body=(-1, 1, 0), neck=0.5, head=0.5, hump=-1),
]
HEAVYHIT = [
    dict(body=(-6, 0, -4), neck=-6, head=-8, hump=-3, ff=(0, -5), mn=(-1, -2)),
    dict(body=(-11, 1, -4), neck=-6, head=-6, hump=5, rn=(-4, 0), rf=(-3, 0), mn=(-4, -2), ff=(-5, -2)),
    dict(body=(-13, 4, -1), neck=0, head=-1, hump=3, rn=(-5, 0), rf=(-3, 0), mn=(-5, 0), ff=(-7, 0)),
    dict(body=(-10, 6, 2), neck=5, head=4, hump=-4, rn=(-4, 0), rf=(-2, 0), mn=(-3, 0), ff=(-5, 0)),
    dict(body=(-5, 3, 1), neck=2, head=1, hump=-1, rn=(-2, 0), mn=(-2, -2), ff=(-2, 0)),
    dict(body=(-1, 1, 0), neck=0, head=-0.5, hump=1),
]

attack, low, special2, crouch, dashprep, block, lowblock, jump, landing, hit, heavyhit = (
    table(t) for t in (ATTACK, LOW, CHARGE, CROUCH, DASHPREP, BLOCK, LOWBLOCK, JUMP, LANDING, HIT, HEAVYHIT))


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


POSE_NAMES = ['neutral', 'head_low', 'horn_up', 'sweep', 'braced', 'step']
POSES = extreme_poses
# bite, seismic crush, intro, victory, ko and guard break keep the existing art (rearing, open maw or flat).
ANIMS = [('Idle', 'idle', idle, ms([6] * 12)),
         ('Walk', 'walk', walk, ms([10] * 4)),
         ('Retreat', 'retreat', retreat, ms([11] * 4)),
         ('Crouch', 'crouch', crouch, ms([3, 3, 3, 30])),
         ('DashPrep', 'dashprep', dashprep, ms([4] * 5 + [24])),
         ('Jump', 'jump', jump, ms([6] * 7 + [30])),
         ('Landing', 'landing', landing, ms([4] * 5 + [30])),
         ('HornJab', 'attack', attack, ms([3, 3, 3, 3, 2, 1, 3, 4, 4, 4, 7, 3 + 24])),
         ('LowSweep', 'low', low, ms([3, 4, 5, 4, 4, 3, 3, 5, 5, 6, 6, 6 + 24])),
         ('Charge', 'special2', special2, ms([6, 6, 6, 5, 5, 3, 3, 4, 8, 9, 9, 8 + 24])),
         ('Block', 'block', block, ms([3] * 5 + [30])),
         ('LowBlock', 'lowblock', lowblock, ms([3] * 5 + [30])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('HeavyHit', 'heavyhit', heavyhit, ms([4] * 5 + [24]))]
