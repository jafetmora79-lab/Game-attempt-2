"""THE SOVEREIGN choreography. Faces RIGHT: forward = +x, positive angle = clockwise on screen.
Layered motion: hips lead, chest, neck and head follow; arms and tentacles lag further and trail with a wave
that travels from the root to the tip. Every loop starts on the painted pose. Frame counts and ticks follow
data/sovereign.js (V191)."""
import math
import os

from rigmath import BONES, CHAINS, TAU, apply, solve

NAMES = ('tl', 'ml', 'bl', 'r', 'rt', 'br', 'mid')
N = {k: len(CHAINS[f'ten_{k}']['bones']) for k in NAMES}
AMP = dict(tl=5.0, ml=5.0, bl=4.0, r=4.0, rt=5.5, br=4.0, mid=4.5)     # wave size at the tip, degrees
OFF = dict(tl=0.0, ml=1.1, bl=2.3, r=0.6, rt=1.4, br=2.9, mid=1.8)     # each tentacle has its own phase


LOW_TIPS = ('bl', 'br', 'mid')       # tentacles whose tips hang near the floor
SLACK = 7                             # a tip may hang this much lower than painted (it is 9 px above the floor)


def tip_y(spec, k):
    M = solve(spec)
    last = CHAINS[f'ten_{k}']['bones'][-1]
    return apply(M[last], BONES[last]['tail'])[1]


def ground(spec):
    """lift tentacle tips that would hang under the floor by curling the whole tentacle upward."""
    for k in LOW_TIPS:
        limit = BONES[CHAINS[f'ten_{k}']['bones'][-1]]['tail'][1] + SLACK
        if tip_y(spec, k) <= limit:
            continue
        curl = spec['tent'][f'ten_{k}']['curl']
        base = list(curl)
        for amount in range(1, 40):
            ok = None
            for sign in (1, -1):
                trial = [v + sign * amount * (0.4 + 0.6 * i / (len(base) - 1)) for i, v in enumerate(base)]
                spec['tent'][f'ten_{k}']['curl'] = trial
                if tip_y(spec, k) <= limit:
                    ok = trial
                    break
            if ok:
                break
        else:
            spec['tent'][f'ten_{k}']['curl'] = base
    return spec


def float_clear(spec):
    """a floating body must not hang its claws under the floor: lift the whole body by whatever they dip."""
    if 'leg_l' not in spec['arm'] and 'leg_r' not in spec['arm']:
        return spec
    for _ in range(3):
        M = solve(spec)
        dip = max(apply(M[f'leg_{s_}.blade'], BONES[f'leg_{s_}.blade']['tail'])[1] - BONES[f'leg_{s_}.blade']['tail'][1]
                  for s_ in ('l', 'r') if f'leg_{s_}' in spec['arm'])
        if dip <= 0.3:
            break
        bx, by, br = spec['body']
        spec['body'] = (bx, by - dip, br)
    return spec


def pose(body=(0, 0, 0), chest=0, neck=0, head=0, al=(0, 0, 0), ar=(0, 0, 0), ll=(0, 0), lr=(0, 0), T=None,
         fl=None, fr=None):
    """al/ar: arm (shoulder, elbow, wrist). ll/lr: planted foot offsets. fl/fr: a leg that HANGS (hip, knee,
    ankle degrees, no ground contact) instead of being planted: the Sovereign floats. T: {tentacle: [angle]}."""
    t = {f'ten_{k}': dict(curl=list((T or {}).get(k, [0.0] * N[k]))) for k in NAMES}
    arm = {'arm_l': al, 'arm_r': ar}
    if fl is not None:
        arm['leg_l'] = fl
    if fr is not None:
        arm['leg_r'] = fr
    return ground(float_clear(dict(body=body, core={'chest': (chest, 0, 0), 'neck': (neck, 0, 0), 'head': (head, 0, 0)}, tent=t,
                arm=arm, limb={'leg_l': (ll[0], ll[1], 0), 'leg_r': (lr[0], lr[1], 0)})))


