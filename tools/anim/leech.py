"""THE LEECH (also the first-fight Leech): a segmented grub, mouth at the RIGHT (nativeFacing +1), five rigid body segments + ringed mouth, small leg spurs riding with their segment.
Identity: peristalsis. Locomotion is a wave of contraction: the front extends, the middle follows, the rear drags up; segments are never moved at once. Attacks retract (coil) before the lunge, the feeding mouth leads, the body follows in sequence.
Cell is widened to 200 so the lunge never clips (anchor unchanged). python tools/anim/leech.py"""
import math, os, sys, json, shutil
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
from segrig import SegRig
SRC = 'assets/source/leech_idle_approved.png'
if not os.path.exists(SRC): Image.open('assets/sprites/leech/idle.png').convert('RGBA').crop((0, 0, 168, 104)).save(SRC)
BASE = Image.open(SRC).convert('RGBA'); CELLW, CELLH = 200, 104; ANCHOR = (82, 96)
R = SegRig(BASE, [48, 68, 90, 108], margin=10, head_pivot=(106, 62)); N = 5
def ease(t): return t * t * (3 - 2 * t)
def S(*pairs): return [(a, b) for a, b in pairs]
Z = [(0, 0)] * N
def add(*layers):
    return [tuple(sum(l[i][k] for l in layers) for k in (0, 1)) for i in range(N)]
# ---- locomotion: wave from the head (forward) or from the tail (retreat); step 16 px, cycle 8 frames
def g(ph, A):
    ph %= 1.0
    return A * (-0.5 + ph / 0.4 * 1.0) if ph < 0.4 else A * (0.5 - (ph - 0.4) / 0.6)
def walk_pose(f, fwd=True, A=16):
    t = f / 8; out = []
    for i in range(N):
        lag = 0.12 * ((N - 1 - i) if fwd else i); ph = t - lag; dx = g(ph, A); lift = -2 if (ph % 1.0) < 0.4 else 0
        out.append((round(dx if fwd else -dx), lift + (1 if i in (1, 3) and lift == 0 else 0)))
    return out
def walk(f): return walk_pose(f, True), 0
def retreat(f): return walk_pose(f, False, 14), 0
def idle(f):
    p = 2 * math.pi * f / 16; out = []
    for i in range(N): out.append((round(0.8 * math.sin(p - 0.7 * i)), round(1.0 * math.sin(p - 0.8 * i))))
    return out, 0
def crouch(f): d = [3, 6, 7][f]; return [(round(2 * (2 - i) * (f + 1) / 6), d + (0 if i < 4 else -1)) for i in range(N)], 0
def lowblock(f): d = [4, 7, 9, 9][f]; return [(round((2 - i) * 1.5 * (f + 1) / 4), d) for i in range(N)], 0
def block(f): g_ = (f + 1) / 4; return [(round(((2 - i) * 2 - (3 if i == 4 else 0)) * g_), round(3 * g_ + (1 * g_ if i == 4 else 0))) for i in range(N)], -4 * g_
def jump(f):
    P = [([(1, 5)] * 5, 0), ([(2, 3), (3, 2), (4, -1), (5, -3), (7, -7)], 8),
         ([(0, -4), (2, -8), (4, -10), (5, -9), (7, -8)], 10), ([(0, -4), (1, -7), (3, -9), (4, -8), (6, -6)], 6),
         ([(0, -2), (0, -4), (1, -5), (2, -4), (3, -2)], -4), ([(0, 4), (0, 5), (0, 5), (0, 4), (0, 3)], -6)]
    return P[f]
def hit(f):
    P = [[(-1, 0), (-2, 1), (-4, 1), (-7, 0), (-9, -2)], [(0, 1), (-2, 1), (-5, 2), (-8, 1), (-11, -1)], [(0, 0), (-1, 1), (-3, 1), (-5, 0), (-6, -1)], [(0, 0), (0, 0), (-1, 0), (-2, 0), (-3, 0)], [(0, 0)] * 5][f]
    return P, [6, 8, 4, 2, 0][f]
def guardbreak(f):
    P = [[(0, 2), (-2, 2), (-5, 0), (-8, -3), (-10, -6)], [(0, 3), (-3, 2), (-7, -1), (-10, -5), (-12, -9)], [(0, 3), (-3, 2), (-6, -1), (-9, -4), (-10, -7)], [(0, 1), (-1, 1), (-2, 0), (-4, -1), (-5, -2)]][f]
    return P, [10, 15, 12, 6][f]
def ko(f):
    # sudden contraction -> loss of tension: rear collapses first then the head; ends flat with the head slumped; two residual twitches
    P = [[(4, -2), (3, -3), (0, -3), (-3, -3), (-5, -3)],               # f0 contraction toward the middle
         [(5, -3), (4, -4), (1, -4), (-4, -4), (-7, -2)],               # f1 peak contraction
         [(4, 1), (3, 0), (1, -1), (-4, 0), (-8, 2)],                   # f2 tension lost at the tail
         [(3, 3), (2, 4), (0, 4), (-3, 4), (-7, 5)],                    # f3 sagging
         [(2, 5), (1, 6), (0, 6), (-2, 6), (-5, 6)],                    # f4 down
         [(2, 6), (1, 6), (0, 6), (-1, 6), (-3, 6)],                    # f5 spread flat
         [(2, 6), (1, 6), (0, 6), (0, 6), (-2, 6)]]                     # f6 rest
    return P[f], [-6, -10, 0, 8, 14, 18, 18][f]
