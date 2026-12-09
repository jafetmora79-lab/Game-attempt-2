"""THE VESPER choreography. Faces RIGHT: forward = +x, positive angle = clockwise on screen, so the
blade arms rise with NEGATIVE angles and the wing sail lifts with POSITIVE ones. The wing only turns
at its root (one rigid sail): bending it at the wrist tears the leading edge.
Frame counts and tick timing follow data/vesper.js (V191)."""


import math

from rigmath import BONES, TAU, apply, solve

FLOOR = 130.0              # source y the blade tips may not go below


def pose(body=(0, 0, 0), core=None, arms=None, feet=None):
    """arms: {chain: (root, joint, joint) degrees}; feet: {leg: (dx, dy)} offsets of the planted foot."""
    return dict(body=body, core={k: (v, 0, 0) for k, v in (core or {}).items()}, arm=dict(arms or {}),
                limb={k: (dx, dy, 0) for k, (dx, dy) in (feet or {}).items()})


def extreme_poses():
    return [
        pose(),
        pose((-4, -1, -5), {'neck': -3, 'head': -4},                                        # blades drawn up
             {'arm_f': (-8, -38, -14), 'arm_n': (-6, -22, -10), 'wing': (6, 0, 0)}),
        pose((8, 2, 6), {'neck': -2, 'head': -3},                                           # slash thrust
             {'arm_f': (-10, -32, -18), 'arm_n': (4, 10, 6), 'wing': (-5, 0, 0)}, {'leg_f': (7, 0)}),
        pose((0, -3, -4), {'head': -3},                                                     # wing raised
             {'wing': (11, 0, 0), 'arm_f': (-6, -10, 0), 'arm_n': (-4, -6, 0)}),
        pose((0, 3, 3), {'neck': 3},                                                        # wing swept down
             {'wing': (-11, 0, 0), 'spur': (8, 5, 0)}),
        pose((-2, 7, 4), {'neck': 5, 'head': -4},                                           # low, blades folded
             {'arm_f': (6, 16, 10), 'arm_n': (-6, 16, 14), 'wing': (-7, 0, 0), 'spur': (-8, -5, 0)},
             {'leg_f': (5, 0), 'leg_n': (-5, 0)}),
    ]


def ground(spec):
    """bend a blade arm at the elbow, in small steps, until its tip is not below the floor."""
    for arm in ('arm_n', 'arm_f'):
        a, b, c = spec['arm'].get(arm, (0, 0, 0))
        for _ in range(240):
            spec['arm'][arm] = (a, b, c)
            if apply(solve(spec)[arm + '.blade'], BONES[arm + '.blade']['tail'])[1] <= FLOOR + 0.3:
                break
            b -= 0.25
    return spec


Z = (0, 0, 0)


def full(body=Z, neck=0, head=0, front=Z, inner=Z, wing=0, spur=Z, tail=Z, feet=None):
    return ground(pose(body, {'neck': neck, 'head': head},
                       {'arm_f': front, 'arm_n': inner, 'wing': (wing, 0, 0), 'spur': spur, 'tail': tail}, feet))


def waves(f, n):
    """-> w(lag, amp): a sine that is zero on frame 0, so the loop starts on the painted pose."""
    ph = TAU * f / n

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))
    return w


def idle(f):
    """8 frames x 7 ticks: breath in the body first, then head, blades, wing and tail follow."""
    w = waves(f, 8)
    breath = 0.5 - 0.5 * math.cos(TAU * f / 8)
    return full((w(0.0, 0.5), 2.4 * breath, w(0.3, 0.5)), neck=w(0.9, 1.4), head=w(1.7, -2.0),
                front=(w(1.0, -1.2), w(1.7, -2.2), w(2.4, -1.5)), inner=(w(0.7, 1.0), w(1.4, 1.8), w(2.1, 1.2)),
                wing=w(1.3, 3.2), spur=(w(1.5, 3.0), w(2.2, 3.0), 0), tail=(w(2.0, 3.0), w(2.7, 4.0), w(3.4, 5.0)))


