"""All animations of one form as skeleton pose lists. python tools/skel_anims.py <form> <anim|all> [seed]   -> PixelLab frames in assets/source/pixellab/form<n>s/
Facing west (native). Offsets are in sprite units (see skel_lib.pose). 'S' = front-facing appendages sorted top -> bottom; 'R' = the rest."""
import math, sys
sys.path.insert(0, 'tools')
from skel_lib import *
TENT = ('tentacle', 'curl', 'tendril', 'arm')
def sets(I):
    b, root = I['base'], I['base'][I['root']]; tents = [i for i, g in enumerate(I['groups']) if any(t in g[0].lower() for t in TENT)]
    legs = [i for i in range(len(I['groups'])) if i not in tents]
    tipx = lambda i: b[I['groups'][i][-1]]['x'] - root['x']; tipy = lambda i: b[I['groups'][i][-1]]['y']
    S = sorted([i for i in legs if tipx(i) < -0.005], key=tipy); R = sorted([i for i in legs if tipx(i) >= -0.005], key=tipy)
    if not S: S = sorted(legs, key=tipx)[:max(1, len(legs) // 2)]; R = [i for i in legs if i not in S]
    return dict(S=S, R=R, T=tents, legs=legs, tipx=tipx, tipy=tipy)
def build(I, name):
    G = sets(I); S, R, T, legs = G['S'], G['R'], G['T'], G['legs']; P = lambda **k: pose(I, **k); tip = G['tipx']
    def mv(spec):          # spec: {'S0': (dx,dy), 'S*': ..., 'R*': ..., 'T*': ..., 'L*': ...}
        m = {}
        for key, val in spec.items():
            grp = {'S': S, 'R': R, 'T': T, 'L': legs}[key[0]]
            if key[1] == '*': idx = grp
            elif key[1] == '-': idx = grp[-1:]
            else: idx = [grp[int(key[1])]] if len(grp) > int(key[1]) else []
            for i in idx: m[i] = val
        return m
    out = []
    if name == 'idle':
        for k in range(8):
            t = 2 * math.pi * k / 8; m = {i: (0.015 * math.sin(t + i), 0.012 * math.sin(t + i * 0.7)) for i in legs}; m.update({i: (0.06 * math.sin(t + i * 1.3), 0.03 * math.sin(t * 2 + i)) for i in T})
            out.append(P(body=(0, -0.02 * (0.5 + 0.5 * math.sin(t))), moves=m, squash=-0.02 * math.sin(t)))
    elif name == 'walk':
        for k in range(8):
            t = 2 * math.pi * k / 8; m = {}
            for j, i in enumerate(legs):
                ph = t + (math.pi if j % 2 else 0) + (0.7 if tip(i) > 0 else 0); m[i] = (-0.16 * math.cos(ph), 0.0, 0.20 * max(0, math.sin(ph)))
            for i in T: m[i] = (0.08 * math.sin(t + i), 0.04 * math.sin(2 * t + i))
            out.append(P(body=(0, -0.025 * abs(math.sin(t))), moves=m))
    elif name == 'crouch':
        for f in (0.35, 0.7, 1.0):
            out.append(P(body=(0, 0.12 * f), moves=mv({'L*': (0.12 * f * (-1 if False else 1), 0.04 * f)}) | {i: ((-0.18 if tip(i) < 0 else 0.18) * f, 0.05 * f) for i in legs}, squash=0.0))
    elif name == 'jump':
        seq = [(0.10, 0.0, 'c'), (0.14, 0.0, 'c'), (-0.04, 0.0, 'x'), (-0.04, 0.0, 't'), (-0.04, 0.0, 't'), (-0.02, 0.0, 'd'), (0.08, 0.0, 'c'), (0.02, 0.0, 'c')]
        for by, _, kind in seq:
            m = {}
            for i in legs:
                sg = -1 if tip(i) < 0 else 1
                m[i] = {'c': (0.14 * sg, 0.05), 'x': (0.10 * sg, 0.18), 't': (-0.10 * sg, -0.30), 'd': (0.16 * sg, 0.08)}[kind]
            for i in T: m[i] = {'c': (0.05, 0), 'x': (0.1, -0.1), 't': (0.15, -0.25), 'd': (0.05, 0.05)}[kind]
            out.append(P(body=(0, by), moves=m))
    elif name in ('attack', 'high', 'low', 'special1'):
        wind = [(0.05, 0.03, 0.08, -0.03), (0.10, 0.05, 0.17, -0.08)]
        if name == 'attack':
            ks = [((0.04, 0.03), (0.08, -0.03), 0.05), ((0.08, 0.05), (0.17, -0.08), 0.10), ((-0.12, 0.02), (-0.50, -0.05), -0.30), ((-0.20, 0.01), (-0.85, 0.0), -0.48), ((-0.20, 0.01), (-0.85, 0.0), -0.48), ((-0.10, 0.02), (-0.40, 0.0), -0.20), ((-0.04, 0.0), (-0.15, 0.0), -0.06), ((0, 0), (0, 0), 0)]
        elif name == 'high':
            ks = [((0.04, 0.04), (0.06, 0.04), 0.04), ((0.08, 0.06), (0.14, 0.12), 0.08), ((-0.08, -0.04), (-0.35, -0.60), -0.20), ((-0.14, -0.06), (-0.62, -1.05), -0.30), ((-0.14, -0.06), (-0.62, -1.05), -0.30), ((-0.08, -0.03), (-0.35, -0.55), -0.15), ((-0.03, 0), (-0.12, -0.15), -0.05), ((0, 0), (0, 0), 0)]
        elif name == 'low':
            ks = [((0.04, 0.08), (0.10, 0.02), 0.06), ((0.08, 0.12), (0.20, 0.05), 0.12), ((-0.12, 0.14), (-0.55, 0.22), -0.30), ((-0.22, 0.14), (-0.95, 0.25), -0.52), ((-0.22, 0.14), (-0.95, 0.25), -0.52), ((-0.10, 0.10), (-0.45, 0.15), -0.22), ((-0.04, 0.04), (-0.15, 0.05), -0.08), ((0, 0), (0, 0), 0)]
        else:       # special1: pounce / bite lunge, whole body, all front limbs spread wide
            ks = [((0.10, 0.08), (0.14, -0.04), 0.10), ((0.16, 0.12), (0.26, -0.10), 0.18), ((0.18, 0.12), (0.30, -0.10), 0.20), ((-0.20, 0.0), (-0.70, -0.20), -0.40), ((-0.40, -0.02), (-1.20, -0.30), -0.70), ((-0.46, 0.0), (-1.30, -0.15), -0.80), ((-0.46, 0.0), (-1.30, -0.15), -0.80), ((-0.26, 0.02), (-0.80, 0.0), -0.45), ((-0.08, 0), (-0.25, 0), -0.12), ((0, 0), (0, 0), 0)]
        RS = {'attack': 0.85, 'high': 0.55, 'low': 0.62, 'special1': 0.7}[name]
        for body, top, rest in ks:
            m = {}
            k2 = (top[0] * RS, top[1] * RS); rest = rest * RS
            for n_, i in enumerate(S): m[i] = (k2[0], k2[1]) if n_ < 2 or name == 'special1' else (rest, 0)
            if name == 'low': m = {i: ((k2[0], k2[1]) if n_ >= len(S) - 2 else (rest * 0.4, -0.05)) for n_, i in enumerate(S)}
            for i in R: m[i] = (rest * 0.35, 0.0)
            for i in T: m[i] = (rest * 0.5, -0.05)
            out.append(P(body=body, moves=m))
    elif name in ('block', 'lowblock'):
        low = name == 'lowblock'
        for f in (0.5, 1.0, 1.0):
            m = {i: (-0.05 * f, (-0.26 if not low else -0.10) * f) for i in S}; m.update({i: (0.0, 0.02 * f) for i in R}); m.update({i: (-0.15 * f, -0.2 * f) for i in T})
            out.append(P(body=(0.03 * f, (0.12 if low else 0.03) * f), moves=m, squash=0.0))
    elif name in ('hit', 'guardbreak'):
        gb = name == 'guardbreak'
        for f in ((0.4, 0.9, 1.0, 0.5, 0.0) if not gb else (0.4, 0.9, 1.0, 0.8, 0.3)):
            m = {i: ((0.18 if tip(i) < 0 else -0.05) * f * (1.4 if gb else 1), -0.10 * f) for i in legs}; m.update({i: (0.2 * f, -0.1 * f) for i in T})
            out.append(P(body=((0.14 if gb else 0.10) * f, (0.06 if gb else 0.03) * f), moves=m, squash=0.06 * f))
    elif name == 'ko':
        for f in (0.15, 0.4, 0.65, 0.85, 1.0, 1.0, 1.0):
            m = {i: ((-0.28 if tip(i) < 0 else 0.28) * f, 0.30 * f) for i in legs}; m.update({i: (0.25 * f, 0.25 * f) for i in T})
            out.append(P(body=(0.10 * f, 0.34 * f), moves=m, squash=-0.04 * f))
    elif name == 'victory':
        for k in range(8):
            t = 2 * math.pi * k / 8; m = {i: (-0.10, -0.55 + 0.18 * math.sin(t + n_)) for n_, i in enumerate(S)}; m.update({i: (0.0, 0.0) for i in R}); m.update({i: (-0.2 * math.sin(t + i), -0.4 + 0.15 * math.sin(t * 2)) for i in T})
            out.append(P(body=(0, -0.05 + 0.03 * math.sin(t)), moves=m))
    elif name == 'special2':        # tendril lash: tentacles snap back, then whip forward over the body
        for k, (a, bd) in enumerate([(0.5, 0.05), (1.0, 0.1), (1.0, 0.1), (-1.0, -0.12), (-1.8, -0.18), (-1.8, -0.18), (-1.0, -0.1), (-0.3, -0.03), (0, 0)]):
            m = {i: (a * 0.9, -0.5 * abs(a) * (1 if a > 0 else 0.3)) for i in T}; m.update({i: (bd * 1.2, 0) for i in S}); out.append(P(body=(bd, 0.01), moves=m))
    return out
ANIMS = ['idle', 'walk', 'crouch', 'jump', 'attack', 'high', 'low', 'block', 'lowblock', 'hit', 'guardbreak', 'ko', 'victory', 'special1', 'special2']
if __name__ == '__main__':
    n = int(sys.argv[1]); I = info(n); names = ANIMS if sys.argv[2] == 'all' else sys.argv[2].split(','); seed = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    for nm in names:
        poses = build(I, nm)
        if not poses: continue
        rigj = I['rig']; import skel_lib; skel_lib.load_rig = lambda _n, I=I: (I['rig'], I['base'])
        label = {'idle': 'idle breathing', 'walk': 'walk', 'attack': 'attack', 'high': 'high attack', 'low': 'low sweep attack', 'jump': 'jump', 'ko': 'collapse', 'hit': 'hit reaction', 'special1': 'pounce bite', 'special2': 'tentacle lash'}.get(nm, nm)
        run_anim(n, nm, poses, label, seed=seed)
