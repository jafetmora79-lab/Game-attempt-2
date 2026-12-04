"""Builds every Butcher animation strip from the articulated rig (tools/butcher_rig.py). 0 PixelLab credits.
Poses are authored per frame with deliberate timing (slow anticipation, fast execution, brief impact, controlled recovery); locomotion uses IK so feet stay planted.
NOFX=1 python -m tools.build_butcher  -> review build without smears/dust, written to assets/source/butcher/nofx/ (the game strips are untouched)."""
import math, json, os, sys
from PIL import Image
import tools.butcher_rig as R
S = math.sin; C = math.cos; PI = math.pi
def ph(i, n): return 2 * PI * i / n
def ease(t): return t * t * (3 - 2 * t)
def mix(a, b, t):
    """interpolate two poses (numbers inside tuples), missing parts count as rest"""
    out = {}
    for k in set(a) | set(b):
        va, vb = a.get(k), b.get(k)
        if isinstance(va or vb, dict):
            ks = set(va or {}) | set(vb or {}); out[k] = {s: tuple(x + (y - x) * t for x, y in zip(((va or {}).get(s) or (vb[s]))[:2] + (1,), ((vb or {}).get(s) or (va[s]))[:2] + (1,))) for s in ks}
            for s in ks:
                src = (va or {}).get(s) or vb[s]; out[k][s] = out[k][s][:2] + (src[2] if len(src) > 2 else 1,)
        elif isinstance(va or vb, tuple):
            n = max(len(va or ()), len(vb or ())); A = tuple(va or ()) + (0,) * (n - len(va or ())); B = tuple(vb or ()) + (0,) * (n - len(vb or ()))
            out[k] = tuple(x + (y - x) * t for x, y in zip(A, B))
        else: out[k] = vb if t >= 0.5 else va
    return out
def P(body=(0, 0, 0), ik=None, **k):
    d = {'body': tuple(body) + (0,) * (3 - len(body)), 'ik': ik if ik is not None else {'L': (0, 0, 1), 'R': (0, 0, 1)}}; d.update(k); return d
FEET = lambda l=(0, 0), r=(0, 0): {'L': (l[0], l[1], 1), 'R': (r[0], r[1], 1)}
ANIMS = {}
# ---- idle (8, loop): breathing, the shoulders, the cleavers and the jaw move independently; feet stay planted
def idle(i):
    t = ph(i, 8); dy = 4 + 1.4 * S(t)
    return P((0, dy, 0.6 * S(t + 0.6)), armR_u=(1.5 * S(t + 1.0) - 1, 0, 0), armR_c=(2.5 * S(t - 0.4), 0, 0), armL_u=(1.5 * S(t + 2.4), 0, 0), armL_c=(-2.5 * S(t + 1.5), 0, 0),
             head=(1.2 * S(t - 0.9), 0, 0), jaw=(max(0, S(t - 1.2)) * 7, 0, 0))
ANIMS['idle'] = [idle(i) for i in range(8)]
# ---- walk (8, loop): alternating legs; the planted foot travels back exactly as far as the engine moves the body; weight dips onto the stepping leg
def walk(i):
    t = ph(i, 8); ST = 11
    def foot(phase):
        f = (i / 8 + phase) % 1.0
        if f < 0.5: return (ST - 2 * ST * f / 0.5, 0)
        u = (f - 0.5) / 0.5; return (-ST + 2 * ST * ease(u), -9 * S(PI * u))
    r, l = foot(0.0), foot(0.5)
    return P((0.0, 7 + 1.5 * abs(S(t)), 1.2 * S(t)), ik=FEET(l, r), armR_u=(7 * S(t + PI) - 2, 0, 0), armR_c=(5 * S(t + PI - 0.7), 0, 0), armL_u=(7 * S(t) + 2, 0, 0), armL_c=(-5 * S(t - 0.7), 0, 0),
             head=(2 * S(2 * t - 0.8), 0, 0), jaw=(max(0, S(2 * t - 1)) * 3, 0, 0))
