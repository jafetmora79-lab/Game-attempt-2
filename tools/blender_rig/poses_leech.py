"""THE LEECH choreography. Faces RIGHT: forward = +x, and "front up" is a NEGATIVE angle.
All animations keep the game's frame counts and tick timing (data/creatures.js)."""
import math

import numpy as np

from rigmath import BONES, CHAINS, TAU, apply, solve

LEG_PARENT = {name: CHAINS[name]['parent'] for name in CHAINS}


FAR_LIKE = {'far1': 'leg4', 'far2': 'leg5'}


def pose(body=(0, 0, 0), core=None, shut=0.0, carry=None, feet=None):
    """carry: {leg: (fraction, lift)}: how far a foot follows its own hip (0 = planted).
    feet: {leg: (dx, dy)}: explicit foot offsets."""
    spec = dict(body=body, core={k: (v, 0, 0) for k, v in (core or {}).items()}, shut=shut, limb={})
    moved = solve(spec)
    for name, (share, lift) in (carry or {}).items():
        hip = BONES[CHAINS[name]['bones'][0]]['head']
        d = apply(moved[LEG_PARENT[name]], hip) - np.array(hip, float)
        spec['limb'][name] = (share * d[0], min(0.0, share * d[1] - lift), 0)     # never below ground
    for name, (dx, dy) in (feet or {}).items():
        spec['limb'][name] = (dx, dy, 0)
    # a far-side leg does what the near leg beside it does, with a shorter step (it is a short leg)
    for far, near in FAR_LIKE.items():
        if far not in spec['limb'] and near in spec['limb']:
            dx, dy, _ = spec['limb'][near]
            spec['limb'][far] = (0.5 * dx, 0.5 * dy, 0)
    return spec


def extreme_poses():
    return [
        pose(),
        pose((-3, -2, -4), {'fore': -12, 'neck': -10, 'head': -9, 'rear': -3, 'tail': 3},      # rear up
             carry={'leg4': (1.0, 3), 'leg5': (1.0, 6)}),
        pose((12, 1, 3), {'fore': 4, 'neck': 5, 'head': 6, 'rear': -5, 'tail': -6},            # pounce
             carry={'leg1': (0.5, 0), 'leg2': (0.6, 0), 'leg3': (0.8, 3), 'leg4': (1.0, 3), 'leg5': (1.0, 2)}),
        pose((-12, 2, -6), {'fore': -6, 'neck': -9, 'head': -12, 'rear': 5, 'tail': 6},        # recoil
             carry={'leg4': (0.5, 2), 'leg5': (0.8, 4)}),
        pose((0, -1, 0), {'rear': -9, 'tail': -9, 'fore': 8, 'neck': 6, 'head': 3},             # hunch
             carry={'leg1': (0.7, 0), 'leg5': (0.8, 0)}),
        pose(shut=1.0),                                                                        # mouth closed
    ]


def idle(f):
    """16 frames: a breath rolls from tail to head, the ring mouth flexes, feet shuffle."""
    ph = TAU * f / 16

    def w(lag, amp):
        return amp * math.sin(ph - lag)

    return pose((0, w(0.8, 1.3), 0),
                {'tail': w(0.0, 3.0), 'rear': w(0.5, 1.8), 'fore': w(1.9, -2.0), 'neck': w(2.5, -2.4), 'head': w(3.1, -2.6)},
                shut=0.22 * (0.5 - 0.5 * math.cos(ph - 1.0)),
                feet={'leg2': (0, -2.0 * max(0.0, math.sin(ph - 0.4))), 'leg4': (0, -2.0 * max(0.0, math.sin(ph + 2.7)))})


