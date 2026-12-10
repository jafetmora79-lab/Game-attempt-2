"""Laboratory tank animations for every form of the main character (not used in combat).

One slow tank idle plus personality actions per lineage, built from the same rigs as the combat moves.
Faces LEFT: forward (toward the glass it is looking at) = -x. Only rotation and translation, as everywhere.
Render: tank_render.py (Blender), pack for the game: tank_build.py.
"""
import json
import math
import os

import numpy as np

from rigmath import A, BONES, CHAINS, MONSTER, ROOT, TAU, apply, solve

# amp: how far this form's legs may travel before they tear; drop: how far the body may sink before it clips the floor;
# lunge: how far the body may travel sideways with its feet planted.
# front: the leg (or arm) that reaches; second: the leg beside it; upper: free legs; roll: torso rotation factor
FORMS = {
    'stage1': dict(line='hatchling', front='tML', second='tUL', upper=['tR'], roll=1.0, amp=1, drop=0.6),
    'stage2': dict(line='hatchling', front='legUL', second='legLL', upper=['legUR'], roll=0.9, amp=0.8, drop=0.8),
    'stage3': dict(line='devourer', front='Lup', second='Llow', upper=['Rl'], roll=0.6),
    'stage4': dict(line='devourer', front='A', second='B', upper=['G'], roll=0.6, amp=0.55, drop=1),
    'stage5': dict(line='devourer', front='UL', second='ML', upper=['R2'], roll=0.6, amp=0.7, drop=1),
    '007':    dict(line='devourer', front='clawFA', second='clawFB', upper=['clawC'], roll=0.35, amp=0.5, drop=1),
    'jug3':   dict(line='juggernaut', front='FL', second='LL', upper=['FR'], roll=0.55, amp=0.7, drop=0.6, lunge=0.8),
    'jug4':   dict(line='juggernaut', front='FL', second='LL', upper=['FR'], roll=0.5, amp=0.65, drop=0.45, lunge=0.8),
    'jug5':   dict(line='juggernaut', front='A', second='B', upper=[], roll=0.45, amp=0.45, drop=0.4, lunge=0.6),
    'jug6':   dict(line='juggernaut', front='A', second='B', upper=[], roll=0.12, amp=0.35, drop=0.25, lunge=0.4),
    'nm3':    dict(line='nightmare', front='legUL', second='legLL', upper=['legUR'], roll=0.8, amp=0.9, drop=1),
    'nm4':    dict(line='nightmare', front='L1', second='L2', upper=['L6'], roll=0.6, amp=0.85, drop=1),
    'nm5':    dict(line='nightmare', front='UL', second='LL', upper=[], roll=0.4, amp=0.7, drop=1),
    'nm6':    dict(line='nightmare', front='FL1', second='FL2', upper=[], roll=0.1, amp=0.05, drop=0.35, lunge=0.3),
}
CFG = FORMS[MONSTER]
TENTS = [n for n, c in CHAINS.items() if c['kind'] == 'tentacle']


def body_scale():
    """feet and body travel scale with how big the creature is drawn."""
    xs = [v[0] for v in json.load(open(os.path.join(ROOT, A.OUT, 'rig_data.json')))['verts']]
    return max(0.55, min(1.35, (max(xs) - min(xs)) / 95.0))


S = body_scale()


def K(t, body=(0, 0, 0), front=(0, 0), second=(0, 0), upper=(0, 0), sway=6.0, reach=0.0, head=0.0, jaw=0.0, shut=0.0):
    """one keyframe; t is 0..1 along the action."""
    return (t, np.array([*body, *front, *second, *upper, sway, reach, head, jaw, shut], float))


def smooth(u):
    return u * u * (3 - 2 * u)


def sample(keys, u):
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if u <= t1:
            return a + (b - a) * smooth(max(0.0, (u - t0) / (t1 - t0)))
    return keys[-1][1]


