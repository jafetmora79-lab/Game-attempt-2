"""Geometry QA of the victory poses, no Blender needed.   MONSTER=stage3 python tools/blender_rig/qa_victory.py [anim ...]

Per frame it solves the pose and checks, in the torso's own frame:
  keep-out  no point of a limb or tentacle (after its first bone) comes closer to the central eye, or to the torso
            ellipses, than it was in the painted pose (minus a small tolerance): nothing folds into the body or over the eye
  side      a limb tip never crosses the eye's vertical axis (mirrored limbs stay on their own side)
  planted   a claw with a zero offset keeps its tip on the floor (the IK may not run out of reach: no foot sliding)
  reach     a claw that is offset reaches within 1.5 px of where it was sent, else the clamp hides a bad pose
  joints    largest turn of every limb bone from the painted pose, and largest tentacle curl, against the safe ranges
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rigmath import A, BONES, CHAINS, apply, ang, solve, wrap   # noqa: E402

MONSTER = os.environ['MONSTER']
P = importlib.import_module('poses_' + MONSTER)
EYE = getattr(A, 'RIGID_DISCS', None) and A.RIGID_DISCS[0] or (A.BODY_SEEDS[0][0], A.BODY_SEEDS[0][1], 5)   # no painted eye disc: keep out of the body centre
SEEDS = getattr(A, 'BODY_SEEDS', None) or [(EYE[0], EYE[1], 30, 20)]
SAFE_LIMB_TURN = {'upper': 100.0, 'mid': 150.0, 'blade': 150.0}
SAFE_CURL = 48.0
TOL_EYE, TOL_BODY = 1.5, 0.12


def ellipse_val(p):
    return min(((p[0] - cx) / rx) ** 2 + ((p[1] - cy) / ry) ** 2 for cx, cy, rx, ry in SEEDS) ** 0.5


def samples(M, name, c):
    pts = []
    for bn in c['bones'][1:]:
        h, t = BONES[bn]['head'], BONES[bn]['tail']
        for k in (0.0, 0.34, 0.67, 1.0):
            pts.append((bn, apply(M[bn], (h[0] + (t[0] - h[0]) * k, h[1] + (t[1] - h[1]) * k))))
    return pts


REST = solve(dict(body=(0, 0, 0), core={}, shut=0.0, limb={}, tent={}))


def rest_table():
    out = {}
    for name, c in CHAINS.items():
        out[name] = [(bn, math.dist(p, EYE[:2]), ellipse_val(p)) for bn, p in samples(REST, name, c)]
    return out


RT = rest_table()


def check(spec):
    M = solve(spec)
    inv = np.linalg.inv(M['torso'])
    issues = []
    stats = dict(turn=0.0, curl=0.0)
    for name, c in CHAINS.items():
        for (bn, p), (_, d0, e0) in zip(samples(M, name, c), RT[name]):
            q = apply(inv, p)
            d, e = math.dist(q, EYE[:2]), ellipse_val(q)
            if d < min(d0, EYE[2] + 6) - TOL_EYE:
                issues.append(f'{bn} nears the eye ({d:.1f}px, painted {d0:.1f})')
            if e < min(e0, 1.0) - TOL_BODY:
                issues.append(f'{bn} sinks into the torso ({e:.2f}, painted {e0:.2f})')
        if c['kind'] == 'tentacle':
            for v in spec['tent'].get(name, {}).get('curl', []):
                stats['curl'] = max(stats['curl'], abs(v))
            if stats['curl'] > SAFE_CURL:
                issues.append(f'{name} curl {stats["curl"]:.0f} beyond +-{SAFE_CURL:.0f}')
        else:
            ub, mb, tb = c['bones']
            tip0 = np.array(BONES[tb]['tail'], float)
            tip = apply(M[tb], tip0)
            off = np.array(spec['limb'].get(name, (0, 0, 0))[:2], float)
            err = float(np.linalg.norm((tip - tip0) - off))
            moved = float(np.linalg.norm(tip - tip0))
            if not off.any() and moved > 0.8:
                issues.append(f'planted {name} slides {moved:.1f}px')
            elif off.any() and err > 1.5:
                issues.append(f'{name} short of target by {err:.1f}px')
            if (apply(inv, tip)[0] - EYE[0]) * (tip0[0] - EYE[0]) < 0:
                issues.append(f'{name} tip crosses the body axis')
            for kind, bn in zip(('upper', 'mid', 'blade'), c['bones']):
                h, t = BONES[bn]['head'], BONES[bn]['tail']
                turn = abs(wrap(ang(apply(M[bn], t) - apply(M[bn], h)) - ang(np.subtract(t, h))))
                stats['turn'] = max(stats['turn'], turn)
                if turn > SAFE_LIMB_TURN[kind] + abs(spec['body'][2]):
                    issues.append(f'{bn} turned {turn:.0f} deg')
    return issues, stats


def main():
    names = sys.argv[1:] or ['victory', 'vidle']
    bad = 0
    for a in P.ANIMS:
        if a[1] not in names:
            continue
        worst = dict(turn=0.0, curl=0.0)
        for f in range(len(a[3])):
            issues, st = check(a[2](f))
            worst = {k: max(worst[k], st[k]) for k in worst}
            for i in issues:
                bad += 1
                print(f'  {a[1]} f{f:02d}: {i}')
        print(f'{MONSTER} {a[1]}: {len(a[3])} frames, largest limb-bone turn {worst["turn"]:.0f} deg, largest tentacle curl {worst["curl"]:.0f} deg')
    print('QA', 'PASS' if not bad else f'{bad} issue(s)')
    return bad


if __name__ == '__main__':
    sys.exit(1 if main() else 0)
