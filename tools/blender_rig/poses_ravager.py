"""THE RAVAGER choreography. Faces RIGHT: forward = +x, positive angle = clockwise on screen.
Head and chest dip with POSITIVE angles; the tail rises with positive angles; the jaw gapes with positive
and shuts with negative. Frame counts and tick timing follow data/ravager.js (V191)."""
import math

from rigmath import TAU


def pose(body=(0, 0, 0), chest=0, mane=0, neck=0, head=0, jaw=0, tail=0, curl=0, hn=(0, 0), fn=(0, 0),
         hf=(0, 0), ff=(0, 0), swipe=None, wag=None):
    """hn/fn/hf/ff: offsets of the planted foot. tail: lift at the root, curl: extra bend per tail bone.
    swipe: (shoulder, elbow, wrist) degrees; the near front leg leaves the ground and swings freely."""
    spec = dict(body=body,
                core={k: (v, 0, 0) for k, v in
                      (('chest', chest), ('mane', mane), ('neck', neck), ('head', head), ('jaw', jaw))},
                tent={'ten_tail': dict(curl=wag or [tail] + [curl] * 6)},
                limb={k: (dx, dy, 0) for k, (dx, dy) in
                      (('leg_hn', hn), ('leg_fn', fn), ('leg_hf', hf), ('leg_ff', ff))})
    if swipe:
        spec['arm'] = {'leg_fn': swipe}
    return spec


def extreme_poses():
    return [
        pose(),
        # predatory bite: lunge long and low, jaws snapping shut
        pose((20, 3, 2), chest=1, mane=-6, neck=-3, head=-3, jaw=-16, tail=-5, curl=-1.5,
             hn=(-2, 0), fn=(18, 0), ff=(12, 0)),
        # claw rake: the near claw flung up and forward
        pose((-2, -1, -5), chest=-4, mane=7, neck=3, head=2, jaw=8, tail=4, curl=1.5,
             hn=(2, 0), swipe=(-45, -45, -10)),
        # low claw swipe: sunk, the claw skimming the floor ahead
        pose((6, 6, 3), chest=2, mane=-4, neck=-4, head=-4, jaw=6, tail=5, curl=1.5,
             hn=(-3, 0), ff=(5, 0), swipe=(-20, -14, -4)),
        # crouch / wind-up
        pose((-4, 8, 1), chest=2, mane=8, neck=-3, head=-3, jaw=-6, tail=9, curl=2,
             hn=(-3, 0), hf=(-1, 0), fn=(4, 0), ff=(3, 0)),
        # hit: thrown back, jaws wide
        pose((-10, -1, -5), chest=-4, mane=-9, neck=-5, head=-7, jaw=8, tail=-7, curl=-2.5,
             hn=(-3, 0), fn=(-6, -5), ff=(-7, -8)),
    ]

POSE_NAMES = ['neutral', 'bite', 'claw_rake', 'low_swipe', 'crouch', 'hit']
POSES = extreme_poses


def table(rows):
    return lambda f: pose(**rows[f])


def spread(k):
    """feet set wider as the body sinks."""
    return dict(hn=(-4 * k, 0), hf=(-2 * k, 0), fn=(4 * k, 0), ff=(2 * k, 0))


def swing_tail(ph, amp, lag=0.55, lift=0.0):
    """a wave that starts at the rump and reaches the tip later; zero on frame 0 of a loop."""
    return [lift + amp * (0.5 + 0.1 * i) * (math.sin(ph - lag * i) + math.sin(lag * i)) for i in range(7)]


def idle(f):
    """12 frames x 4 ticks: a quick predator's breath; chest leads, neck, head, jaw, mane and tail follow."""
    ph = TAU * f / 12

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))        # zero on frame 0

    breath = 0.5 - 0.5 * math.cos(ph)
    return pose((w(0.3, 0.7), 2.6 * breath, w(0.2, 0.4)), chest=w(0.5, 1.1), neck=w(1.3, 1.6), head=w(2.0, -2.2),
                jaw=w(2.4, -3.0), mane=w(1.6, 2.4), wag=swing_tail(ph, 1.9))


# WALK / RETREAT, 12 frames, near pair against far pair. A planted foot moves speed x ticks per frame (4 / 3.9 px).
CENTRE = dict(hn=4, hf=0, fn=0, ff=-7)      # middle of each foot's reachable stride
LEAD = dict(hn=0.0, fn=1.0, hf=6.0, ff=7.0)       # near legs move together, so they never cross


def foot(leg, k, step):
    p = (k + LEAD[leg]) % 12
    if p <= 6:                              # planted, sliding back under the body
        return (CENTRE[leg] + step * (3 - p), 0)
    t = (p - 6) / 6
    return (CENTRE[leg] + step * (-3 + 6 * (0.5 - 0.5 * math.cos(math.pi * t))), -7.0 * math.sin(math.pi * t))