def spec_from(v, ph):
    bx, by, br, fx, fy, sx, sy, ux, uy, sway, reach, head, jaw, shut = v
    amp, drop = CFG.get('amp', 1.0), CFG.get('drop', 1.0)
    spec = dict(body=(bx * S * CFG.get('lunge', 1.0), (by * drop if by > 0 else by) * S, br * CFG['roll']), core={}, limb={}, tent={}, shut=float(max(0.0, shut)))
    offs = {}
    for name, (dx, dy) in [(CFG['front'], (fx, fy)), (CFG['second'], (sx, sy))] + [(u, (ux, uy)) for u in CFG['upper']]:
        offs[name] = (dx * S * amp, dy * S * amp)
    for i, name in enumerate(TENTS):
        n = len(CHAINS[name]['bones'])
        root, tip = BONES[CHAINS[name]['bones'][0]]['head'], BONES[CHAINS[name]['bones'][-1]]['tail']
        side = 1.0 if tip[1] >= root[1] else -1.0                      # rotation sense that carries this tip forward
        amp = sway * min(1.0, 4.0 / n)
        curl = [amp * ((j + 1) / n) * math.sin(ph + 1.7 * i - 0.6 * j) for j in range(n)]
        dx, dy = offs.get(name, (0, 0))
        push = reach if name == CFG['front'] else 0.35 * reach
        push += -dx * 0.9 if name in offs else 0.0                     # tentacle stand-ins for legs (Stage I)
        lift = -dy * 0.9 if name in offs else 0.0
        curl = [c + side * (push + lift) / n for c in curl]
        spec['tent'][name] = dict(curl=curl)
    for name, o in offs.items():
        if CHAINS.get(name, {}).get('kind') == 'limb':
            spec['limb'][name] = (o[0], o[1], 0)
    if 'head' in A.CORE:                                               # Specimen 007: head, jaw and the front legs that ride with it
        spec['core'] = {'head': (head, 0, 0), 'jaw': (jaw, 0, 0), 'carapace': (-0.3 * br * CFG['roll'], 0, 0)}
        spec['behind'] = 1.0 if abs(head) > 1.5 or abs(br) > 1.5 else 0.0
        face = solve(spec)['head']
        for name in ('clawFA', 'clawFB'):
            base = BONES[CHAINS[name]['bones'][0]]['head']
            carried = apply(face, base) - np.array(base, float)
            o = offs.get(name, (0, 0))
            spec['limb'][name] = (float(carried[0] + o[0]), float(carried[1] + o[1]), 0)
    return spec


def clip(keys, n, cycles=1.0):
    return lambda f: spec_from(sample(keys, f / (n - 1)), TAU * cycles * f / n)


# ---------------------------------------------------------------- the slow tank idle (a loop)
def idle_loop(n, breathe, sway, tap=0.0, look=0.0, still=0.0):
    def fn(f):
        u = f / n
        ph = TAU * u
        b = math.sin(ph)
        t = max(0.0, math.sin(TAU * (u * 2 - 0.9))) if 0.45 < u < 0.7 else 0.0       # one lazy foot lift per loop
        v = K(0, (0.9 * math.sin(ph - 1.3) * (1 - still), breathe * b, 1.8 * math.sin(ph - 0.7) * (1 - still)),
              front=(-1.5 * t, -tap * t), upper=(2.0 * math.sin(ph + 1.1), -2.2 * max(0.0, math.sin(ph + 0.4))),
              sway=sway, head=look * math.sin(ph - 0.9), jaw=-3.0 * (0.5 - 0.5 * math.cos(ph - 0.6)))[1]
        return spec_from(v, ph)
    return fn


def anim(name, n, ticks, keys=None, fn=None, events=None, cycles=1.0, glass=False):
    return dict(name=name, frames=n, ticks=ticks, fn=fn or clip(keys, n, cycles), events=events or {}, glass=glass)


Z = (0, 0, 0)