# BITE, 8 frames, game ticks [1,1,2,2,3,2,2,2], active frames 3 and 4.
# (body, core angles, mouth closed 0..1, leg carry)
ATTACK = [
    ((-3, 1, -2), {'neck': -3, 'head': -3}, 0.0, {}),
    ((-8, 2, -4), {'rear': 4, 'fore': -6, 'neck': -7, 'head': -7}, 0.0, {'leg5': (0.6, 3)}),              # coil back
    ((3, -1, -2), {'fore': -6, 'neck': -7, 'head': -6}, 0.0, {'leg4': (1.0, 3), 'leg5': (1.0, 5)}),       # launch, mouth high
    ((15, 0, 2), {'rear': -4, 'tail': -4, 'fore': 1, 'neck': 2, 'head': 2}, 0.0,                          # contact, wide open
     {'leg1': (0.5, 0), 'leg2': (0.6, 1), 'leg3': (0.8, 3), 'leg4': (1.0, 2), 'leg5': (1.0, 2)}),
    ((16, -2, 2), {'rear': -4, 'tail': -5, 'fore': 3, 'neck': 4, 'head': 3}, 1.0,                          # clamps shut
     {'leg1': (0.7, 0), 'leg2': (0.8, 0), 'leg3': (0.9, 0), 'leg4': (1.0, 0), 'leg5': (1.0, 0)}),
    ((10, 1, 2), {'rear': -2, 'tail': -2, 'fore': 1, 'neck': 1, 'head': -2}, 0.8,                         # tears away
     {'leg1': (0.6, 0), 'leg2': (0.7, 0), 'leg3': (0.8, 0), 'leg4': (0.9, 0), 'leg5': (0.9, 1)}),
    ((3, 0, 0), {'neck': -1, 'head': -1}, 0.25, {'leg2': (0.5, 1), 'leg4': (0.5, 2), 'leg5': (0.5, 2)}),
    ((0, 0, 0), {}, 0.0, {}),
]


def attack(f):
    body, core, shut, carry = ATTACK[f]
    return pose(body, core, shut, carry)


# HIT, 5 frames at 3 ticks. (body, core angles, mouth, leg carry)
HIT = [
    ((-8, 1, -4), {'fore': -5, 'neck': -8, 'head': -10, 'tail': 5}, 0.35, {'leg4': (0.5, 2), 'leg5': (0.8, 4)}),
    ((-12, 3, -5), {'rear': 6, 'tail': 7, 'fore': -3, 'neck': -6, 'head': -8}, 0.6,                       # compressed
     {'leg3': (0.3, 0), 'leg4': (0.6, 2), 'leg5': (0.8, 4)}),
    ((-8, 2, -3), {'rear': 3, 'tail': -4, 'fore': 1, 'neck': -2, 'head': -3}, 0.35, {'leg5': (0.6, 2)}),   # tail whips back
    ((-3, 1, -1), {'tail': -3, 'neck': 2, 'head': 2}, 0.1, {}),
    ((0, 0, 0), {}, 0.0, {}),
]


def hit(f):
    body, core, shut, carry = HIT[f]
    return pose(body, core, shut, carry)


# WALK / RETREAT, 4 frames x 4 ticks. THE LEECH moves 2.1 px/tick forward and 1.8 back, so a planted
# foot has to slide back under the body by speed*4 per frame to stay put on the ground. A foot is
# planted for 3 frames (front, middle, back) and swings forward on the 4th. Legs step tail to head.
STEP_PHASE = {'leg1': 0, 'leg2': 1, 'leg3': 2, 'leg4': 3, 'leg5': 1}


def gait(f, stride, lean, lift=3.5):
    """stride: foot offsets per frame in px, positive = walking forward."""
    feet = {}
    for leg, phase in STEP_PHASE.items():
        k = (f + phase) % 4
        dx = (stride, 0.0, -stride, 0.0)[k]
        feet[leg] = (dx, -lift if k == 3 else 0.0)
    for far, phase in (('far1', 1), ('far2', 3)):             # opposite to the near leg beside it
        k = (f + phase) % 4
        feet[far] = (0.55 * (stride, 0.0, -stride, 0.0)[k], -0.7 * lift if k == 3 else 0.0)
    ph = TAU * f / 4

    def w(lag, amp):
        return amp * math.sin(ph - lag)

    return pose((0, 2.5 + w(0.6, 1.0), lean),          # sits a little low so the legs can reach
                {'tail': w(0.0, 3.5), 'rear': w(0.7, 2.0), 'fore': w(2.1, -2.0), 'neck': w(2.8, -2.4), 'head': w(3.5, -2.6)},
                feet=feet)