def stride(f, step, lean, back=False):
    k = (12 - f) % 12 if back else f
    ph = TAU * f / 12
    return pose((1.2 * math.sin(2 * ph), 4.2 + 1.1 * math.cos(2 * ph), lean + 0.9 * math.sin(2 * ph - 0.4)),
                chest=1.4 * math.sin(2 * ph - 0.9), neck=1.8 * math.sin(2 * ph - 1.6),
                head=-2.4 * math.sin(2 * ph - 2.3), jaw=2.5 * math.sin(2 * ph - 2.8),
                mane=3.0 * math.sin(2 * ph - 2.0), wag=[2.6 * (0.4 + 0.12 * i) * math.sin(ph - 0.6 * i) for i in range(7)],
                **{leg: foot(leg, k, step) for leg in CENTRE})


def walk(f):
    return stride(f, 4.0, 1.2)


def retreat(f):
    return stride(f, 3.9, -1.2, back=True)


def sink(k, drop=8, back=-4, neck=-3, head=-3, lag=0.0, **extra):
    """settle into a low stance; lag = head still catching up."""
    out = dict(body=(back * k, drop * k, 1.2 * k), chest=2.5 * k, neck=neck * k, head=head * k + lag,
               mane=6 * k - 1.5 * lag, jaw=-5 * k, tail=6 * k - lag, curl=1.5 * k - 0.5 * lag, **spread(min(k, 1.0)))
    out.update(extra)
    return out


CROUCH = [sink(0.4, lag=-2), sink(0.8, lag=-1), sink(1.08, lag=1.5), sink(1.0)]

# WIND-UP before a rush, 6 frames: weight back and down, tail rises high, a shiver of the mane.
DASHPREP = [
    sink(0.3, back=-6, lag=-1.5),
    sink(0.6, back=-7, lag=-1),
    sink(0.8, back=-8, tail=9, curl=2),
    sink(0.95, back=-9, tail=12, curl=2.5, lag=1, mane=10),
    sink(1.05, back=-9, tail=13, curl=3, lag=0.5, mane=6),
    sink(1.0, back=-8, tail=13, curl=3, mane=9, jaw=4),
]

# LANDING, 6 frames: the weight arrives, head, tail and mane carry on down, then it springs back up.
LANDING = [
    sink(0.9, drop=8, back=0, lag=-3, tail=10, curl=3, mane=12),
    sink(1.1, drop=8, back=0, neck=-1, head=1, lag=3, tail=-4, curl=-2, mane=-6, jaw=6),
    sink(0.8, back=0, lag=2, tail=-3, curl=-1.5, mane=-4),
    sink(0.4, back=0, lag=-1, tail=3, curl=0.5, mane=3),
    sink(0.12, back=0, lag=-1.5, tail=2, curl=0.5),
    dict(),
]


def exhaustion(f):
    """8 frames x 8 ticks: sagging, panting hard, head hanging, tail down."""
    ph = TAU * f / 8
    a = math.sin(ph)
    b = math.sin(ph - 1.1)
    c = math.sin(ph - 2.0)
    return pose((-2 + 0.6 * b, 7 - 1.8 * a, 2 - 0.8 * a), chest=3 - 2.0 * a, neck=4 + 2.2 * b, head=3 + 2.5 * c,
                jaw=3 + 5 * b, mane=-5 + 2.5 * c, wag=[-3 + 1.2 * math.sin(ph - 0.6 * i - 1.0) for i in range(2)]
                + [-1 + 1.2 * math.sin(ph - 0.6 * i - 1.0) for i in range(2, 7)], **spread(1.0))


HIT = [
    dict(body=(-7, 0, -4), chest=-3, neck=-6, head=-8, jaw=7, mane=-9, tail=3, curl=1, fn=(-2, -4), ff=(-4, -5)),
    dict(body=(-11, 1, -4), chest=-4, neck=-3, head=-5, jaw=8, mane=-4, tail=-6, curl=-2, hn=(-3, 0), fn=(-6, -3), ff=(-8, 0)),
    dict(body=(-6, 3, 0), chest=1, neck=3, head=3, jaw=-4, mane=6, tail=-6, curl=-2.5, hn=(-2, 0), fn=(-3, 0), ff=(-5, 0)),
    dict(body=(-1, 1, 0), neck=0.5, head=0.5, jaw=-1, mane=1, tail=-1, curl=-0.5, fn=(-1, 0)),
]