HATCHLING = [
    anim('tank_idle', 24, 6, fn=idle_loop(24, 2.2, 11.0, tap=4.0, look=4.0)),
    # presses forward to the glass, looks up, looks down, one tap
    anim('peer', 24, 5, glass=True, events={14: 'tap'}, keys=[
        K(0), K(.18, (-7, 1, -9), front=(-5, -4)), K(.36, (-8, -1, 2), front=(-6, -6), sway=9),
        K(.52, (-8, 3, -13), front=(-6, -3), sway=9), K(.58, (-9, 1, -9), front=(-12, -9)), K(.68, (-7, 1, -8), front=(-4, -3)),
        K(.82, (-6, 0, -6)), K(1)]),
    # flinches from something: hops back, shakes, creeps forward again
    anim('startle', 18, 4, keys=[
        K(0), K(.1, (2, 3, 3)), K(.22, (10, -9, 14), front=(5, -9), second=(4, -5), upper=(5, -10), sway=20),
        K(.38, (11, 2, 10), front=(3, -2), upper=(2, -4), sway=18), K(.5, (10, 4, 7), sway=16), K(.72, (6, 3, 2), sway=9),
        K(1)], cycles=3),
]

DEVOURER = [
    anim('tank_idle', 24, 7, fn=idle_loop(24, 2.4, 10.0, tap=5.0, look=5.0)),
    # something small drifts up past the glass: the whole front follows it
    anim('track', 24, 6, keys=[
        K(0), K(.16, (-2, 3, -8), head=-6), K(.34, (-4, 1, -4), front=(-3, -3), head=0, sway=7),
        K(.55, (-3, -2, 8), front=(-4, -9), upper=(1, -6), head=12, jaw=-6, sway=8),
        K(.72, (-1, -3, 12), front=(-3, -7), upper=(2, -8), head=15, jaw=-9, sway=8), K(.86, (0, -1, 4), head=4), K(1)]),
    # coils, lunges and snaps it up, then swallows
    anim('snap', 18, 4, events={7: 'snap'}, keys=[
        K(0), K(.2, (7, 3, 8), front=(4, -3), head=8, jaw=-16, sway=9),
        K(.38, (-11, -1, -7), front=(-9, -8), upper=(-3, -6), head=6, jaw=-26, sway=14),
        K(.46, (-13, 2, -9), front=(-10, -2), upper=(-3, -3), head=-4, jaw=7, shut=1.0, sway=16),
        K(.62, (-8, 3, -5), head=-2, jaw=5, shut=0.9, sway=12), K(.76, (-1, -2, 5), head=8, jaw=-8, shut=0.2),
        K(.86, (1, 2, -2), head=-3, jaw=3), K(1)], cycles=2),
    # reaches out and drags its feelers over the glass
    anim('grope', 24, 6, glass=True, events={8: 'touch', 15: 'touch'}, keys=[
        K(0), K(.2, (-5, 0, -4), front=(-8, -14), upper=(-4, -10), reach=28, sway=8, head=3),
        K(.36, (-9, 0, -6), front=(-14, -18), upper=(-6, -12), reach=52, sway=5, head=5, jaw=-8),
        K(.52, (-9, 2, -7), front=(-13, -7), upper=(-6, -6), reach=40, sway=7, jaw=-5),
        K(.66, (-10, 0, -6), front=(-15, -16), upper=(-7, -13), reach=55, sway=5, head=4, jaw=-9),
        K(.82, (-5, 1, -3), front=(-6, -5), reach=18, sway=8), K(1)]),
]