ANIMS['walk'] = [walk(i) for i in range(8)]
# ---- crouch (4): the legs fold under the torso (IK, feet planted and splayed), the chest drops, volume is kept
ANIMS['crouch'] = [P((1, d, tl), ik=FEET((-a, 0), (a + 1, 0)), armR_u=(-3, 0, 0), armL_u=(2, 0, 0), head=(2, 0, 0)) for d, a, tl in ((8, 2, 1), (11, 4, 2), (14, 6, 3), (15, 7, 3))]
# ---- jump (6): load, drive, tuck, reach, impact, settle (the engine supplies the arc)
ANIMS['jump'] = [P((0, 12), ik=FEET((-4, 0), (6, 0)), armR_u=(-4, 0, 0), armL_u=(4, 0, 0)),
                 P((0, 1), ik=FEET((-2, -3), (3, -3)), armR_u=(-22, 0, 0), armL_u=(14, 0, 0), armR_c=(-8, 0, 0), head=(-3, 0, 0)),
                 P((0, -3, -2), ik=FEET((-1, -14), (7, -13)), armR_u=(-32, 0, 0), armL_u=(22, 0, 0), armR_c=(-14, 0, 0), armL_c=(8, 0, 0), head=(-4, 0, 0), jaw=(8, 0, 0)),
                 P((0, -1, -1), ik=FEET((-3, -9), (6, -8)), armR_u=(-18, 0, 0), armL_u=(12, 0, 0), head=(-1, 0, 0)),
                 P((0, 12), ik=FEET((-4, 0), (6, 0)), armR_u=(-6, 0, 0), armL_u=(4, 0, 0), head=(2, 0, 0)),
                 P((0, 7), ik=FEET((-2, 0), (3, 0)), armR_u=(-2, 0, 0))]
# ---- regular attack (6): the front cleaver is pulled back by the shoulder, then whips through level; follow-through and a slow recovery
ANIMS['attack'] = [P((-1, 5, -0.5), ik=FEET((-3, 0), (3, 0)), armR_u=(-6, 0, 0), armR_c=(-4, 0, 0)),
                   P((-5, 6, -3), ik=FEET((-6, 0), (0, 0)), armR_u=(-54, -6, 0), armR_c=(-70, 0, 0), armL_u=(4, 0, 0), head=(-4, 0, 0), jaw=(5, 0, 0), front=['armR_u', 'armR_c']),
                   P((3, 5, 2), ik=FEET((-5, 0), (8, 0)), armR_u=(-32, 2, 0), armR_c=(-30, 0, 0), armL_u=(-3, 0, 0), head=(3, 0, 0), jaw=(9, 0, 0), smear=('armR', [-58, -46])),
                   P((8, 5, 4), ik=FEET((-4, 0), (13, -1)), armR_u=(-22, 8, 1), armR_c=(-4, 0, 0), armL_u=(-5, 0, 0), head=(4, 1, 0), jaw=(10, 0, 0)),
                   P((5, 5, 2), ik=FEET((-3, 0), (10, 0)), armR_u=(-8, 6, 0), armR_c=(8, 0, 0), head=(2, 0, 0), jaw=(4, 0, 0)),
                   P((1, 5, 0.5), ik=FEET((-2, 0), (4, 0)), armR_u=(-6, 0, 0))]
# ---- overhead (8): crouch, hoist the cleaver straight up on a hinged shoulder + elbow, hold (tremble), crash down, stay planted in the ground, heave it back up
ANIMS['high'] = [P((1, 8, 1), ik=FEET((-5, 0), (5, 0)), armR_u=(-6, 0, 0), armL_u=(2, 0, 0), head=(2, 0, 0)),
                 P((-2, 5, -2), ik=FEET((-5, 0), (3, 0)), armR_u=(-62, -2, 0), armR_c=(-30, 0, 0), armL_u=(4, 0, 0), head=(-3, 0, 0), jaw=(5, 0, 0), front=['armR_u', 'armR_c']),
                 P((-5, 1, -6), ik=FEET((-6, 0), (2, 0)), armR_u=(-94, -3, -5), armR_c=(-52, 0, 0), armL_u=(10, 0, 0), armL_c=(6, 0, 0), head=(-6, 0, 0), jaw=(9, 0, 0), front=['armR_u', 'armR_c']),
                 P((-5, 0, -7), ik=FEET((-6, 0), (2, 0)), armR_u=(-97, -4, -6), armR_c=(-54, 0, 0), armL_u=(11, 0, 0), armL_c=(7, 0, 0), head=(-6, 0, 0), jaw=(10, 0, 0), front=['armR_u', 'armR_c']),
                 P((5, 6, 6), ik=FEET((-6, 0), (7, 0)), armR_u=(-44, 4, 2), armR_c=(-28, 0, 0), armL_u=(-4, 0, 0), head=(3, 0, 0), jaw=(8, 0, 0), smear=('armR', [-92, -68, -52])),
                 P((9, 11, 9), ik=FEET((-7, 0), (10, 0)), armR_u=(14, 8, 2), armR_c=(0, 0, 0), armL_u=(-8, 0, 0), head=(5, 1, 2), jaw=(8, 0, 0), dust=[(112, 0, 4)]),
                 P((8, 11, 8), ik=FEET((-7, 0), (9, 0)), armR_u=(12, 8, 2), armR_c=(2, 0, 0), armL_u=(-7, 0, 0), head=(4, 1, 2), jaw=(5, 0, 0), dust=[(110, 0, 6), (124, 0, 3)]),
                 P((3, 6, 2), ik=FEET((-3, 0), (4, 0)), armR_u=(-8, 2, 0), armR_c=(-8, 0, 0))]