# WALK / RETREAT, 8 frames x 4 ticks. A planted foot moves by speed x 4 px per frame: 4 frames down, 4 swinging.
def gait(f, step, centre):
    k = f % 8
    if k < 4:
        return (centre + step * (1.5 - k), 0)
    t = (k - 3) / 5                                    # swing: eased back to the front, highest mid-way
    e = t * t * (3 - 2 * t)
    return (centre - step * 1.5 + step * 3 * e, -5.0 * math.sin(math.pi * t))


def stride(f, step, lean):
    ph = TAU * f / 8
    bob = math.cos(2 * ph - 1.2)
    near = gait(f if step > 0 else 7 - f, abs(step), 2.5)
    far = gait((f if step > 0 else 7 - f) + 4, abs(step), 0.0)
    return full((0.8 * math.sin(2 * ph), 3.4 + 1.2 * bob, lean + 0.8 * math.sin(ph)),
                neck=2.0 * math.sin(2 * ph - 2.0), head=-2.4 * math.sin(2 * ph - 2.7),
                front=(-3 - 3.5 * math.sin(ph - 0.4), -3 - 4.0 * math.sin(ph - 1.0), -3 * math.sin(ph - 1.6)),
                inner=(1 + 3.5 * math.sin(ph - 0.4), -2 + 4.0 * math.sin(ph - 1.0), 3 * math.sin(ph - 1.6)),
                wing=4.5 * math.sin(2 * ph - 2.2), spur=(5 * math.sin(ph - 1.4), 5 * math.sin(ph - 2.1), 0),
                tail=(3 * math.sin(2 * ph - 3.0), 4 * math.sin(2 * ph - 3.6), 5 * math.sin(2 * ph - 4.2)),
                feet={'leg_n': near, 'leg_f': far})


def walk(f):
    return stride(f, 5.6, 2.0)


def retreat(f):
    return stride(f, -4.8, -2.0)


def table(rows):
    return lambda f: full(**rows[f])


def feet(front=0, rear=0, lift=0):
    return {'leg_f': (front, -lift), 'leg_n': (rear, 0)}


# BLADE SLASH, 7 frames, contact on 3: weight back and blade drawn up, whip forward, follow through.
ATTACK = [
    dict(body=(-3, 1, -3), neck=1, head=1, front=(-5, -14, -4), inner=(1, 4, 2), wing=3, tail=(2, 2, 2)),
    dict(body=(-7, 1, -7), neck=3, head=3, front=(-14, -42, -14), inner=(2, 8, 4), wing=8, spur=(6, 4, 0), tail=(4, 4, 4), feet=feet(-1, 0)),
    dict(body=(-6, 0, -8), neck=2, head=0, front=(-18, -54, -22), inner=(0, 4, 2), wing=11, spur=(8, 6, 0), tail=(3, 5, 6), feet=feet(2, 0, 4)),
    dict(body=(4, 3, 7), neck=-3, head=-5, front=(-6, -30, -14), inner=(5, 14, 8), wing=-7, spur=(-6, -4, 0), tail=(-4, -3, 0), feet=feet(9, -2)),
    dict(body=(9, 4, 8), neck=-1, head=-2, front=(4, -2, 4), inner=(6, 16, 10), wing=-11, spur=(-9, -8, 0), tail=(-5, -6, -6), feet=feet(9, -2)),
    dict(body=(5, 3, 4), neck=1, head=1, front=(3, 5, 4), inner=(3, 8, 4), wing=-5, spur=(-3, -4, 0), tail=(-2, -4, -6), feet=feet(5, -1, 2)),
    dict(body=(1, 1, 1), head=1, front=(0, 1, 1), inner=(1, 2, 1), wing=1, tail=(0, -1, -2), feet=feet(1, 0)),
]