HEAVYHIT = [
    dict(body=(-8, -1, -7), chest=-5, neck=-7, head=-10, jaw=8, mane=-10, tail=4, curl=1.5, fn=(-1, -8), ff=(-3, -9)),
    dict(body=(-13, -2, -10), chest=-6, neck=-6, head=-8, jaw=9, mane=-8, tail=-4, curl=-1, hn=(-2, 0), swipe=(-14, -14, 4), ff=(-9, -12)),
    dict(body=(-15, 0, -8), chest=-3, neck=-2, head=-3, jaw=6, mane=2, tail=-8, curl=-2.5, hn=(-3, 0), swipe=(-6, -8, 2), ff=(-12, -7)),
    dict(body=(-11, 6, 1), chest=3, neck=5, head=5, jaw=-5, mane=9, tail=-7, curl=-2.5, hn=(-4, 0), hf=(-2, 0), fn=(-5, 0), ff=(-10, 0)),
    dict(body=(-5, 4, 1), chest=1, neck=1, head=-1, jaw=-2, mane=-2, tail=2, curl=0.5, hn=(-2, 0), fn=(-2, -3), ff=(-5, 0)),
    dict(body=(-1, 1, 0), head=-1, mane=1, tail=1),
]

LOWBLOCK = [sink(k, drop=9, back=-7, neck=2, head=4, lag=lag, jaw=-12 * min(k, 1), tail=-3 * k, curl=-1 * k)
            for k, lag in ((0.45, -2.5), (0.8, -1), (1.05, 2), (0.96, -0.5), (1.01, 0), (1.0, 0))]

# PREDATORY BITE, 12 frames, active 5: coil back, spring with the chest leading, jaws snap shut, drag back.
ATTACK = [
    dict(body=(-3, 2, 0), neck=1, head=1, jaw=3, mane=2, tail=2),
    dict(body=(-7, 5, 1), chest=2, neck=1, head=0, jaw=6, mane=6, tail=6, curl=1.5, **spread(0.5)),
    dict(body=(-10, 7, 1), chest=2, neck=-1, head=-3, jaw=9, mane=10, tail=9, curl=2.5, **spread(0.8)),
    dict(body=(-11, 8, 0), chest=1, neck=-3, head=-5, jaw=12, mane=11, tail=10, curl=3, **spread(0.9)),
    dict(body=(6, 4, -2), chest=-2, neck=-3, head=-5, jaw=14, mane=0, tail=6, curl=1, hn=(-3, 0), fn=(10, -6), ff=(6, -5)),
    dict(body=(24, 3, 2), chest=2, neck=-2, head=-2, jaw=-17, mane=-8, tail=-3, curl=-1.5, hn=(1, 0), hf=(4, 0), fn=(20, 0), ff=(15, 0)),
    dict(body=(27, 4, 3), chest=3, neck=2, head=3, jaw=-19, mane=-10, tail=-7, curl=-2.5, hn=(4, 0), hf=(6, 0), fn=(20, 0), ff=(15, 0)),
    dict(body=(22, 4, 1), chest=1, neck=-3, head=-6, jaw=-14, mane=-3, tail=-6, curl=-2, hn=(4, 0), hf=(5, 0), fn=(19, 0), ff=(14, 0)),
    dict(body=(14, 4, -1), neck=-1, head=-2, jaw=-2, mane=5, tail=0, curl=-0.5, hn=(2, 0), fn=(14, -4), ff=(9, -4)),
    dict(body=(7, 3, -1), neck=1, head=1, jaw=3, mane=3, tail=4, curl=1, fn=(6, 0), ff=(3, 0)),
    dict(body=(2, 2, 0), neck=1, head=1, jaw=1, mane=-1, tail=2, curl=0.5, fn=(2, -2)),
    dict(body=(0, 0.5, 0), neck=0.3, head=0.3),
]

# CLAW RAKE, 12 frames, active 6-7: rear back and cock the near claw high, rake it across, follow through.
HIGH = [
    dict(body=(-2, 1, -1), neck=1, head=1, mane=2, tail=2),
    dict(body=(-4, 1, -3), chest=-2, neck=2, head=1, jaw=3, mane=4, tail=3, curl=1, fn=(-2, -9), hn=(1, 0)),
    dict(body=(-6, 0, -5), chest=-3, neck=3, head=2, jaw=5, mane=7, tail=5, curl=1.5, swipe=(-14, -40, 0), hn=(1, 0)),
    dict(body=(-7, -1, -6), chest=-4, neck=3, head=3, jaw=7, mane=9, tail=6, curl=2, swipe=(-24, -62, 6), hn=(2, 0)),
    dict(body=(-7, -1, -7), chest=-5, neck=3, head=3, jaw=9, mane=11, tail=7, curl=2.5, swipe=(-28, -70, 10), hn=(2, 0)),
    dict(body=(-1, -1, -4), chest=-2, neck=2, head=2, jaw=10, mane=5, tail=5, curl=1.5, swipe=(-48, -48, 0), hn=(0, 0)),
    dict(body=(9, 2, 2), chest=3, neck=-1, head=-2, jaw=6, mane=-7, tail=-3, curl=-1, swipe=(-72, 16, -8), hn=(1, 0), ff=(5, 0)),
    dict(body=(12, 4, 4), chest=4, neck=-2, head=-4, jaw=1, mane=-9, tail=-6, curl=-2, swipe=(-66, 30, 0), hn=(3, 0), ff=(6, 0)),
    dict(body=(10, 5, 4), chest=3, neck=0, head=-1, jaw=-3, mane=-3, tail=-6, curl=-2, swipe=(-44, 6, 0), hn=(2, 0), ff=(6, 0)),
    dict(body=(6, 3, 1), chest=1, neck=1, head=1, jaw=-2, mane=3, tail=-2, curl=-0.5, fn=(10, -4), ff=(3, 0)),
    dict(body=(2, 2, 0), neck=1, head=1, mane=1, tail=2, curl=0.5, fn=(3, -2)),
    dict(body=(0, 0.5, 0), neck=0.3, head=0.3),
]