# ---- attacks (frames map to the existing seq): retract, deeper retract, lunge, contact
def lunge(f, hd, dy=0, roll=0, rear=1.0):
    """f 0..3 = coil, deep coil, launch, contact. hd = head travel at contact. Neighbours follow progressively."""
    K = [[3, 2, 0, -2, -3], [4, 3, 1, -4, -8], None, None][f] if f < 2 else None
    if f < 2:
        c = K; rl = [3, 7][f]; return [(c[i], dy_ * 0) for i, dy_ in enumerate([0] * N)] and ([(c[i], (2 if f else 1) + (-1 if i == 4 else 0)) for i in range(N)]), rl
    s = 0.62 if f == 2 else 1.0
    prof = [0.1, 0.3, 0.5, 0.72, 1.0]
    out = [(round(hd * prof[i] * s * (rear if i < 2 else 1.0)), round(dy * s * (0.3 + 0.7 * i / 4))) for i in range(N)]
    return out, roll * s
def attack(f): return lunge(min(f, 3), 22, -1, 0)
def high(f): return lunge(min(f, 3), 16, -9, 14, 0.8)
def low_(f):
    # 9 frames; seq 0..8: coil down (0-3), snap low bite (4-6, active), recover (7-8)
    if f <= 3: return lunge(min(f, 1), 0, 0, 0)[0] if False else ([(c, 1 + 2 * (f >= 2)) for c in [[3, 2, 0, -2, -3], [4, 3, 1, -3, -6], [5, 4, 2, -2, -7], [5, 4, 1, -3, -9]][f]], [3, 6, 9, 11][f])
    h = {4: 1.0, 5: 1.0, 6: 0.9, 7: 0.5, 8: 0.2}[f]; prof = [0.1, 0.3, 0.5, 0.72, 1.0]
    return [(round(20 * prof[i] * h), round(5 * h * (0.3 + 0.7 * i / 4))) for i in range(N)], 12 * h * -0.8
def special1(f):
    # PARASITIC LUNGE: the whole body gathers (rear pulls in, head rears back), then drives forward as a wave and the head overextends
    seqf = f
    if f == 0: return [(6, 1), (4, 1), (1, 0), (-4, -1), (-10, -3)], 6
    if f == 1: return [(8, 3), (6, 3), (2, 2), (-5, 0), (-13, -4)], 12
    if f == 2: return [(4, 1), (6, 1), (8, 0), (10, -1), (14, -3)], 4
    if f in (3, 4, 5): return [(2, 0), (8, 0), (16, -1), (23, -2), (31, -4)], -3
    if f == 6: return [(2, 0), (6, 0), (11, 0), (15, -1), (19, -2)], -1
    return Z, 0
def victory(f):
    p = 2 * math.pi * f / 16; return [(round(0.8 * math.sin(p - 0.7 * i)), round(-1.5 * (i / 4) + 1.2 * math.sin(p - 0.8 * i))) for i in range(N)], -6 - 3 * math.sin(p)
ANIMS = {'idle': (16, idle), 'walk': (8, walk), 'retreat': (8, retreat), 'crouch': (3, crouch), 'jump': (6, jump), 'attack': (7, attack), 'high': (7, high), 'low': (9, low_), 'special1': (7, special1),
         'block': (4, block), 'lowblock': (4, lowblock), 'hit': (5, hit), 'guardbreak': (4, guardbreak), 'ko': (9, lambda f: ko(min(f, 6))), 'victory': (16, victory)}
def clean(im):
    px = im.load(); o = im.copy(); po = o.load(); W, H = im.size
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if px[x, y][3] and not any(px[x + i, y + j][3] for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j): po[x, y] = (0, 0, 0, 0)
    return o
def export():
    meta = {'cell': [CELLW, CELLH], 'anchor': list(ANCHOR), 'anims': {}}
    for name, (n, fn) in ANIMS.items():
        sheet = Image.new('RGBA', (CELLW * n, CELLH), (0, 0, 0, 0)); jl = []
        for f in range(n):
            seg, roll = fn(f); fr = clean(R.render(seg, roll, (CELLW, CELLH))); sheet.paste(fr, (f * CELLW, 0)); jl.append({k: [[round(x, 1), round(y, 1)] for x, y in v] for k, v in R.joints(seg).items()})
        keep = f'assets/source/leech_{name}_painted.png'; cur = f'assets/sprites/leech/{name}.png'
        if not os.path.exists(keep) and os.path.exists(cur): shutil.copy(cur, keep)
        sheet.save(cur); meta['anims'][name] = {'frames': n, 'joints': jl}
    json.dump(meta, open('assets/source/leech_rig_meta.json', 'w')); print('leech animations written:', ', '.join(ANIMS))
if __name__ == '__main__': export()