# DOUBLE SLASH, 10 frames, contacts on 3 (leading blade) and 7 (inner blade), a visible reset between.
HIGH = [
    dict(body=(-3, 1, -3), neck=1, head=1, front=(-6, -18, -6), inner=(1, 4, 2), wing=3, tail=(2, 2, 2)),
    dict(body=(-7, 1, -7), neck=3, head=3, front=(-15, -46, -16), inner=(2, 8, 4), wing=8, spur=(6, 4, 0), tail=(4, 4, 4), feet=feet(-1, 0)),
    dict(body=(-6, 0, -8), neck=2, front=(-18, -56, -22), inner=(3, 8, 4), wing=11, spur=(8, 6, 0), tail=(3, 5, 6), feet=feet(2, 0, 4)),
    dict(body=(4, 3, 6), neck=-3, head=-5, front=(-6, -30, -14), inner=(4, 14, 8), wing=-5, spur=(-5, -3, 0), tail=(-3, -2, 0), feet=feet(8, -1)),
    dict(body=(6, 4, 6), head=-1, front=(5, 2, 6), inner=(2, 6, 4), wing=-9, spur=(-7, -7, 0), tail=(-5, -5, -4), feet=feet(8, -1)),
    dict(body=(1, 3, -2), neck=2, head=2, front=(2, 8, 6), inner=(-5, -16, -8), wing=-2, tail=(-1, -3, -5), feet=feet(8, -1)),
    dict(body=(-4, 2, -7), neck=3, head=2, front=(0, 4, 2), inner=(-12, -44, -18), wing=9, spur=(7, 5, 0), tail=(3, 3, 2), feet=feet(8, -1)),
    dict(body=(10, 3, 8), neck=-4, head=-5, front=(5, 12, 8), inner=(-14, -40, -16), wing=-8, spur=(-7, -5, 0), tail=(-4, -3, 0), feet=feet(10, -3)),
    dict(body=(8, 4, 6), neck=-1, head=-1, front=(3, 8, 5), inner=(-2, -8, 0), wing=-9, spur=(-6, -7, 0), tail=(-4, -6, -6), feet=feet(8, -2)),
    dict(body=(2, 1, 1), head=1, front=(0, 2, 1), inner=(0, -1, 1), wing=-1, tail=(-1, -2, -3), feet=feet(2, 0, 1)),
]

# HIT, 4 frames x 3 ticks: snapped back, limbs trail one frame behind, then catch up.
HIT = [
    dict(body=(-3, 1, -8), neck=-4, head=-8, front=(3, 10, 6), inner=(2, 8, 4), wing=-4, spur=(-8, -4, 0), tail=(-4, -3, -2), feet=feet(-3, 0, 3)),
    dict(body=(-8, 2, -10), neck=-3, head=-6, front=(-12, -26, -10), inner=(-8, -22, -10), wing=11, spur=(9, 8, 0), tail=(5, 6, 6), feet=feet(-6, -1, 1)),
    dict(body=(-5, 3, -3), neck=2, head=3, front=(-5, -12, -10), inner=(-3, -10, -8), wing=3, spur=(3, 6, 0), tail=(2, 5, 8), feet=feet(-3, 0)),
    dict(body=(-1, 1, 0), neck=1, head=1, front=(0, -1, -3), inner=(0, -1, -2), wing=-2, tail=(0, 1, 3)),
]


def sink(k, wing=-7, spur=-6, head=0):
    return dict(body=(-2 * k, 9 * k, 4 * k), neck=5 * k, head=-4 * k + head,
                front=(2 * k, 6 * k, 4 * k), inner=(-3 * k, -4 * k, 4 * k), wing=wing,
                spur=(spur, spur * 0.6, 0), tail=(wing * 0.4, wing * 0.5, wing * 0.6), feet=feet(5 * k, -4 * k))


# crouch overshoots a little and settles
CROUCH = [sink(0.4, 5, 3, -1), sink(0.85, 1, 0, 0), sink(1.08, -8, -7, 1), sink(1.0, -6, -5, 0)]