def flow(k, ph, scale=1.0, lag=0.55, bias=0.0, root=0.0):
    """a wave that starts at the root and reaches the tip later; zero at ph = 0. bias: steady bend per bone,
    root: extra swing of the whole tentacle at the first bone."""
    n = N[k]
    o = OFF[k]
    out = [scale * AMP[k] * (0.35 + 0.65 * i / (n - 1)) * (math.sin(ph - lag * i + o) - math.sin(-lag * i + o))
           for i in range(n)]
    out = [v + bias for v in out]
    out[0] += root
    return out


def waves(ph, scale=1.0, **extra):
    """all tentacles; extra: {name: (bias, root)}."""
    return {k: flow(k, ph, scale, bias=extra.get(k, (0, 0))[0], root=extra.get(k, (0, 0))[1]) for k in NAMES}


def key(f, pts):
    """smooth interpolation through (frame, value) keys, held before the first and after the last."""
    if f <= pts[0][0]:
        return pts[0][1]
    for (a, va), (b, vb) in zip(pts, pts[1:]):
        if f <= b:
            t = (f - a) / (b - a)
            return va + (vb - va) * (0.5 - 0.5 * math.cos(math.pi * t))
    return pts[-1][1]


def lagged(pts, d):
    """the same keys arriving d frames later (limbs and tentacles trail the body)."""
    return [(f + d, v) for f, v in pts]


# ------------------------------------------------------------------ floating moves
def hang(lean, ph, swing=3.0, lag=0.9):
    """both legs dangle from the hips: they trail the body (a leaning body swings them back) and sway a little
    behind it. The paws stay roughly level. Returns (left, right) as (hip, knee, ankle) degrees."""
    out = []
    for side, off in ((1, 0.0), (-1, 0.7)):
        hip = 0.55 * lean + swing * math.sin(ph - lag - off)
        knee = 0.7 * lean + 1.4 * swing * math.sin(ph - lag * 1.7 - off)
        ankle = -(0.55 * lean + hip + knee) * 0.7
        out.append((hip, knee, ankle))
    return out


def trail(k, s, ph, scale=1.6, drag=-4.0):
    """tentacles stream opposite to the motion; s (0..1) = how hard the surge is."""
    return waves(ph, scale, **{n: (drag * s, drag * 1.6 * s) for n in NAMES})


def idle(f):
    """6 frames x 12 ticks: hovering. The body rises off the floor and sinks back; the legs hang and sway behind
    it; chest, neck and head follow later, arms and tentacles trail furthest."""
    ph = TAU * f / 6

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))

    rise = 3.0 * (0.5 - 0.5 * math.cos(ph))           # painted pose = resting on the floor, then it floats up
    fl, fr = hang(0.0, ph, 2.2)
    fl = tuple(v - 0.0 for v in fl)
    return pose((w(0.15, 0.5), -rise, w(0.2, 0.6)), chest=w(0.5, 0.9), neck=w(0.9, 1.1), head=w(1.5, 1.8),
                al=(w(1.2, 1.6), w(1.7, 3.6), w(2.2, 2.8)), ar=(w(1.5, -1.6), w(2.0, -3.6), w(2.5, -2.8)),
                fl=(fl[0] - 2.2 * math.sin(-0.9), fl[1] - 3.1 * math.sin(-1.53), fl[2]),
                fr=(fr[0] - 2.2 * math.sin(-1.6), fr[1] - 3.1 * math.sin(-2.23), fr[2]), T=waves(ph + 0.3, 1.2))


