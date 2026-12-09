"""ROTMAW choreography. Faces RIGHT: forward = +x, positive angle = clockwise on screen.
The cap tips down over the flower with POSITIVE angles, the flower dips with positive angles, the rear
mushrooms and vine trail with negative angles on a forward move. Timing follows data/myceliarch.js (V191)."""
import math

TAU = 2 * math.pi


def pose(body=(0, 0, 0), chest=0, cap=0, neck=0, head=0, hi=0, lo=0, vine=0, hn=(0, 0), hf=(0, 0),
         ff=(0, 0), fn=(0, 0), cap_off=(0, 0), head_off=(0, 0)):
    """hn/hf/ff/fn: offsets of the planted foot. cap_off/head_off: small shifts without stretching."""
    core = {k: (v, 0, 0) for k, v in (('chest', chest), ('neck', neck), ('shroom_hi', hi), ('shroom_lo', lo),
                                      ('vine', vine))}
    core['cap'] = (cap, *cap_off)
    core['head'] = (head, *head_off)
    return dict(body=body, core=core,
                limb={k: (dx, dy, 0) for k, (dx, dy) in
                      (('leg_hn', hn), ('leg_hf', hf), ('leg_ff', ff), ('leg_fn', fn))})


def spread(k):
    """feet set wider as the body sinks."""
    return dict(hn=(-3 * k, 0), hf=(-3 * k, 0), fn=(3 * k, 0), ff=(2 * k, 0))


def extreme_poses():
    return [
        pose(),
        # block: cap pulled down over the flower
        pose((-3, 5, 1), chest=1.5, cap=13, cap_off=(2, 4), neck=2, head=3, hi=-5, lo=-3, vine=4, **spread(1)),
        # toxic discharge wind-up: weight back, flower drawn in
        pose((-7, 4, -2), chest=-1.5, cap=-6, neck=-4, head=-6, head_off=(-2, 0), hi=7, lo=5, vine=-5, **spread(0.7)),
        # toxic discharge release: flower thrust forward
        pose((9, 2, 2), chest=2, cap=5, neck=4, head=-3, head_off=(4, 0), hi=-10, lo=-7, vine=9, **spread(0.6)),
        # hit: knocked back, cap flung up
        pose((-9, 0, -4), chest=-2, cap=-13, neck=-4, head=-6, hi=-10, lo=-8, vine=10, hn=(-3, 0),
             fn=(-4, -3), ff=(-5, -1)),
        # victory: reared up, flower raised, cap thrown back
        pose((-3, -2, -4), chest=-3, cap=-9, neck=-5, head=-8, hi=6, lo=4, vine=-4, fn=(-1, -4), ff=(-1, -2)),
    ]


POSE_NAMES = ['neutral', 'block', 'spit_windup', 'spit_release', 'hit', 'rear_up']
POSES = extreme_poses

def table(rows):
    return lambda f: pose(**rows[f])


def idle(f):
    """8 frames x 9 ticks: a slow heavy breath; hips lead, cap, flower, mushrooms and vine follow."""
    ph = TAU * f / 8

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))        # zero on frame 0

    breath = 0.5 - 0.5 * math.cos(ph)
    return pose((w(0.2, 0.5), 2.4 * breath, 0), chest=w(0.5, 0.7), cap=w(1.2, 1.5), cap_off=(0, w(1.4, 0.7)),
                neck=w(1.5, 1.0), head=w(2.2, 1.8), hi=w(1.9, 2.4), lo=w(2.5, 2.4), vine=w(2.8, 3.0))


# WALK / RETREAT, 8 frames, near pair against far pair. A planted foot moves speed x ticks per frame (5.4 / 4.8 px).
LEAD = dict(hn=0, fn=0, hf=4, ff=4)


def foot(leg, k, step):
    p = (k + LEAD[leg]) % 8
    if p <= 3:                              # planted, sliding back under the body
        return (step * (1.5 - p), 0)
    t = (p - 3) / 5
    return (step * (-1.5 + 3 * (0.5 - 0.5 * math.cos(math.pi * t))), -5.0 * math.sin(math.pi * t))


def stride(f, step, lean, back=False):
    k = (8 - f) % 8 if back else f
    ph = TAU * f / 8
    return pose((1.0 * math.sin(2 * ph), 2.6 + 1.2 * math.cos(2 * ph), lean + 1.2 * math.sin(ph - 0.4)),
                chest=1.0 * math.sin(2 * ph - 0.9), cap=2.6 * math.sin(2 * ph - 1.8),
                cap_off=(0, 1.0 * math.sin(2 * ph - 1.6)), neck=1.4 * math.sin(2 * ph - 1.4),
                head=2.6 * math.sin(2 * ph - 2.4), hi=3.5 * math.sin(2 * ph - 2.2), lo=3.5 * math.sin(2 * ph - 2.8),
                vine=4.5 * math.sin(2 * ph - 3.0), **{leg: foot(leg, k, step) for leg in LEAD})