# ---- low sweep (8): sink, wind the cleaver back along the floor, sweep it forward close to the ground, drag, rise
ANIMS['low'] = [P((0, 8, 1), ik=FEET((-4, 0), (4, 0)), armR_u=(0, 0, 0)),
                P((-2, 14, -1), ik=FEET((-7, 0), (6, 0)), armR_u=(20, -4, 0), armR_c=(6, 0, 0), armL_u=(-2, 0, 0), head=(-2, 0, 0)),
                P((-4, 17, -2), ik=FEET((-9, 0), (7, 0)), armR_u=(30, -8, 0), armR_c=(14, 0, 0), armL_u=(-4, 0, 0), head=(-3, 0, 0), jaw=(6, 0, 0)),
                P((4, 17, 3), ik=FEET((-9, 0), (10, 0)), armR_u=(-6, 6, 0), armR_c=(-10, 0, 0), armL_u=(-4, 0, 0), head=(2, 0, 0), jaw=(8, 0, 0), smear=('armR', [22, 8])),
                P((8, 17, 5), ik=FEET((-9, 0), (15, 0)), armR_u=(-20, 12, 0), armR_c=(-14, 0, 0), armL_u=(-6, 0, 0), head=(4, 1, 1), jaw=(9, 0, 0), dust=[(122, 0, 5)]),
                P((6, 15, 3), ik=FEET((-8, 0), (13, 0)), armR_u=(-14, 10, 0), armR_c=(-8, 0, 0), head=(3, 1, 1), jaw=(4, 0, 0)),
                P((3, 10, 1), ik=FEET((-5, 0), (8, 0)), armR_u=(-6, 4, 0), head=(1, 0, 0)),
                P((1, 6, 0), ik=FEET((-3, 0), (4, 0)), armR_u=(-3, 0, 0))]
# ---- crushing charge (8): rear back and rattle the cleavers, then drive forward in two long strides (the engine moves the body), head low, slide out
ANIMS['special1'] = [P((0, 8, 0), ik=FEET((-4, 0), (4, 0)), armR_u=(-6, 0, 0), armL_u=(0, 0, 0)),
                     P((-4, 13, -3), ik=FEET((-8, 0), (3, 0)), armR_u=(-24, 0, 0), armR_c=(-20, 0, 0), armL_u=(10, 0, 0), armL_c=(8, 0, 0), head=(-4, 0, 0), jaw=(6, 0, 0)),
                     P((-5, 15, -4), ik=FEET((-10, 0), (2, 0)), armR_u=(-30, -1, 0), armR_c=(-24, 0, 0), armL_u=(13, 0, 0), armL_c=(10, 0, 0), head=(-5, 0, 0), jaw=(8, 0, 0)),
                     P((-4, 15, -3), ik=FEET((-10, 0), (2, 0)), armR_u=(-32, 0, 0), armR_c=(-26, 0, 0), armL_u=(14, 0, 0), armL_c=(11, 0, 0), head=(-4, 0, 0), jaw=(10, 0, 0)),
                     P((10, 12, 9), ik=FEET((-14, -10), (14, -2)), armR_u=(-30, 6, 0), armR_c=(-16, 0, 0), armL_u=(-6, 0, 0), head=(6, 3, 0), jaw=(9, 0, 0), dust=[(-40, 0, 5)]),
                     P((14, 12, 11), ik=FEET((12, -3), (-10, -11)), armR_u=(-34, 8, 0), armR_c=(-18, 0, 0), armL_u=(-8, 0, 0), head=(7, 3, 0), jaw=(10, 0, 0), dust=[(-48, 0, 7), (-26, 0, 4)]),
                     P((8, 10, 6), ik=FEET((4, 0), (8, 0)), armR_u=(-18, 4, 0), armL_u=(-4, 0, 0), head=(3, 1, 0), jaw=(5, 0, 0), dust=[(-52, 0, 4)]),
                     P((2, 6, 1), ik=FEET((-1, 0), (3, 0)), armR_u=(-6, 0, 0))]