def glide(f, lean_peak, back=False):
    """12 frames x 3 ticks. He does not step: he tips toward where he is going and floats there, then
    rights himself. Forward = lean in with head and chest leading and the legs trailing behind; backward =
    lean away. Tentacles stream the other way, arms and legs swing back a beat later."""
    ph = TAU * f / 12
    s = 0.5 - 0.5 * math.cos(ph)                       # 0 upright, 1 fully leaning (upright again at the loop point)
    s2 = 0.5 - 0.5 * math.cos(ph - 0.8) - (0.5 - 0.5 * math.cos(-0.8))     # arms and legs arrive later
    sg = -1 if back else 1
    lean = sg * lean_peak * s
    bob = 1.6 * math.sin(2 * ph - 0.4)
    fl, fr = hang(lean, ph, 3.0, 1.0)
    return pose((sg * 5.0 * s, -(2.0 * s + 1.2 * s + bob * (0.4 + 0.6 * s)) + 0.0, lean),
                chest=-0.35 * lean + 1.2 * math.sin(2 * ph - 0.9), neck=-0.4 * lean, head=-0.7 * lean + 1.6 * math.sin(2 * ph - 2.0),
                al=(-sg * 7 * s2 + 1.5 * math.sin(ph - 1.0), sg * 10 * s2 + 3 * math.sin(ph - 1.6), 3 * math.sin(ph - 2.2)),
                ar=(-sg * 7 * s2 - 1.5 * math.sin(ph - 1.3), sg * 10 * s2 - 3 * math.sin(ph - 1.9), -3 * math.sin(ph - 2.5)),
                fl=fl, fr=fr, T=trail(None, s, 2 * ph + 0.3, 1.5, 4.5 if back else -4.5))


def walk(f):
    return glide(f, 17.0)


def retreat(f):
    return glide(f, 12.0, back=True)


def victory(f):
    """10 frames x 8 ticks, loops from the painted pose: he rises on his own power, arms open, crown lifts,
    every tentacle flares and ripples, then he settles."""
    ph = TAU * f / 10
    e = 0.5 - 0.5 * math.cos(ph)
    e2 = 0.5 - 0.5 * math.cos(ph - 0.7) - (0.5 - 0.5 * math.cos(-0.7))

    def w(lag, amp):
        return amp * (math.sin(ph - lag) + math.sin(lag))

    T = waves(ph + 0.4, 2.0)
    for k in NAMES:
        fl_ = -1.5 if k in ('bl', 'br') else 6.5
        T[k] = [v + fl_ * e2 * (0.4 + 0.6 * i / (N[k] - 1)) for i, v in enumerate(T[k])]
    fl, fr = hang(0.0, ph, 2.0, 1.2)
    return pose((w(0.2, 0.5), -7.0 * e - w(0.4, 0.8), -0.5 * e), chest=-2.2 * e2 + w(0.6, 0.8), neck=-2.2 * e2 + w(1.0, 0.9),
                head=-5.5 * e2 + w(1.6, 1.6),
                al=(6 * e2, 12 * e2 + w(1.8, 2.8), 6 * e2 + w(2.4, 3.2)), ar=(-6 * e2, -12 * e2 - w(2.1, 2.8), -6 * e2 - w(2.7, 3.2)),
                fl=(fl[0] - 2 * math.sin(-1.2) + 2 * e2, fl[1] + 3 * e2, fl[2] - 2 * e2),
                fr=(fr[0] - 2 * math.sin(-1.9) - 2 * e2, fr[1] - 3 * e2, fr[2] + 2 * e2), T=T)


# ------------------------------------------------------------------ keyed moves
def keyed(f, body=None, chest=None, neck=None, head=None, arm=None, legs=None, tent=None, wav=None, tph=0.0,
          rise=None, fk=None):
    """every channel is a list of (frame, value) keys; missing channels stay at the painted pose.
    arm: {'l': [(s, e, w) keys...]} as three channel lists; legs: spread, drop; tent: bias per group."""
    g = lambda pts, d=0.0: key(f, lagged(pts, d)) if pts else 0.0
    bx, by, br = (g(body[i]) for i in range(3)) if body else (0, 0, 0)
    chest_v, neck_v, head_v = g(chest, 0.4), g(neck, 0.8), g(head, 1.2)
    if rise:
        by -= g(rise)                           # floating: the whole body lifts off the floor
    fl = tuple(g(fk['l'][i], 0.6 + 0.4 * i) for i in range(3)) if fk else None
    fr = tuple(g(fk['r'][i], 0.6 + 0.4 * i) for i in range(3)) if fk else None
    arms = {}
    for side in ('l', 'r'):
        ch = (arm or {}).get(side)
        arms[side] = tuple(g(ch[i], 1.0 + 0.4 * i) for i in range(3)) if ch else (0, 0, 0)
    ll = (g(legs['llx']) if legs else 0, g(legs['lly']) if legs else 0)
    lr = (g(legs['lrx']) if legs else 0, g(legs['lry']) if legs else 0)
    T = {}
    for k in NAMES:
        bias = key(f, tent[k]) if tent and k in tent else 0.0
        scale = key(f, wav) if wav else 0.6
        T[k] = [v + bias * (0.4 + 0.6 * i / (N[k] - 1)) for i, v in enumerate(flow(k, TAU * f / 10 + tph, scale))]
        T[k][0] += bias * 0.5
    return pose((bx, by, br), chest_v, neck_v, head_v, arms['l'], arms['r'], ll, lr, T, fl, fr)