def walk(f):
    return stride(f, 5.4, 1.0)


def retreat(f):
    return stride(f, 4.8, -1.0, back=True)


# TOXIC DISCHARGE, 8 frames, active 4: gather back, whip the flower forward, recoil, settle.
SPECIAL2 = [
    dict(body=(-2, 1, -0.5), neck=-1, head=-2, cap=-1, hi=1, lo=1, vine=-1),
    dict(body=(-6, 3, -1.5), chest=-1, cap=-4, neck=-3, head=-5, head_off=(-2, 0), hi=5, lo=3, vine=-3, **spread(0.6)),
    dict(body=(-8, 5, -2), chest=-1.5, cap=-7, neck=-5, head=-7, head_off=(-3, 0), hi=8, lo=6, vine=-6, **spread(0.9)),
    dict(body=(1, 3, 0), chest=0.5, cap=-5, neck=0, head=-6, hi=3, lo=4, vine=-2, **spread(0.7)),
    dict(body=(11, 2, 2), chest=2, cap=4, neck=4, head=-4, head_off=(5, -1), hi=-9, lo=-5, vine=6, **spread(0.7)),
    dict(body=(8, 3, 1.5), chest=1, cap=7, neck=3, head=4, head_off=(2, 0), hi=-11, lo=-9, vine=10, **spread(0.7)),
    dict(body=(3, 2, 0), cap=-2, neck=-1, head=-2, hi=3, lo=1, vine=-3, **spread(0.3)),
    dict(body=(0.5, 0.5, 0), cap=-0.5, head=-0.5, hi=1, lo=1, vine=-1),
]


def block_pose(k, lag=0.0):
    return dict(body=(-3 * k, 6 * k, 1 * k), chest=1.5 * k, cap=14 * k + lag, cap_off=(2 * k, 5 * k), neck=2 * k,
                head=3 * k + 0.4 * lag, hi=-5 * k + lag, lo=-3 * k + 1.5 * lag, vine=4 * k - 2 * lag,
                **spread(min(k, 1.0)))


BLOCK = [block_pose(0.4, -3), block_pose(0.85, -1), block_pose(1.05, 1.5), block_pose(1.0)]

HIT = [
    dict(body=(-7, 0, -3), chest=-2, cap=-8, neck=-4, head=-7, hi=7, lo=5, vine=-7, fn=(-3, -3), ff=(-3, -1)),
    dict(body=(-10, 1, -4), chest=-2, cap=-13, neck=-3, head=-5, hi=-9, lo=-6, vine=5, hn=(-3, 0), fn=(-5, -2), ff=(-6, 0)),
    dict(body=(-6, 4, 0), chest=1, cap=5, cap_off=(0, 2), neck=3, head=5, hi=-10, lo=-9, vine=11, hn=(-2, 0), fn=(-3, 0), ff=(-4, 0)),
    dict(body=(-2, 1, 0), cap=-1, head=1, hi=2, lo=1, vine=-3, fn=(-1, 0)),
]

# JUMP, 8 frames x 6 ticks: gather, spring, float with feet hanging, land heavily, settle.
JUMP = [
    dict(body=(0, 4, 0), cap=3, cap_off=(0, 2), neck=1, head=2, hi=-3, lo=-2, vine=3, **spread(0.7)),
    dict(body=(0, 6, 1), chest=1, cap=5, cap_off=(0, 3), neck=2, head=4, hi=-5, lo=-4, vine=6, **spread(1)),
    dict(body=(1, -7, -3), chest=-1, cap=5, cap_off=(0, 2), neck=2, head=5, hi=-9, lo=-8, vine=10,
         hn=(-3, -5), hf=(-2, -4), fn=(0, -9), ff=(0, -8)),
    dict(body=(2, -15, -1), cap=-3, neck=-1, head=-2, hi=-3, lo=-5, vine=6,
         hn=(1, -13), hf=(1, -12), fn=(-1, -16), ff=(-2, -15)),
    dict(body=(2, -16, 1), cap=-9, cap_off=(0, -2), neck=-3, head=-5, hi=7, lo=5, vine=-6,
         hn=(2, -14), hf=(2, -13), fn=(2, -14), ff=(1, -13)),
    dict(body=(1, -2, 2), chest=1, cap=-8, cap_off=(0, -1), neck=-2, head=-4, hi=9, lo=8, vine=-10,
         hn=(0, 0), hf=(0, -1), fn=(2, -1), ff=(1, -2)),
    dict(body=(0, 7, 0), chest=1, cap=10, cap_off=(0, 4), neck=3, head=6, hi=-11, lo=-9, vine=10, **spread(1.1)),
    dict(body=(0, 3, 0), cap=-2, neck=0, head=-1, hi=2, lo=1, vine=-3, **spread(0.5)),
]