def walk(f):
    return gait(f, 7.5, 0.5)


def retreat(f):
    return gait(f, -6.5, -2.0)


# CROUCH, 3 frames x 3 ticks, holds the last. (The game never ducks this body: noCrouch.)
CROUCH = [
    ((0, 3, 0), {'tail': -2, 'neck': 3, 'head': 2}),
    ((0, 6, 0), {'rear': 3, 'tail': -3, 'fore': -1, 'neck': 5, 'head': 4}),
    ((0, 8, 0), {'rear': 5, 'tail': -4, 'fore': -2, 'neck': 6, 'head': 5}),
]


def crouch(f):
    body, core = CROUCH[f]
    return pose(body, core)


# JUMP, 6 frames x 5 ticks. The game moves the sprite up and down; these are body shapes only.
# (body, core angles, {leg: (dx, dy)} foot offsets)
JUMP = [
    ((-2, 6, 0), {'rear': 4, 'tail': -3, 'neck': 3, 'head': 2}, {}),                                      # gather
    ((2, -4, -5), {'fore': -5, 'neck': -5, 'head': -4, 'tail': 6, 'rear': 3},                             # spring
     {'leg1': (-2, -1), 'leg2': (-3, -1), 'leg3': (-3, -3), 'leg4': (1, -8), 'leg5': (1, -10)}),
    ((2, -6, -3), {'fore': -2, 'neck': -2, 'head': -1, 'rear': -4, 'tail': -6},                           # rising, tuck
     {'leg1': (4, -8), 'leg2': (4, -9), 'leg3': (1, -10), 'leg4': (-2, -10), 'leg5': (-3, -8)}),
    ((2, -6, 2), {'fore': 3, 'neck': 3, 'head': 2, 'rear': -6, 'tail': -8},                               # apex, curled
     {'leg1': (5, -9), 'leg2': (4, -10), 'leg3': (1, -10), 'leg4': (-3, -8), 'leg5': (-4, -5)}),
    ((1, -3, 4), {'fore': 3, 'neck': 2, 'head': -2, 'rear': -2, 'tail': 3},                               # falling, legs reach
     {'leg1': (-1, -5), 'leg2': (0, -5), 'leg3': (1, -4), 'leg4': (2, -2), 'leg5': (2, -1)}),
    ((0, 5, 1), {'rear': 3, 'tail': -4, 'neck': 3, 'head': 3}, {}),                                       # land
]


def jump(f):
    body, core, feet = JUMP[f]
    return pose(body, core, feet=feet)


# The three other attacks. (body, core angles, mouth closed 0..1, leg carry, foot offsets)
# HIGH, 7 frames; the game lifts the sprite itself (lift 0..34), contact on frames 3-4.
HIGH = [
    ((-4, 6, 0), {'neck': 3, 'head': 2, 'tail': -3}, 0.0, {}, {}),                                        # gather
    ((0, -2, -6), {'fore': -6, 'neck': -6, 'head': -5, 'tail': 4}, 0.0, {},                               # spring
     {'leg3': (-2, -2), 'leg4': (1, -8), 'leg5': (2, -11)}),
    ((6, -4, -9), {'fore': -6, 'neck': -7, 'head': -6, 'rear': 3, 'tail': 6}, 0.0, {},                    # rising
     {'leg1': (-2, -2), 'leg2': (-2, -4), 'leg3': (0, -7), 'leg4': (2, -12), 'leg5': (3, -15)}),
    ((13, -5, -5), {'fore': -3, 'neck': -3, 'head': -2, 'tail': 3}, 0.0, {},                              # mouth wide
     {'leg1': (3, -7), 'leg2': (3, -8), 'leg3': (4, -9), 'leg4': (5, -11), 'leg5': (6, -12)}),
    ((15, -4, 0), {'fore': 3, 'neck': 4, 'head': 3, 'rear': -3, 'tail': -3}, 1.0, {},                     # clamp
     {'leg1': (4, -8), 'leg2': (3, -9), 'leg3': (3, -9), 'leg4': (4, -9), 'leg5': (5, -8)}),
    ((7, -2, 3), {'fore': 2, 'neck': 2, 'tail': 2}, 0.5, {},                                              # dropping
     {'leg1': (1, -4), 'leg2': (1, -4), 'leg3': (2, -3), 'leg4': (3, -2), 'leg5': (3, -2)}),
    ((0, 5, 1), {'rear': 3, 'tail': -4, 'neck': 3, 'head': 3}, 0.0, {}, {}),                              # land
]