def spread(k0, k1=None):
    return k0


def legs_for(pts, spread_x, lift=None):
    """spread feet wider as the body sinks: pts = body-drop keys, spread_x = max extra spread."""
    d = max(abs(v) for _, v in pts) or 1
    return dict(llx=[(f, -spread_x * v / d) for f, v in pts], lrx=[(f, spread_x * v / d) for f, v in pts],
                lly=[(0, 0)], lry=[(0, 0)])


# crouch, 4 frames: settle low, head and tentacles still catching up
CR_BY = [(0, 3), (1, 6), (2, 9), (3, 8)]
def crouch(f):
    return keyed(f, body=[[(0, 0), (3, 0)], CR_BY, [(0, 0), (1, 0.8), (3, 1.0)]],
                 chest=[(0, 1), (3, 2)], neck=[(0, 1), (3, 2)], head=[(0, 2), (2, 4), (3, 3)],
                 legs=legs_for(CR_BY, 5), tent=dict(bl=[(0, 0), (3, -4)], br=[(0, 0), (3, -4)], tl=[(0, 0), (3, -3)],
                                                    r=[(0, 0), (3, -3)]), wav=[(0, 0.5), (3, 0.5)])


# low block, 6 frames: drop low, forearms in, tentacles spread low as a guard; settles with a tremor
LB_BY = [(0, 5), (1, 12), (2, 16), (3, 14.5), (5, 15)]
def lowblock(f):
    return keyed(f, body=[[(0, -1), (2, -5), (5, -5)], LB_BY, [(0, 0.5), (2, 2), (5, 1.5)]],
                 chest=[(0, 1), (2, 5), (5, 4)], neck=[(0, 1), (2, 4), (5, 3)], head=[(0, 2), (2, 7), (3, 5.5), (5, 6)],
                 arm=dict(l=[[(0, 0), (2, -3), (5, -3)], [(0, -4), (2, -20), (5, -17)], [(0, 0), (2, -7), (5, -6)]],
                          r=[[(0, 0), (2, 3), (5, 3)], [(0, 4), (2, 20), (5, 17)], [(0, 0), (2, 7), (5, 6)]]),
                 legs=legs_for(LB_BY, 8),
                 tent=dict(tl=[(0, 0), (2, -8), (5, -7)], r=[(0, 0), (2, -8), (5, -7)], rt=[(0, 0), (2, -6), (5, -5)],
                           ml=[(0, 0), (2, -5), (5, -4)], bl=[(0, 0), (2, 6), (5, 5)], br=[(0, 0), (2, 6), (5, 5)]),
                 wav=[(0, 0.6), (2, 1.0), (5, 1.0)], tph=1.0)