# GUARD BREAK, 6 frames: the guard is blown open, it reels, then sags dazed with everything drooping.
GUARDBREAK = [
    dict(body=(-7, -1, -4), chest=-3, cap=-12, cap_off=(-1, -1), neck=-4, head=-8, hi=9, lo=7, vine=-9, fn=(-2, -5), ff=(-3, -3)),
    dict(body=(-11, 0, -4), chest=-3, cap=-15, cap_off=(-2, -1), neck=-5, head=-6, hi=-6, lo=-2, vine=2, hn=(-3, 0), fn=(-6, -4), ff=(-7, -2)),
    dict(body=(-10, 4, -1), cap=-6, neck=0, head=2, hi=-11, lo=-9, vine=10, hn=(-4, 0), hf=(-2, 0), fn=(-5, 0), ff=(-7, 0)),
    dict(body=(-6, 6, 2), chest=2, cap=9, cap_off=(1, 3), neck=4, head=7, hi=-6, lo=-8, vine=7, hn=(-4, 0), hf=(-3, 0), fn=(-1, 0), ff=(-3, 0)),
    dict(body=(-5, 5, 1.5), chest=1.5, cap=6, cap_off=(1, 2), neck=3, head=5, hi=3, lo=1, vine=-2, hn=(-4, 0), hf=(-3, 0), fn=(0, 0), ff=(-2, 0)),
    dict(body=(-5, 6, 2), chest=2, cap=8, cap_off=(1, 3), neck=4, head=8, hi=-1, lo=-2, vine=2, hn=(-4, 0), hf=(-3, 0), fn=(0, 0), ff=(-2, 0)),
]

# VICTORY, 10 frames x 8 ticks, loops from the painted pose: sink, rear up with the flower high, shake, come down.
VICTORY = [
    dict(),
    dict(body=(1, 4, 1), chest=1, cap=5, cap_off=(0, 2), neck=2, head=4, hi=-4, lo=-3, vine=4, **spread(0.7)),
    dict(body=(-2, 1, -2), chest=-2, cap=3, neck=-2, head=-2, hi=-8, lo=-6, vine=8),
    dict(body=(-4, -2, -4), chest=-3, cap=-8, cap_off=(0, -2), neck=-5, head=-8, hi=0, lo=-2, vine=3, fn=(-1, -5), ff=(-1, -2)),
    dict(body=(-4, -2, -4), chest=-3, cap=-12, cap_off=(0, -3), neck=-4, head=-6, hi=9, lo=6, vine=-6, fn=(0, -7), ff=(-1, -3)),
    dict(body=(-4, -1, -4), chest=-3, cap=-6, cap_off=(0, -1), neck=-5, head=-8, hi=3, lo=5, vine=-4, fn=(-1, -5), ff=(-1, -2)),
    dict(body=(-4, -2, -4), chest=-3, cap=-11, cap_off=(0, -3), neck=-4, head=-6, hi=8, lo=5, vine=-3, fn=(0, -6), ff=(-1, -3)),
    dict(body=(1, 5, 2), chest=2, cap=-2, neck=3, head=5, hi=7, lo=7, vine=-8, **spread(0.9)),
    dict(body=(0, 3, 0), cap=8, cap_off=(0, 3), neck=1, head=1, hi=-8, lo=-6, vine=8, **spread(0.5)),
    dict(body=(0, 1, 0), cap=-2, neck=-0.5, head=-1, hi=2, lo=1, vine=-3),
]

special2, block, hit, jump, guardbreak, victory = (table(t) for t in (SPECIAL2, BLOCK, HIT, JUMP, GUARDBREAK, VICTORY))


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


# attack, high, low, special1, crouch, lowblock and ko keep the existing art.
ANIMS = [('Idle', 'idle', idle, ms([9] * 8)),
         ('Walk', 'walk', walk, ms([6] * 8)),
         ('Retreat', 'retreat', retreat, ms([6] * 8)),
         ('ToxicDischarge', 'special2', special2, ms([8, 6, 4, 3, 3, 6, 9, 10 + 24])),
         ('Block', 'block', block, ms([3, 3, 3, 30])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('Jump', 'jump', jump, ms([6] * 7 + [30])),
         ('GuardBreak', 'guardbreak', guardbreak, ms([7] * 5 + [30])),
         ('Victory', 'victory', victory, ms([8] * 10))]