# LOW CLAW SWIPE, 12 frames, active 6-7: drop and draw the near claw back, sweep it along the floor.
LOW = [
    dict(body=(-2, 2, 0), neck=-1, head=-1, tail=2),
    dict(body=(-5, 5, 1), chest=2, neck=-3, head=-3, jaw=2, mane=4, tail=5, curl=1.5, **spread(0.6)),
    dict(body=(-7, 7, 2), chest=3, neck=-4, head=-4, jaw=4, mane=7, tail=7, curl=2, hn=(-4, 0), hf=(-2, 0), fn=(-6, -3), ff=(-6, 0)),
    dict(body=(-8, 8, 2), chest=3, neck=-4, head=-5, jaw=6, mane=9, tail=8, curl=2.5, hn=(-4, 0), hf=(-2, 0), fn=(-10, -6), ff=(-8, 0)),
    dict(body=(-8, 8, 2), chest=3, neck=-4, head=-5, jaw=8, mane=10, tail=9, curl=2.5, hn=(-4, 0), hf=(-2, 0), fn=(-11, -8), ff=(-8, 0)),
    dict(body=(2, 7, 2), chest=2, neck=-4, head=-5, jaw=8, mane=2, tail=5, curl=1, swipe=(-4, -14, -4), hn=(-4, 0), ff=(-6, 0)),
    dict(body=(11, 6, 2), chest=2, neck=-5, head=-6, jaw=5, mane=-7, tail=-2, curl=-1, swipe=(-54, 24, -14), hn=(-2, 0), ff=(-14, 0)),
    dict(body=(14, 6, 3), chest=3, neck=-3, head=-4, jaw=1, mane=-9, tail=-5, curl=-2, swipe=(-60, 32, -10), hn=(0, 0), ff=(-14, 0)),
    dict(body=(10, 7, 3), chest=2, neck=-2, head=-2, jaw=-3, mane=-4, tail=-4, curl=-1.5, swipe=(-30, 6, -6), ff=(-9, 0)),
    dict(body=(5, 5, 1), chest=1, neck=-1, head=-1, jaw=-3, mane=2, tail=0, fn=(8, -3), hn=(-2, 0)),
    dict(body=(1, 3, 0), neck=0, head=0, mane=1, tail=2, curl=0.5, fn=(2, -2)),
    dict(body=(0, 0.5, 0)),
]

attack, high, low, crouch, dashprep, landing, hit, heavyhit, lowblock = (
    table(t) for t in (ATTACK, HIGH, LOW, CROUCH, DASHPREP, LANDING, HIT, HEAVYHIT, LOWBLOCK))


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


# run, jump, block, guard break, intro, victory, ko, special1 and special2 keep the existing art.
ANIMS = [('Idle', 'idle', idle, ms([4] * 12)),
         ('Walk', 'walk', walk, ms([2] * 12)),
         ('Retreat', 'retreat', retreat, ms([3] * 12)),
         ('Crouch', 'crouch', crouch, ms([3, 3, 3, 30])),
         ('DashPrep', 'dashprep', dashprep, ms([3] * 5 + [24])),
         ('Landing', 'landing', landing, ms([3] * 5 + [30])),
         ('Exhaustion', 'exhaustion', exhaustion, ms([8] * 8)),
         ('Bite', 'attack', attack, ms([1, 1, 2, 2, 2, 2, 3, 2, 2, 3, 3, 2 + 24])),
         ('ClawRake', 'high', high, ms([1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4 + 24])),
         ('LowSwipe', 'low', low, ms([1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4 + 24])),
         ('LowBlock', 'lowblock', lowblock, ms([3] * 5 + [30])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('HeavyHit', 'heavyhit', heavyhit, ms([4] * 5 + [24]))]