# ---- block (4): both cleavers swing up and in front of the face and chest, head tucked behind them, weight sunk and braced
ANIMS['block'] = [P((-2, 6, -2), ik=FEET((-5, 0), (4, 0)), armR_u=(-30, 0, 0), armR_c=(-30, 0, 0), armL_u=(-20, 0, 0), head=(-2, 0, 0)),
                  P((-3, 8, -4), ik=FEET((-6, 0), (4, 0)), armR_u=(-56, 0, 0), armR_c=(-52, 0, 0), armL_u=(-46, 0, 0), armL_c=(-30, 0, 0), head=(-4, 0, 0), front=['armL_u', 'armL_c']),
                  P((-3, 9, -4), ik=FEET((-6, 0), (4, 0)), armR_u=(-62, 0, 0), armR_c=(-58, 0, 0), armL_u=(-54, 0, 0), armL_c=(-36, 0, 0), head=(-5, 0, 0), front=['armL_u', 'armL_c']),
                  P((-3, 8, -4), ik=FEET((-6, 0), (4, 0)), armR_u=(-58, 0, 0), armR_c=(-54, 0, 0), armL_u=(-50, 0, 0), armL_c=(-32, 0, 0), head=(-4, 0, 0), front=['armL_u', 'armL_c'])]
ANIMS['lowblock'] = [P((-2, 12, -2), ik=FEET((-8, 0), (7, 0)), armR_u=(-14, 0, 0), armR_c=(-10, 0, 0), armL_u=(-10, 0, 0)),
                     P((-3, 15, -4), ik=FEET((-9, 0), (8, 0)), armR_u=(-30, 0, 0), armR_c=(-26, 0, 0), armL_u=(-30, 0, 0), armL_c=(-16, 0, 0), head=(-3, 0, 0)),
                     P((-3, 16, -5), ik=FEET((-9, 0), (8, 0)), armR_u=(-36, 0, 0), armR_c=(-30, 0, 0), armL_u=(-36, 0, 0), armL_c=(-20, 0, 0), head=(-4, 0, 0)),
                     P((-3, 15, -4), ik=FEET((-9, 0), (8, 0)), armR_u=(-32, 0, 0), armR_c=(-28, 0, 0), armL_u=(-32, 0, 0), armL_c=(-18, 0, 0), head=(-3, 0, 0))]
# ---- hit (4): a short, localized recoil: the head and shoulders snap back, the near leg takes the shove, then settle
ANIMS['hit'] = [P((-8, 5, -7), ik=FEET((-7, 0), (-1, 0)), head=(-18, -1, 0), jaw=(12, 0, 0), armR_u=(14, 0, 0), armR_c=(16, 0, 0), armL_u=(10, 0, 0), armL_c=(8, 0, 0)),
                P((-10, 8, -9), ik=FEET((-8, 0), (-2, 0)), head=(-22, -2, 1), jaw=(14, 0, 0), armR_u=(-22, 0, 0), armR_c=(18, 0, 0), armL_u=(14, 0, 0), armL_c=(10, 0, 0)),
                P((-5, 6, -4), ik=FEET((-5, 0), (1, 0)), head=(-10, -1, 0), jaw=(6, 0, 0), armR_u=(-8, 0, 0), armR_c=(8, 0, 0), armL_u=(6, 0, 0)),
                P((-1, 5, -1), ik=FEET((-3, 0), (3, 0)), head=(-3, 0, 0), armR_u=(0, 0, 0))]
ANIMS['guardbreak'] = [P((-4, 6, -4), ik=FEET((-5, 0), (2, 0)), head=(-8, 0, 0), armR_u=(-40, 0, 0), armR_c=(-30, 0, 0), armL_u=(-28, 0, 0)),
                       P((-9, 9, -8), ik=FEET((-9, 0), (-2, 0)), head=(-16, -2, 2), jaw=(12, 0, 0), armR_u=(14, 0, 0), armR_c=(20, 0, 0), armL_u=(18, 0, 0)),
                       P((-10, 10, -9), ik=FEET((-10, 0), (-3, 0)), head=(-18, -2, 2), jaw=(13, 0, 0), armR_u=(16, 0, 0), armR_c=(22, 0, 0), armL_u=(20, 0, 0)),
                       P((-4, 7, -4), ik=FEET((-6, 0), (1, 0)), head=(-7, -1, 1), armR_u=(5, 0, 0))]
# ---- knockout (8): the near leg buckles first, the torso sinks and pitches forward, cleavers drop to the floor, head hangs, the other leg gives way; ends resting
def ko(i):
    e = ease(min(1.0, i / 6.5)); f = ease(min(1.0, max(0.0, (i - 1) / 5.5)))
    return P((-3 * e, 5 + 14 * e, 10 * e), ik=FEET((-10 * f, 0), (14 * e, 0)), armR_u=(10 * e, 0, 0), armR_c=(16 * f, 0, 0), armL_u=(14 * e, 0, 0), armL_c=(8 * f, 0, 0), head=(10 * e, 1, 2 * e), jaw=(14 * f, 0, 0))
