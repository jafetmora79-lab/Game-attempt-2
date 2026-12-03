"""Pose tables for Specimen 007 (art faces LEFT). Every animation is a list of poses fed to rig007.compose; no whole-sprite scaling."""
import math, copy
from rig007 import *
def S(t): return 0.5 - 0.5 * math.cos(2 * math.pi * t)
def lerp(a, b, k): return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))
def keys(kfs, n, loop=False):
    """kfs: list of (frame_index, pose) ; linear interpolation between keyed poses per part"""
    out = []
    for f in range(n):
        for i in range(len(kfs) - 1):
            if kfs[i][0] <= f <= kfs[i + 1][0]:
                (f0, p0), (f1, p1) = kfs[i], kfs[i + 1]; k = 0 if f1 == f0 else (f - f0) / (f1 - f0)
                k = k * k * (3 - 2 * k)
                names = set(p0) | set(p1); out.append({nm: lerp(p0.get(nm, (0, 0, 0)), p1.get(nm, (0, 0, 0)), k) for nm in names}); break
    return out
GROUND = ('L0', 'TC', 'TD')
def idle(n=16):
    fr = []
    for f in range(n):
        t = f / n; p = {}
        br = S(t); lift = round(br * 3)                 # chest/crest rise and settle 3 px per breath; feet re-planted below
        p['root'] = (0, -lift, 0)
        p['crest'] = (0, -round(S((t + 0.1) % 1) * 2), -3 * math.sin(2 * math.pi * t))        # armour plates lag the breath and tilt slightly
        p['head'] = (round(-2.0 * math.sin(2 * math.pi * (t - 0.1))), round(1.5 * math.sin(2 * math.pi * (t + 0.2))), 0)
        p['jaw'] = (0, 0, -(5 + 6 * math.sin(2 * math.pi * (t + 0.35))))   # jaw hangs and works (negative = opens)
        p['TA'] = (0, 0, 38 * math.sin(2 * math.pi * (t + 0.00)))          # tentacles curl/uncurl on staggered phases
        p['TB'] = (0, 0, 32 * math.sin(2 * math.pi * (t + 0.25)))
        p['TC'] = (0, 0, 20 * math.sin(2 * math.pi * (t + 0.50)))
        p['TD'] = (0, 0, 16 * math.sin(2 * math.pi * (t + 0.75)))
        p['FL'] = (round(1.5 * math.sin(2 * math.pi * (t + 0.5))), 0, 9 * math.sin(2 * math.pi * (t + 0.5)))   # forearm muscle contractions
        p['FR'] = (round(-1.5 * math.sin(2 * math.pi * t)), 0, -9 * math.sin(2 * math.pi * t))
        for nm in GROUND: a = p.get(nm, (0, 0, 0)); p[nm] = (a[0], a[1] + lift, a[2])
        fr.append(p)
    return fr
def walk(n=8):
    fr = []
    for f in range(n):
        t = f / n; bob = round(1.5 * abs(math.sin(2 * math.pi * t))); p = {'root': (0, -bob, 0)}
        for nm, ph in {'L0': 0.0, 'TD': 0.5, 'TC': 0.25}.items():
            u = (t + ph) % 1.0
            if u < 0.5: dx = 4 - 8 * (u / 0.5); dy = 0            # stance: planted, drifts back relative to the body
            else: k = (u - 0.5) / 0.5; dx = -4 + 8 * k; dy = -4 * math.sin(math.pi * k)   # swing: lifted and carried forward
            p[nm] = (round(dx), round(dy) + bob, -4 * math.cos(2 * math.pi * u))
        p['FL'] = (0, 0, 6 * math.sin(2 * math.pi * t)); p['FR'] = (0, 0, -6 * math.sin(2 * math.pi * t))
        p['TA'] = (0, 0, 10 * math.sin(2 * math.pi * (t - 0.2))); p['TB'] = (0, 0, 8 * math.sin(2 * math.pi * (t - 0.4)))
        p['head'] = (round(1.2 * math.sin(2 * math.pi * t)), 0, 0); p['jaw'] = (0, 0, -(2 + 1.5 * math.sin(2 * math.pi * t)))
        fr.append(p)
    return fr
def crouch():
    """entry (frames 0-3): body drops, forelimbs fold at their joints, ground limbs spread to keep contact, tentacles curl in; frame 3 is the held crouch"""
    kf = [(0, {}), (3, {'root': (0, 13, 0), 'head': (-3, 1, 0), 'jaw': (0, 0, -3), 'L0': (-3, -13, 40), 'TC': (0, -10, 25), 'TD': (0, -12, -20), 'FL': (0, 0, 30), 'FR': (0, 0, 24),
                        'TA': (0, 3, 70), 'TB': (0, 4, 60)})]
    return keys(kf, 4)
def attack(n=9):  # regular: FL claw cocks back, short forward jab at contact (frames 4-5), recover
    pu = {'root': (3, 0, 2), 'FL': (4, -2, -22), 'FR': (2, 0, -8), 'jaw': (0, 0, -2), 'head': (2, 0, 0), 'TA': (0, 0, 18), 'TB': (0, 0, 10)}
    ct = {'root': (-18, 0, -9), 'FL': (-26, -4, 95), 'FR': (-6, 0, 30), 'head': (-5, 0, 0), 'jaw': (0, 0, -8), 'TA': (0, 0, -18), 'TB': (0, 0, -14), 'L0': (-4, 0, 6)}
    kf = [(0, {}), (2, pu), (3, pu), (4, ct), (5, ct), (6, {'root': (-4, 0, -3), 'FL': (-8, -1, 30), 'FR': (-2, 0, 8)}), (8, {})]
    return keys(kf, n)