# block, 6 frames: a quick brace that holds, tentacles pulled in around the body
def block(f):
    return keyed(f, body=[[(0, -1.5), (1, -3.5), (2, -3), (5, -3)], [(0, 2), (1, 4.5), (2, 4), (5, 4)],
                          [(0, -0.8), (1, -2), (2, -1.7), (5, -1.7)]],
                 chest=[(0, 1), (1, 2.5), (5, 2)], neck=[(0, 1), (1, 2.5), (5, 2)], head=[(0, 2), (1, 5), (2, 4), (5, 4)],
                 arm=dict(l=[[(0, 0), (1, -2), (5, -2)], [(0, -3), (1, -12), (2, -10), (5, -10)], [(0, -1), (1, -5), (5, -4)]],
                          r=[[(0, 0), (1, 2), (5, 2)], [(0, 3), (1, 12), (2, 10), (5, 10)], [(0, 1), (1, 5), (5, 4)]]),
                 legs=dict(llx=[(0, -1), (1, -3), (5, -3)], lrx=[(0, 1), (1, 3), (5, 3)], lly=[(0, 0)], lry=[(0, 0)]),
                 tent=dict(tl=[(0, 0), (1, -7), (2, -6), (5, -6)], r=[(0, 0), (1, -7), (2, -6), (5, -6)],
                           rt=[(0, 0), (1, -5), (5, -5)], ml=[(0, 0), (1, -5), (5, -4)], bl=[(0, 0), (1, 4), (5, 3)],
                           br=[(0, 0), (1, 4), (5, 3)]),
                 wav=[(0, 0.7), (1, 1.2), (5, 0.7)], tph=0.5)


# hit, 4 frames: the blow throws the floating body back and up, the head whips later, the legs swing forward
# past the hips and the tentacles trail the other way; then it rights itself
def hit(f):
    return keyed(f, body=[[(0, -6.5), (1, -9), (2, -3.5), (3, -1)], [(0, 0), (1, 0), (2, 0), (3, 0)],
                          [(0, -6), (1, -8), (2, -2.5), (3, -0.5)]], rise=[(0, 3), (1, 4.5), (2, 2), (3, 0.5)],
                 chest=[(0, -3), (1, -4), (2, 1), (3, 0)], neck=[(0, -2), (1, -4), (2, 2), (3, 0)],
                 head=[(0, -3), (1, -7), (2, 3), (3, 0)],
                 arm=dict(l=[[(0, 4), (1, 8), (2, -2), (3, 0)], [(0, 5), (1, 14), (2, -4), (3, 0)], [(0, 2), (1, 6), (2, -2), (3, 0)]],
                          r=[[(0, -5), (1, -9), (2, 2), (3, 0)], [(0, -6), (1, -15), (2, 4), (3, 0)], [(0, -2), (1, -7), (2, 2), (3, 0)]]),
                 fk=dict(l=[[(0, -7), (1, -11), (2, 3), (3, 0)], [(0, -5), (1, -9), (2, 4), (3, 0)], [(0, 4), (1, 7), (2, -2), (3, 0)]],
                         r=[[(0, -6), (1, -10), (2, 3), (3, 0)], [(0, -6), (1, -10), (2, 5), (3, 0)], [(0, 4), (1, 7), (2, -2), (3, 0)]]),
                 tent=dict(tl=[(0, 4), (1, 9), (2, -4), (3, 0)], ml=[(0, 3), (1, 8), (2, -3), (3, 0)],
                           bl=[(0, -3), (1, -7), (2, 3), (3, 0)], r=[(0, 4), (1, 9), (2, -4), (3, 0)],
                           rt=[(0, 5), (1, 10), (2, -5), (3, 0)], br=[(0, -3), (1, -7), (2, 3), (3, 0)],
                           mid=[(0, 5), (1, 9), (2, -3), (3, 0)]),
                 wav=[(0, 1.4), (3, 0.8)], tph=2.0)