ANIMS['ko'] = [ko(i) for i in range(8)]
# ---- victory (8, loop): chest up, cleavers rise alternately, jaw snaps
def vic(i):
    t = ph(i, 8); return P((0, 3 - 1.5 * C(t), -2 + S(t)), armR_u=(-46 - 22 * S(t), 0, 0), armR_c=(-22 - 10 * S(t - 0.6), 0, 0), armL_u=(18 + 14 * S(t + PI), 0, 0), armL_c=(6 * S(t), 0, 0),
                           head=(-5 * S(t) - 3, 0, 0), jaw=(max(0, S(t - 0.5)) * 12, 0, 0))
ANIMS['victory'] = [vic(i) for i in range(8)]
def grade(img):
    """Colour grade so the Butcher sits in the arena: his approved art is about twice as bright (mean value .54, highlights .97) and more orange than the Stage sprites (.25-.28) and the pit (.19).
    Value curve v' = .10 + .66 v^1.3 (highlights .73, mid .39), saturation x .84, hue nudged 5 degrees toward crimson. Geometry is untouched. Applied to every strip and the base image."""
    import numpy as np
    a = np.array(img.convert('RGBA')).astype(float) / 255.0; rgb = a[..., :3]; mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    h = np.zeros_like(mx); m = d > 1e-6; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(m & (mx == r), ((g - b) / np.where(m, d, 1)) % 6, h); h = np.where(m & (mx == g), (b - r) / np.where(m, d, 1) + 2, h); h = np.where(m & (mx == b), (r - g) / np.where(m, d, 1) + 4, h)
    h = (h * 60 - 5 * (mx > 0.15)) % 360; sat = np.where(mx > 0, d / np.where(mx > 0, mx, 1), 0) * 0.84; v = 0.10 + 0.66 * mx ** 1.3
    c = v * sat; hp = h / 60; x = c * (1 - np.abs(hp % 2 - 1)); z = np.zeros_like(c); i = np.floor(hp).astype(int) % 6
    R_ = np.choose(i, [c, x, z, z, x, c]); G_ = np.choose(i, [x, c, c, x, z, z]); B_ = np.choose(i, [z, z, x, c, c, x]); mm = v - c
    out = np.stack([R_ + mm, G_ + mm, B_ + mm, a[..., 3]], -1); out = np.where(a[..., 3:4] > 0, out, 0)
    from PIL import Image as _I
    from tools.outline import outline
    return outline(_I.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype('uint8'), 'RGBA'))

def build(out='assets/sprites/butcher'):
    frames = {k: [R.render(p) for p in v] for k, v in ANIMS.items()}
    x0 = y0 = 10 ** 9; x1 = y1 = -1
    for fs in frames.values():
        for f in fs:
            bb = f.getchannel('A').getbbox()
            if bb: x0, y0, x1, y1 = min(x0, bb[0]), min(y0, bb[1]), max(x1, bb[2]), max(y1, bb[3])
    pad = 4; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
    if R.NOFX: x0, y0, x1, y1 = json.load(open('assets/source/butcher/crop.json'))     # same crop as the game strips so the review page can swap them
    else: json.dump([x0, y0, x1, y1], open('assets/source/butcher/crop.json', 'w'))
    cw, ch = x1 - x0, y1 - y0
    os.makedirs(out, exist_ok=True); info = {'cell': [cw, ch], 'anchor': [R.AX - x0, R.AY - y0], 'frames': {}}; over = []
    for k, fs in frames.items():
        sheet = Image.new('RGBA', (cw * len(fs), ch), (0, 0, 0, 0))
        for i, f in enumerate(fs):
            sheet.paste(f.crop((x0, y0, x1, y1)), (i * cw, 0)); bb = f.getchannel('A').getbbox()
            if bb and bb[3] > R.AY + 10: over.append((k, i, bb[3] - R.AY))
        grade(sheet).save(f'{out}/{k}.png'); info['frames'][k] = len(fs)
    grade(R.render({'body': (0, 0)}).crop((x0, y0, x1, y1))).save(f'{out}/base.png')
    json.dump(info, open(f'{out}/cell.json', 'w')); print(json.dumps(info)); print('frames dipping >10px below the feet anchor:', over)
    return info, frames
if __name__ == '__main__': build('assets/sprites/butcher/nofx' if R.NOFX else 'assets/sprites/butcher')
