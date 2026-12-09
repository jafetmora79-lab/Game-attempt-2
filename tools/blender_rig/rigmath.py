"""Pose maths shared by every monster (no Blender needed). Pick the monster with MONSTER=<id>."""
import importlib
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
MONSTER = os.environ.get('MONSTER', '007')
A = importlib.import_module('anatomy_' + MONSTER)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, A.OUT)
DATA = json.load(open(os.path.join(OUT, 'rig_data.json')))
BONES, CHAINS = DATA['bones'], DATA['chains']
ANCHOR_SRC = (A.ANCHOR[0] - A.PAD[0], A.ANCHOR[1] - A.PAD[1])
TAU = 2 * math.pi


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------ 2D rigid transforms
# Everything is computed in source-pixel space (y down); positive angle = clockwise on screen.
def T(dx, dy):
    return np.array([[1, 0, dx], [0, 1, dy], [0, 0, 1]], float)


def R(deg, c):
    a = math.radians(deg)
    m = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    return T(*c) @ m @ T(-c[0], -c[1])


def apply(m, p):
    return (m @ np.array([p[0], p[1], 1.0]))[:2]


def ang(v):
    return math.degrees(math.atan2(v[1], v[0]))


def wrap(d):
    return (d + 180) % 360 - 180


def solve(spec):
    """spec: body=(dx,dy,deg), core={bone:(deg,dx,dy)}, tent={name:{...}}, limb={name:(dx,dy,deg)}
    -> {bone: 3x3 delta from rest}. Bones are only rotated and translated, never scaled."""
    M = {'root': np.eye(3)}
    bx, by, br = spec.get('body', (0, 0, 0))
    core = spec.get('core', {})
    for name in [n for n in A.CORE if n not in ('root', 'ctrl_bite')]:     # parents listed first
        b = BONES[name]
        deg, dx, dy = core.get(name, (0, 0, 0))
        local = T(dx, dy) @ R(deg, b['head'])
        if name == 'torso':
            local = T(bx, by) @ R(br, b['head']) @ local
        M[name] = M[b['parent']] @ local

    M['ctrl_bite'] = T(spec.get('shut', 0.0), -spec.get('behind', 0.0))   # drives the two shape keys

    for name, c in CHAINS.items():
        parent = M[c['parent']]
        if c['kind'] == 'tentacle':
            p = spec.get('tent', {}).get(name, {})
            n = len(c['bones'])
            cur = parent
            for i, bn in enumerate(c['bones']):
                b = BONES[bn]
                v = np.subtract(b['tail'], b['head'])
                delta = p['curl'][i] if 'curl' in p else 0.0
                ext = p['stretch'][i] if 'stretch' in p else 1.0
                world = cur @ R(delta, b['head'])
                M[bn] = world
                # children slide along this bone when the tentacle extends (organic stretch)
                direction = v / np.linalg.norm(v)
                cur = world @ T(*(direction * np.linalg.norm(v) * (ext - 1.0)))
        elif name in getattr(A, 'FK_LIMBS', ()) or name in spec.get('arm', {}):
            # swinging arm: shoulder, elbow and wrist turn on their own; spec arm={name: (deg, deg, deg)}.
            # A planted leg named in 'arm' swings freely for that frame only (the Ravager's claw swipes).
            cur = parent
            for bn, deg in zip(c['bones'], spec.get('arm', {}).get(name, (0, 0, 0))):
                cur = cur @ R(deg, BONES[bn]['head'])
                M[bn] = cur
        else:
            # planted claw: two-bone IK. mid+blade are one rigid shank, so the claw never bends.
            ub, mb, tb = c['bones']
            root, knee, tip = BONES[ub]['head'], BONES[ub]['tail'], BONES[tb]['tail']
            flat = getattr(A, 'FLAT_FEET', False)
            if flat:
                tip = BONES[tb]['head']     # solve to the ankle; the paw only translates, so it stays level
            dx, dy, lift_deg = spec.get('limb', {}).get(name, (0, 0, 0))
            S = apply(parent, root)
            G = np.array([tip[0] + dx, tip[1] + dy])
            l1 = math.dist(root, knee)
            l2 = math.dist(knee, tip)
            d = np.linalg.norm(G - S)
            dist = min(max(d, abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
            base = ang(G - S)
            a1 = math.degrees(math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)))
            # keep the knee on the same side as the painted pose
            side = np.sign(wrap(ang(np.subtract(knee, root)) - ang(np.subtract(tip, root)))) or 1
            th1 = base + side * a1
            K = S + l1 * np.array([math.cos(math.radians(th1)), math.sin(math.radians(th1))])
            rest1 = ang(np.subtract(knee, root))
            M1 = T(*(S - np.array(root))) @ R(wrap(th1 - rest1), root)
            rest2 = ang(np.subtract(tip, knee))
            M2 = T(*(K - np.array(knee))) @ R(wrap(ang(G - K) - rest2), knee)
            if lift_deg:
                M2 = M2 @ R(lift_deg, knee)
            M[ub], M[mb], M[tb] = M1, M2, M2
            if flat:
                M[tb] = T(*(apply(M2, tip) - np.array(tip, float)))
    return M


def wave(name, phase, amp, lag=0.7, power=1.0):
    """curl that travels from root to tip; larger toward the tip."""
    n = len(CHAINS[name]['bones'])
    return [amp * ((i + 1) / n) ** power * math.sin(phase - i * lag) for i in range(n)]