# guard break, 6 frames: blown open, reels, then slumps dazed and holds, tentacles sinking last
def guardbreak(f):
    return keyed(f, body=[[(0, -8), (1, -11), (2, -9), (3, -6), (5, -5)], [(0, 0), (1, 0), (2, 4), (3, 8), (5, 10)],
                          [(0, -6), (1, -8), (2, -3), (3, 2), (5, 2.5)]],
                 chest=[(0, -4), (1, -5), (2, 0), (3, 3), (5, 4)], neck=[(0, -4), (1, -5), (2, 1), (3, 4), (5, 5)],
                 head=[(0, -8), (1, -9), (2, 1), (3, 7), (4, 8.5), (5, 9)],
                 arm=dict(l=[[(0, 5), (1, 8), (2, 3), (5, 0)], [(0, 10), (1, 18), (2, 8), (5, 4)], [(0, 5), (1, 9), (5, 3)]],
                          r=[[(0, -6), (1, -9), (2, -3), (5, 0)], [(0, -11), (1, -19), (2, -8), (5, -4)], [(0, -5), (1, -9), (5, -3)]]),
                 legs=dict(llx=[(0, -2), (1, -4), (3, -6), (5, -7)], lrx=[(0, -2), (1, -5), (3, 2), (5, 7)],
                           lly=[(0, 0)], lry=[(0, -4), (1, -4), (2, 0)]),
                 tent=dict(tl=[(0, 9), (1, 12), (2, 0), (3, -6), (5, -9)], ml=[(0, 8), (1, 11), (2, 0), (3, -5), (5, -8)],
                           bl=[(0, 6), (1, 9), (2, 2), (3, -3), (5, -6)], r=[(0, 9), (1, 12), (2, 0), (3, -6), (5, -9)],
                           rt=[(0, 8), (1, 12), (2, 0), (3, -7), (5, -10)], br=[(0, 6), (1, 9), (2, 2), (3, -3), (5, -6)],
                           mid=[(0, 6), (1, 9), (2, 0), (3, -5), (5, -8)]),
                 wav=[(0, 1.5), (2, 1.0), (5, 0.5)], tph=1.0)


# jump, 10 frames: no push-off with the legs; he draws himself down, then simply lifts and floats. The legs hang and
# trail, tentacles billow up as he rises and stream upward as he sinks, then he settles back to the floor.
JP_RISE = [(0, 0), (1, 0), (2, 3), (3, 8), (4, 10), (5, 10.5), (6, 9), (7, 5), (8, -1), (9, 1)]
def jump(f):
    return keyed(f, body=[[(0, 0), (2, 0), (4, 1.5), (6, 1), (8, 0), (9, 0)], [(0, 0), (9, 0)],
                          [(0, 0.5), (1, 1.2), (2, -1.5), (4, -3), (6, -1), (8, 1.5), (9, 0)]], rise=JP_RISE,
                 chest=[(0, 1), (1, 2), (2, -2), (4, -1.5), (7, 0), (8, 3), (9, 0)],
                 neck=[(0, 1), (1, 2), (2, -2), (4, -2), (7, 0), (8, 3), (9, 0)],
                 head=[(0, 3), (1, 5), (2, -3), (4, -3), (7, 0), (8, 5), (9, 1)],
                 arm=dict(l=[[(0, 0), (2, 5), (4, 6), (8, 0)], [(0, -2), (1, -6), (2, 10), (4, 14), (7, 5), (8, -8), (9, 0)], [(0, 0), (3, 6), (8, -3), (9, 0)]],
                          r=[[(0, 0), (2, -5), (4, -6), (8, 0)], [(0, 2), (1, 6), (2, -10), (4, -14), (7, -5), (8, 8), (9, 0)], [(0, 0), (3, -6), (8, 3), (9, 0)]]),
                 fk=dict(l=[[(0, 1), (1, 3), (2, 6), (3, 5), (5, 4), (7, 2), (8, -2), (9, 0)],
                            [(0, 2), (1, 5), (2, 12), (3, 9), (5, 7), (7, 4), (8, -3), (9, 0)],
                            [(0, 0), (1, -2), (2, -8), (3, -6), (5, -5), (7, -2), (8, 2), (9, 0)]],
                         r=[[(0, 1), (1, 3), (2, 8), (3, 7), (5, 6), (7, 3), (8, -3), (9, 0)],
                            [(0, 2), (1, 5), (2, 9), (3, 11), (5, 9), (7, 5), (8, -4), (9, 0)],
                            [(0, 0), (1, -2), (2, -6), (3, -8), (5, -6), (7, -3), (8, 2), (9, 0)]]),
                 tent=dict(tl=[(0, -2), (1, 3), (2, -7), (4, -9), (6, 4), (8, -5), (9, 0)],
                           ml=[(0, -2), (1, 3), (2, -7), (4, -8), (6, 4), (8, -5), (9, 0)],
                           bl=[(0, 0), (1, 5), (2, -6), (4, -8), (6, 6), (8, -3), (9, 0)],
                           r=[(0, -2), (1, 3), (2, -7), (4, -9), (6, 4), (8, -5), (9, 0)],
                           rt=[(0, -2), (1, 4), (2, -8), (4, -10), (6, 5), (8, -5), (9, 0)],
                           br=[(0, 0), (1, 5), (2, -6), (4, -8), (6, 6), (8, -3), (9, 0)],
                           mid=[(0, 0), (1, 4), (2, -7), (4, -8), (6, 4), (8, -4), (9, 0)]),
                 wav=[(0, 0.6), (3, 1.5), (6, 1.5), (9, 0.8)], tph=0.8)