# LOW, 9 frames; the head goes down to floor height and scythes forward on frames 4-6.
LOW = [
    ((-2, 1, 0), {'neck': -2, 'head': -2}, 0.0, {}, {}),
    ((-6, 2, 0), {'fore': 1, 'neck': 1, 'tail': -3}, 0.0, {}, {}),
    ((-9, 4, 1), {'fore': 2, 'neck': 2, 'head': 1, 'tail': -5, 'rear': 2}, 0.0, {}, {}),                  # drawn back
    ((-4, 4, 1), {'fore': 2, 'neck': 3, 'head': 2, 'tail': -4}, 0.0, {}, {}),
    ((9, 5, 2), {'fore': 2, 'neck': 4, 'head': 2, 'rear': -3}, 0.0,                                      # strike
     {'leg1': (0.3, 0), 'leg2': (0.4, 0)}, {'leg4': (9, 0), 'leg5': (8, -1)}),
    ((16, 5, 2), {'fore': 2, 'neck': 4, 'head': 3, 'rear': -4, 'tail': -3}, 0.7,                         # full reach
     {'leg1': (0.5, 0), 'leg2': (0.6, 0), 'leg3': (0.7, 1)}, {'leg4': (13, 0), 'leg5': (11, -1)}),
    ((14, 5, 2), {'fore': 2, 'neck': 4, 'head': 2, 'rear': -3, 'tail': -2}, 1.0,
     {'leg1': (0.5, 0), 'leg2': (0.6, 0), 'leg3': (0.7, 0)}, {'leg4': (12, 0), 'leg5': (10, 0)}),
    ((7, 3, 1), {'fore': 1, 'neck': 2, 'head': 0}, 0.4, {'leg2': (0.5, 1)}, {'leg4': (6, -2), 'leg5': (5, -2)}),
    ((2, 2, 0), {'neck': 0}, 0.1, {}, {}),
]

# PARASITIC LUNGE, 7 frames; the game drives it forward, contact on frames 3-4.
LUNGE = [
    ((-6, 4, -2), {'neck': -3, 'head': -3, 'tail': -3}, 0.0, {}, {}),
    ((-12, 8, -3), {'rear': 6, 'tail': -5, 'fore': -5, 'neck': -6, 'head': -5}, 0.0, {}, {}),             # deep coil
    ((2, -1, -7), {'fore': -4, 'neck': -4, 'head': -4, 'tail': 5}, 0.0, {},                               # launch
     {'leg3': (-1, -3), 'leg4': (3, -9), 'leg5': (4, -11)}),
    ((17, -4, -2), {'fore': -1, 'neck': -1, 'tail': 5, 'rear': 3}, 0.0, {},                               # flying, wide open
     {'leg1': (2, -5), 'leg2': (3, -6), 'leg3': (5, -7), 'leg4': (9, -8), 'leg5': (10, -9)}),
    ((18, -2, 3), {'fore': 3, 'neck': 4, 'head': 3, 'rear': -4, 'tail': -5}, 1.0, {},                     # latches
     {'leg1': (6, -7), 'leg2': (6, -7), 'leg3': (7, -7), 'leg4': (9, -5), 'leg5': (10, -5)}),
    ((7, 3, 2), {'neck': 2, 'head': -2, 'tail': 2}, 0.5, {}, {'leg4': (4, 0), 'leg5': (4, -1)}),
    ((0, 1, 0), {'neck': 1}, 0.0, {}, {}),
]


def table(rows):
    def fn(f):
        body, core, shut, carry, feet = rows[f]
        return pose(body, core, shut, carry, feet)
    return fn