# GUARD BREAK, 4 frames x 8 ticks: blades knocked wide, reeling, sagging.
GUARDBREAK = [
    dict(body=(-8, 0, -10), neck=-5, head=-9, front=(-14, -40, -16), inner=(-10, -34, -14), wing=11, spur=(10, 8, 0), tail=(5, 6, 6), feet=feet(-4, 0, 4)),
    dict(body=(-5, 4, -6), neck=1, head=-2, front=(-10, -30, -18), inner=(-6, -22, -16), wing=1, spur=(2, 6, 0), tail=(2, 5, 8), feet=feet(-6, -2)),
    dict(body=(-7, 7, 3), neck=7, head=6, front=(-2, -4, -6), inner=(-2, -2, -4), wing=-10, spur=(-8, -3, 0), tail=(-4, -3, 0), feet=feet(-4, -3)),
    dict(body=(-5, 6, 2), neck=5, head=3, front=(0, 2, 2), inner=(-1, 0, 1), wing=-7, spur=(-5, -6, 0), tail=(-3, -4, -5), feet=feet(-3, -2)),
]


def victory(f):
    """6 frames x 8 ticks, loops: reared up with the blades raised, heaving."""
    ph = TAU * f / 6
    s = lambda lag: math.sin(ph - lag)
    return full((-4 + 0.8 * s(0), -1 + 1.6 * s(0.3), -8 + 1.5 * s(0.5)), neck=-4 + 2.0 * s(1.1), head=-7 + 3.0 * s(1.8),
                front=(-10 + 3 * s(0.9), -30 + 7 * s(1.6), -12 + 4 * s(2.3)),
                inner=(-5 + 2 * s(1.2), -16 + 6 * s(1.9), -8 + 4 * s(2.6)),
                wing=7 + 4 * s(1.4), spur=(5 + 4 * s(1.7), 4 + 4 * s(2.4), 0),
                tail=(3 * s(2.0), 4 * s(2.7), 6 * s(3.4)))


# INTRO, 6 frames x 10 ticks: hunched and folded, uncoils, flares, settles onto the idle pose.
INTRO = [
    dict(body=(-3, 8, 5), neck=8, head=3, front=(3, 10, 8), inner=(-3, -2, 6), wing=-11, spur=(-8, -6, 0), tail=(-5, -6, -7), feet=feet(5, -4)),
    dict(body=(-4, 6, 2), neck=5, head=3, front=(0, 0, 4), inner=(-2, -4, 2), wing=-8, spur=(-6, -5, 0), tail=(-4, -5, -6), feet=feet(4, -3)),
    dict(body=(-5, 1, -6), neck=-1, head=-2, front=(-10, -30, -8), inner=(-5, -18, -4), wing=5, spur=(3, 0, 0), tail=(1, -1, -3), feet=feet(2, -1)),
    dict(body=(-3, -2, -10), neck=-6, head=-9, front=(-16, -48, -18), inner=(-9, -28, -12), wing=11, spur=(9, 7, 0), tail=(5, 5, 3)),
    dict(body=(-1, 1, -3), neck=-2, head=-3, front=(-6, -18, -14), inner=(-3, -10, -9), wing=5, spur=(4, 6, 0), tail=(3, 5, 7)),
    dict(body=(0, 0.5, 0), neck=1, head=1, front=(0, -2, -3), inner=(0, -1, -2), wing=-1, tail=(0, 1, 2)),
]

attack, high, hit, crouch, guardbreak, intro = (table(t) for t in (ATTACK, HIGH, HIT, CROUCH, GUARDBREAK, INTRO))


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


POSE_NAMES = ['neutral', 'draw_back', 'slash', 'wing_up', 'wing_down', 'low']
POSES = extreme_poses
# dive, glide, jump, block, low block and KO keep the existing art (spread wings or a curled / flat body).
ANIMS = [('Idle', 'idle', idle, ms([7] * 8)),
         ('Walk', 'walk', walk, ms([4] * 8)),
         ('Retreat', 'retreat', retreat, ms([4] * 8)),
         ('Crouch', 'crouch', crouch, ms([3, 3, 3, 30])),
         ('Attack', 'attack', attack, ms([6, 5, 4, 3, 4, 6, 9 + 20])),
         ('DoubleSlash', 'high', high, ms([8, 6, 4, 3, 8, 7, 6, 3, 6, 10 + 20])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('GuardBreak', 'guardbreak', guardbreak, ms([8, 8, 8, 30])),
         ('Victory', 'victory', victory, ms([8] * 6)),
         ('Intro', 'intro', intro, ms([10] * 5 + [30]))]