# ko, 14 frames, holds the last: shudders under the blow, staggers back, legs fold, collapses, tentacles go slack
KO_BY = [(0, 0), (2, 0), (5, 5), (8, 15), (10, 21), (13, 22)]
def ko(f):
    return keyed(f, body=[[(0, -5), (1, -9), (3, -12), (6, -13), (9, -12), (13, -11)], KO_BY,
                          [(0, -4), (1, -6), (3, -7), (6, -3), (9, 5), (13, 8)]],
                 chest=[(0, -4), (1, -5), (4, -3), (8, 5), (13, 7)], neck=[(0, -3), (1, -5), (4, 0), (9, 7), (13, 9)],
                 head=[(0, -5), (1, -9), (3, -5), (6, 3), (10, 11), (13, 12)],
                 arm=dict(l=[[(0, 4), (2, 6), (8, 2), (13, 0)], [(0, 6), (2, 12), (9, 8), (13, 6)], [(0, 3), (13, 4)]],
                          r=[[(0, -5), (2, -7), (8, -2), (13, 0)], [(0, -7), (2, -13), (9, -8), (13, -6)], [(0, -3), (13, -4)]]),
                 legs=dict(llx=[(0, -1), (4, -4), (9, -9), (13, -11)], lrx=[(0, -1), (4, 0), (9, 9), (13, 12)],
                           lly=[(0, 0)], lry=[(0, -4), (2, -4), (4, 0)]),
                 tent=dict(tl=[(0, 7), (2, 10), (5, -2), (9, -9), (13, -12)], ml=[(0, 6), (2, 9), (5, -2), (9, -8), (13, -11)],
                           bl=[(0, 5), (2, 8), (5, 0), (9, -5), (13, -8)], r=[(0, 7), (2, 10), (5, -2), (9, -9), (13, -12)],
                           rt=[(0, 7), (2, 10), (5, -3), (9, -10), (13, -13)], br=[(0, 5), (2, 8), (5, 0), (9, -5), (13, -8)],
                           mid=[(0, 5), (2, 8), (5, -1), (9, -7), (13, -10)]),
                 wav=[(0, 1.6), (4, 1.2), (9, 0.5), (13, 0.25)], tph=1.5)


def ms(ticks):
    return [round(t * 1000 / 60) for t in ticks]


# attack, high, low, special1 and special2 keep the existing art (painted slash arcs, orb, eruption, stretched tendrils).
ANIMS = [('Idle', 'idle', idle, ms([12] * 6)),
         ('Walk', 'walk', walk, ms([3] * 12)),
         ('Retreat', 'retreat', retreat, ms([3] * 12)),
         ('Crouch', 'crouch', crouch, ms([3, 3, 3, 30])),
         ('Jump', 'jump', jump, ms([5] * 9 + [30])),
         ('Block', 'block', block, ms([3] * 5 + [30])),
         ('LowBlock', 'lowblock', lowblock, ms([3] * 5 + [30])),
         ('HitReaction', 'hit', hit, ms([3, 3, 3, 24])),
         ('GuardBreak', 'guardbreak', guardbreak, ms([7] * 5 + [30])),
         ('Victory', 'victory', victory, ms([8] * 10)),
         ('KO', 'ko', ko, ms([8] * 13 + [30]))]


def extreme_poses():
    return [idle(0), block(1), lowblock(2), hit(1), guardbreak(3), victory(5), jump(4), ko(13), walk(2)]


POSE_NAMES = ['neutral', 'block', 'lowblock', 'hit', 'guardbreak', 'victory', 'jump', 'ko', 'walk']
POSES = extreme_poses