high, low, lunge = table(HIGH), table(LOW), table(LUNGE)


# BLOCK, 4 frames x 3 ticks, holds the last: hunches down behind a half-closed mouth.
BLOCK = [
    ((-1, 2, 0), {'neck': 2, 'head': 1}, 0.2, {}, {}),
    ((-3, 4, 1), {'rear': 2, 'tail': -3, 'neck': 3, 'head': 2}, 0.45, {}, {}),
    ((-4, 5, 1), {'rear': 3, 'tail': -4, 'neck': 4, 'head': 2}, 0.6, {}, {}),
    ((-4, 5, 1), {'rear': 3, 'tail': -4, 'neck': 4, 'head': 2}, 0.6, {}, {}),
]

# GUARD BREAK, 4 frames x 8 ticks: thrown up on its back legs.
BREAK = [
    ((-5, -3, -14), {'fore': -6, 'neck': -5, 'head': -4, 'tail': 8, 'rear': 5}, 0.0,
     {'leg3': (0.7, 1), 'leg4': (1.0, 0), 'leg5': (1.0, 0)}, {}),
    ((-8, -5, -26), {'fore': -10, 'neck': -9, 'head': -6, 'tail': 16, 'rear': 10}, 0.0,
     {'leg3': (0.9, 0), 'leg4': (1.0, 0), 'leg5': (1.0, 0)}, {}),
    ((-9, -5, -25), {'fore': -9, 'neck': -8, 'head': -6, 'tail': 15, 'rear': 9}, 0.0,
     {'leg3': (0.9, 0), 'leg4': (1.0, 0), 'leg5': (1.0, 0)}, {}),
    ((-5, -2, -12), {'fore': -5, 'neck': -4, 'head': -3, 'tail': 6, 'rear': 4}, 0.0,
     {'leg3': (0.5, 0), 'leg4': (1.0, 0), 'leg5': (1.0, 0)}, {}),
]

block, guardbreak = table(BLOCK), table(BREAK)


def victory(f):
    """16 frames, same beats as the current one: 4 breathing, 4 half risen, 4 reared up, 4 settling."""
    group, k = divmod(f, 4)
    rise = (0.0, 0.5, 1.0, 0.45)[group]
    sway = math.sin(TAU * k / 4)
    shut = 0.25 * max(0.0, sway) if group != 2 else 0.0
    return pose((-8 * rise, -5 * rise + (1 - rise) * 1.2 * sway, -23 * rise),
                {'tail': 14 * rise + 2 * sway, 'rear': 9 * rise, 'fore': -9 * rise - sway,
                 'neck': -8 * rise - 1.5 * sway, 'head': -5 * rise - 2 * sway},
                shut,
                {'leg3': (0.9 * rise, 0), 'leg4': (rise, 2 * rise * max(0.0, sway)), 'leg5': (rise, 3 * rise * max(0.0, -sway))})


POSE_NAMES = ['neutral', 'rear_up', 'pounce', 'recoil', 'hunch', 'mouth_closed']
POSES = extreme_poses
ANIMS = [('Idle', 'idle', idle, [67] * 16),
         ('BasicAttack', 'attack', attack, [20, 20, 30, 30, 50, 30, 30, 330]),     # game ticks, then a pause
         ('HitReaction', 'hit', hit, [50, 50, 50, 50, 400]),
         ('Walk', 'walk', walk, [67] * 4),
         ('Retreat', 'retreat', retreat, [67] * 4),
         ('Crouch', 'crouch', crouch, [50, 50, 400]),
         ('Jump', 'jump', jump, [83, 83, 83, 83, 83, 400]),
         ('HighAttack', 'high', high, [50, 50, 33, 50, 50, 50, 400]),
         ('LowAttack', 'low', low, [17, 33, 33, 17, 33, 33, 33, 33, 400]),
         ('ParasiticLunge', 'special1', lunge, [67, 67, 67, 50, 100, 83, 500]),
         ('Block', 'block', block, [50, 50, 50, 500]),
         ('GuardBreak', 'guardbreak', guardbreak, [130, 130, 130, 500]),
         ('Victory', 'victory', victory, [67] * 16)]