JUGGERNAUT = [
    anim('tank_idle', 24, 9, fn=idle_loop(24, 2.0, 5.0, tap=3.0, look=2.0, still=0.45)),
    # lifts a foreleg high and drives it into the floor, twice
    anim('stamp', 24, 4, events={8: 'stamp', 19: 'stamp'}, keys=[
        K(0), K(.18, (4, -3, 9), front=(-2, -20), second=(0, -2)), K(.28, (4, -4, 10), front=(-3, -22)),
        K(.35, (-3, 4, -5), front=(-4, 0)), K(.46, (-1, 2, -2), front=(-4, 0)), K(.66, (4, -3, 9), front=(-2, -18)),
        K(.74, (4, -4, 10), front=(-3, -20)), K(.80, (-3, 5, -6), front=(-4, 0)), K(.9, (0, 2, -1)), K(1)]),
    # rocks back and puts its head into the glass, slowly and with all its weight
    anim('headbutt', 22, 5, glass=True, events={11: 'impact'}, keys=[
        K(0), K(.2, (6, 3, 7), sway=6), K(.38, (9, 4, 9), front=(2, -4)), K(.5, (-12, 2, -9), front=(-7, 0), second=(-5, 0)),
        K(.6, (-11, 4, -10), front=(-7, 0), second=(-5, 0)), K(.7, (-4, 1, 1), front=(-3, 0)), K(.84, (1, 0, 3)), K(1)]),
    # sinks onto its legs, shuts down for a while, heaves itself back up
    anim('doze', 32, 9, keys=[
        K(0), K(.18, (0, 5, -3), sway=3), K(.32, (0, 8, -6), upper=(0, 6), sway=2, head=-7),
        K(.46, (0, 7, -5), upper=(0, 6), sway=2, head=-7), K(.58, (0, 9, -6), upper=(0, 6), sway=2, head=-8),
        K(.72, (0, 7, -5), upper=(0, 6), sway=2, head=-7), K(.82, (0, 8, -6), upper=(0, 5), sway=2, head=-7),
        K(.92, (0, -2, 4), sway=7, head=5, jaw=-8), K(1)]),
]

NIGHTMARE = [
    anim('tank_idle', 24, 5, fn=idle_loop(24, 1.5, 9.0, tap=8.0, look=6.0)),
    # dead still, low; then two sharp twitches
    anim('freeze', 32, 4, keys=[
        K(0), K(.1, (-2, 4, -4), front=(-3, -1), sway=0), K(.46, (-2, 4, -4), front=(-3, -1), sway=0),
        K(.5, (-4, 2, -11), front=(-5, -12), upper=(3, -8), sway=14, head=9), K(.56, (-2, 4, -4), front=(-3, -1), sway=0),
        K(.74, (-2, 4, -4), front=(-3, -1), sway=0), K(.78, (1, 3, 7), front=(2, -7), upper=(-4, -11), sway=16, head=-8),
        K(.84, (-2, 4, -4), sway=0), K(.92, (-2, 4, -4), sway=0), K(1)], cycles=4),
    # raises its blade high and draws it slowly down the glass
    anim('scrape', 24, 5, glass=True, events={7: 'scrape', 9: 'scrape', 11: 'scrape', 13: 'scrape', 15: 'scrape'}, keys=[
        K(0), K(.14, (2, 0, 6), front=(-2, -14), reach=10), K(.28, (-8, -2, -4), front=(-18, -28), reach=32, sway=5),
        K(.45, (-9, 0, -6), front=(-19, -18), reach=30, sway=4), K(.62, (-9, 3, -8), front=(-18, -4), reach=22, sway=4),
        K(.72, (-8, 4, -7), front=(-15, 0), reach=14, sway=5), K(.86, (-3, 1, -2), front=(-5, -4)), K(1)]),
    # a sudden strike at the glass and an instant recoil
    anim('lunge', 16, 3, glass=True, events={6: 'impact'}, keys=[
        K(0), K(.24, (7, 4, 6), front=(5, -9), upper=(3, -6), sway=10),
        K(.38, (-15, -4, -11), front=(-20, -12), second=(-8, -3), upper=(-8, -10), reach=40, sway=16, jaw=-18),
        K(.48, (-13, -1, -9), front=(-18, -6), second=(-8, 0), upper=(-6, -6), reach=36, sway=16),
        K(.66, (8, 1, 9), front=(2, -5), upper=(2, -4), sway=14), K(.82, (4, 3, 2), sway=9), K(1)], cycles=2),
]

LINES = dict(hatchling=HATCHLING, devourer=DEVOURER, juggernaut=JUGGERNAUT, nightmare=NIGHTMARE)
TANK = LINES[CFG['line']]