def high(n=9):    # rear up: crest and both forearms rise, strike down-forward at upper-body height
    up = {'root': (5, -3, 4), 'FL': (4, -10, -50), 'FR': (3, -10, -30), 'head': (3, -2, 0), 'jaw': (0, 0, -4), 'crest': (0, -1, -8), 'TA': (0, 0, 35), 'TB': (0, 0, 22), 'L0': (0, 3, 0)}
    ct = {'root': (-16, -5, -8), 'FL': (-26, -18, 100), 'FR': (-10, -10, 45), 'head': (-5, -1, 0), 'jaw': (0, 0, -10), 'crest': (0, 0, 10), 'TA': (0, 0, -22), 'TB': (0, 0, -18), 'L0': (-4, 2, 6)}
    kf = [(0, {}), (2, up), (4, up), (5, ct), (6, ct), (7, {'root': (-4, -1, -3), 'FL': (-8, -8, 30), 'FR': (-4, -5, 14)}), (8, {})]
    return keys(kf, n)
def low(n=9):     # body drops, front claw sweeps along the ground
    dn = {'root': (4, 8, 3), 'L0': (4, -8, -20), 'FL': (0, 0, 22), 'FR': (0, 0, 14), 'TC': (0, -7, 15), 'TD': (0, -8, -10), 'head': (3, 3, 0), 'jaw': (0, 0, -3), 'TA': (0, 4, 50), 'TB': (0, 3, 40)}
    ct = {'root': (-16, 9, -6), 'L0': (-12, -8, 80), 'FL': (-8, 0, 40), 'FR': (0, 0, 20), 'TC': (0, -7, 15), 'TD': (0, -8, -10), 'head': (-5, 3, 0), 'jaw': (0, 0, -8), 'TA': (0, 4, 30), 'TB': (0, 3, 20)}
    kf = [(0, {}), (2, dn), (3, dn), (4, ct), (5, ct), (6, {'root': (-5, 8, -2), 'L0': (-8, -9, 36), 'FL': (-1, 0, 14), 'TC': (0, -7, 12), 'TD': (0, -8, -8)}), (8, {})]
    return keys(kf, n)
def bite(n=9):    # RAVENOUS BITE: head draws back, jaw opens wide, lunge, jaws snap shut, recover
    pu = {'root': (6, 0, 5), 'head': (6, -2, 0), 'jaw': (0, 0, -26), 'crest': (0, 0, -6), 'TA': (0, 0, 30), 'TB': (0, 0, 20), 'L0': (3, 0, -10)}
    op = {'root': (-8, 1, -6), 'head': (-10, 1, 0), 'jaw': (0, 0, -40), 'crest': (0, 0, 8), 'TA': (0, 0, -20), 'TB': (0, 0, -15), 'L0': (-4, 0, 8)}
    sn = {'root': (-12, 1, -8), 'head': (-12, 2, 0), 'jaw': (0, 0, 4), 'crest': (0, 0, 10), 'TA': (0, 0, -25), 'TB': (0, 0, -18), 'L0': (-5, 0, 10)}
    kf = [(0, {}), (1, pu), (3, op), (4, sn), (6, sn), (7, {'root': (-5, 0, -3), 'head': (-5, 0, 0), 'jaw': (0, 0, -8)}), (8, {})]
    return keys(kf, n)
def tendril(n=9): # TENDRIL LASH: the lower tentacle coils back under the body, then unwinds from its root and whips out forward, then retracts
    cu = {'root': (5, 0, 3), 'TD': (6, -4, 95), 'head': (3, 0, 0), 'TA': (0, 0, 30)}
    ex = {'root': (-14, 0, -6), 'TD': (-30, -22, -52), 'head': (-6, 0, 0), 'jaw': (0, 0, -8), 'TA': (0, 0, -25), 'TB': (0, 0, -18)}
    kf = [(0, {}), (2, cu), (4, cu), (5, ex), (6, ex), (7, {'root': (-7, 0, -3), 'TD': (-14, -10, -22)}), (8, {})]
    return keys(kf, n)
BL = lambda n, hit: [(2 if i in hit else 0) for i in range(n)]
ANIMS = {'idle': (idle(16), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0, 0]), 'walk': (walk(8), None), 'crouch': (crouch(), None), 'attack': (attack(), None), 'high': (high(), None),
         'low': (low(), None), 'special1': (bite(), None), 'special2': (tendril(), None)}
def render(name):
    poses, bl = ANIMS[name]; return [compose(p, (bl[i] if bl else 0)) for i, p in enumerate(poses)]
if __name__ == '__main__':
    out = os.path.join(ROOT, 'docs', 'rig007'); os.makedirs(out, exist_ok=True)
    for nm in ANIMS:
        fr = render(nm); sh = Image.new('RGBA', (CW * len(fr), CH), (30, 40, 36, 255))
        for i, f in enumerate(fr): sh.alpha_composite(Image.fromarray(f, 'RGBA'), (i * CW, 0))
        sh.save(os.path.join(out, 'sheet_' + nm + '.png')); print(nm, len(fr))
