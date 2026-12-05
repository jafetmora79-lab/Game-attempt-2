"""SISTER VESPER frame sheets (0 PixelLab credits). Every frame re-assembles the approved sprite (assets/source/vesper/vesper_native_right.png, 158x121, facing right) from whole-pixel layers:
wing, two tendril curls, head, two scythe arms, two legs, body. No rotation, no stretching, no bone rig: a part is only ever moved by whole pixels, and the wing 'poses' are
deliberate placements of the same wing (raised, spread, lowered, tucked behind the body).  Output assets/sprites/vesper/<anim>.png (190x146 cells, feet anchor (84,133)).
python tools/vesper/build_frames.py"""
import os, math, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = ROOT + '/assets/sprites/vesper'; os.makedirs(OUT, exist_ok=True)
SP = np.asarray(Image.open(ROOT + '/assets/source/vesper/vesper_native_right.png').convert('RGBA')).copy(); H, W = SP.shape[:2]; CW, CH, OX, OY = 190, 146, 12, 12
yy, xx = np.mgrid[0:H, 0:W]; alpha = SP[:, :, 3] > 0
def rect(x0, x1, y0, y1): return (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
M = {}; taken = np.zeros_like(alpha)
def part(name, mask): global taken; M[name] = mask & alpha & ~taken; taken = taken | M[name]
part('T1', rect(0, 17, 2, 27)); part('T3', rect(76, 98, 14, 32)); part('T2', rect(29, 50, 56, 68))
part('head', rect(104, 158, 28, 66) | rect(118, 140, 66, 75))
part('armF', rect(134, 158, 66, 121)); part('armB', rect(106, 134, 67, 121))
part('legA', rect(26, 76, 100, 121)); part('legB', rect(76, 120, 98, 121)); part('wing', rect(0, 50, 0, 66) | rect(50, 80, 0, 27))
part('base', np.ones_like(alpha))
fl = alpha & (SP[:, :, 0].astype(int) - SP[:, :, 1].astype(int) > 45) & (SP[:, :, 0] < 200); lum = SP[:, :, :3].sum(2); SHADOW = np.median(SP[fl & (lum <= np.percentile(lum[fl], 30))][:, :3], axis=0)   # the sprite's own deep-flesh shadow tone
L = {k: np.where(m[:, :, None], SP, 0).astype(np.uint8) for k, m in M.items()}
def backfill(part, depth, shade):
    """REPAINT BEHIND A MOVING PART: part pixels within `depth` px of the body are copied into the body layer from the nearest body pixel (a little darker), so a moved part leaves solid flesh, not a hole."""
    b = M['base']; base_mask = b; dist = ndi.distance_transform_edt(~b); fill = part & (dist <= depth) & ~b
    flesh = base_mask & (SP[:, :, 0].astype(int) - SP[:, :, 1].astype(int) > 45) & (SP[:, :, 0] < 200)      # red flesh only: bone and glow never smear into a joint
    fd, fi = ndi.distance_transform_edt(~flesh, return_indices=True); fill = fill & (fd <= depth + 8)
    ys, xs = np.where(fill); col = SP[fi[0][ys, xs], fi[1][ys, xs], :3].astype(float) * shade; col = np.where(((xs + ys) % 2 == 0)[:, None], col, col * 0.9)
    L['base'][ys, xs, :3] = np.clip(col, 0, 255).astype(np.uint8); L['base'][ys, xs, 3] = 255
def inpaint(cv, bx, by, K=8, shade=0.8):
    """REPAINT THE VACATED SPOTS: a pixel inside the resting silhouette that this frame left empty, with drawn body on opposite sides of it (left+right or above+below), is flesh, not air: fill it from the nearest flesh pixel (a little darker)."""
    occ = cv[:, :, 3] > 0; rest = np.zeros_like(occ); ys, xs = np.where(alpha); ty, tx = ys + OY + by, xs + OX + bx; ok = (ty >= 0) & (ty < CH) & (tx >= 0) & (tx < CW); rest[ty[ok], tx[ok]] = True
    rest = ndi.binary_closing(rest, np.ones((3, 3)), iterations=2)
    flesh = occ & (cv[:, :, 0].astype(int) - cv[:, :, 1].astype(int) > 45) & (cv[:, :, 0] < 200)
    if not flesh.any(): return
    for _ in range(3):
        def side(dy, dx):
            h = np.zeros_like(occ)
            for k in range(1, K + 1):
                sh = np.roll(np.roll(occ, k * dy, 0), k * dx, 1)
                if dy > 0: sh[:k * dy] = False
                if dy < 0: sh[k * dy:] = False
                if dx > 0: sh[:, :k * dx] = False
                if dx < 0: sh[:, k * dx:] = False
                h |= sh
            return h
        L_, R_, U_, D_ = side(0, 1), side(0, -1), side(1, 0), side(-1, 0); hole = rest & ~occ & ((L_ & R_) | (U_ & D_) | (L_.astype(int) + R_ + U_ + D_ >= 3))
        if not hole.any(): break
        fd, fi = ndi.distance_transform_edt(~flesh, return_indices=True); hole &= fd <= K + 2
        ys, xs = np.where(hole); col = cv[fi[0][ys, xs], fi[1][ys, xs], :3].astype(float) * shade
        cv[ys, xs, :3] = np.clip(col, 0, 255).astype(np.uint8); cv[ys, xs, 3] = 255; occ = cv[:, :, 3] > 0
def paste(cv, lay, dx, dy):
    ys, xs = np.where(lay[:, :, 3] > 0)
    if not len(ys): return
    ty, tx = ys + OY + dy, xs + OX + dx; ok = (ty >= 0) & (ty < CH) & (tx >= 0) & (tx < CW); cv[ty[ok], tx[ok]] = lay[ys[ok], xs[ok]]
def stretch_gap(cv, src_lay, x_edge, y0, y1, bx, by, n, side):
    """fill the seam a moved part leaves (a shoulder / neck): repeat the part's own edge column (side=+1: columns right of x_edge) over n pixels"""
    for k in range(1, n + 1):
        for y in range(y0, y1):
            c = SP[y, x_edge]
            if c[3]:
                ty, tx = y + OY + by, x_edge + OX + bx + side * (k - 1) * 0 + (k if side > 0 else -k)
                if 0 <= ty < CH and 0 <= tx < CW and cv[ty, tx, 3] == 0: cv[ty, tx] = c
WING = {'spread': (0, 0), 'up': (-1, -6), 'high': (-2, -9), 'down': (1, 5), 'half': (12, 7), 'folded': (26, 14), 'low': (4, 8)}
def frame(p):
    """p: gx,gy whole offset | bx,by body | wing pose name or (dx,dy) | hx,hy head | aF,aB (dx,dy) front / back scythe arm | lA,lB (dx,dy) legs | t1,t2,t3 tendril (dx,dy)"""
    p = dict(p); bx0 = p.get('bx', 0)
    for k in ('aF', 'aB'):
        if k in p: p[k] = (min(p[k][0], bx0 + 8), p[k][1])
    p['hx'] = min(p.get('hx', 0), 5)
    cv = np.zeros((CH, CW, 4), np.uint8); gx, gy = p.get('gx', 0), p.get('gy', 0); bx, by = p.get('bx', 0) + gx, p.get('by', 0) + gy; g = lambda k: (p.get(k, (0, 0))[0] + gx, p.get(k, (0, 0))[1] + gy)
    w = p.get('wing', 'spread'); wx, wy = WING[w] if isinstance(w, str) else w; wx += bx; wy += by
    paste(cv, L['wing'], wx, wy); paste(cv, L['T1'], g('t1')[0] + (wx - bx) // 2 + bx - gx, g('t1')[1] + (wy - by) // 2 + by - gy); paste(cv, L['T3'], *g('t3'))
    paste(cv, L['base'], bx, by); paste(cv, L['T2'], g('t2')[0], g('t2')[1] + by - gy)
    paste(cv, L['legA'], *g('lA')); paste(cv, L['legB'], *g('lB'))
    hx, hy = p.get('hx', 0) + bx, p.get('hy', 0) + by
    paste(cv, L['armB'], *g('aB')); paste(cv, L['armF'], *g('aF')); paste(cv, L['head'], hx, hy)
    inpaint(cv, bx, by)
    return cv
def gait(f, n, sign=1, amp=10, lift=4):
    out = {}
    for k, ph in zip(('lA', 'lB'), (0, 0.5)):
        q = ((f + 0.5) / n + ph) % 1.0
        if q < 0.5: dx, dy = amp - 2 * amp * (q / 0.5), 0
        else: t = (q - 0.5) / 0.5; dx, dy = -amp + 2 * amp * t, -lift * math.sin(math.pi * t)
        out[k] = (int(round(dx * sign)), int(round(dy)))
    return out
A = {}; N = lambda *a, **k: dict(*a, **k)
sw = [0, 1, 1, 0, -1, -1, 0, 0]
A['idle'] = [N(by=[0, 0, -1, -1, -1, 0, 0, 0][i], wing=(0, [0, -1, -1, 0, 1, 1, 0, 0][i]), aF=(0, [0, 0, -1, -1, -1, 0, 0, 0][i]), aB=(0, [0, -1, -1, -1, 0, 0, 0, 0][i]), t1=(sw[i], 0), t2=(-sw[i], 0), t3=(sw[(i + 3) % 8], 0), hy=[0, 0, 0, -1, -1, 0, 0, 0][i]) for i in range(8)]
A['walk'] = [N(by=[0, -1, 0, -1, 0, -1, 0, -1][i], wing='half', aF=(0, -2), aB=(0, -2), hx=[0, 1, 0, 0, 0, 1, 0, 0][i], t1=(sw[i], 0), **gait(i, 8, 1, 10, 4)) for i in range(8)]
A['retreat'] = [N(bx=-1, by=[1, 0, 1, 0, 1, 0, 1, 0][i], wing='half', hx=-2, hy=1, aF=(-2, -3), aB=(-2, -3), t1=(sw[i], 0), **gait(i, 8, -1, 9, 3)) for i in range(8)]
# BLADE SLASH: blade pulls back, body prepares, sweeps forward, CONTACT on frame 3, follow-through, recovery
A['attack'] = [N(by=0, wing='half', aF=(0, -3)), N(bx=-3, by=1, wing='up', aF=(-12, -8), hx=-2, lA=(-1, 0), lB=(-1, 0)), N(bx=0, by=1, wing='up', aF=(6, -2), hx=2),
               N(bx=4, wing='spread', aF=(20, 6), hx=5, lA=(3, 0), lB=(3, 0)), N(bx=5, wing='spread', aF=(24, 12), hx=6, lA=(4, 0), lB=(4, 0)), N(bx=3, wing='half', aF=(14, 8), hx=3, lA=(2, 0), lB=(2, 0)), N(bx=1, wing='half', aF=(4, 2), hx=1)]
# DOUBLE SLASH: front blade (frames 0-4, contact 3), a visible reset (4-6), back blade (contact 7), recovery
A['high'] = [N(by=0, wing='half', aF=(0, -3)), N(bx=-3, by=1, wing='up', aF=(-12, -8), hx=-2), N(bx=1, by=1, wing='up', aF=(6, -2), hx=2), N(bx=4, wing='spread', aF=(20, 6), hx=5, lA=(3, 0), lB=(3, 0)),
             N(bx=5, wing='spread', aF=(22, 12), hx=5, lA=(3, 0), lB=(3, 0)), N(bx=1, by=1, wing='up', aF=(6, 0), aB=(-10, -8), hx=-1), N(bx=-2, by=1, wing='high', aF=(2, -2), aB=(-14, -12), hx=-3, lA=(-1, 0), lB=(-1, 0)),
             N(bx=6, wing='spread', aB=(20, 6), aF=(4, 0), hx=6, lA=(4, 0), lB=(4, 0)), N(bx=4, wing='half', aB=(14, 10), hx=4, lA=(3, 0), lB=(3, 0)), N(bx=1, wing='half', aB=(4, 2), hx=1)]
# DIVING STRIKE: crouch, take off (wings up, legs push), climb, hover with blades raised (the tell), commit to the dive, IMPACT, landing recovery (legs absorb, wings partly folded), rise
A['special1'] = [N(by=6, wing='up', lA=(-2, 0), lB=(2, 0), aF=(-2, 3), aB=(-2, 3), hy=2), N(by=-1, wing='high', lA=(-2, -2), lB=(2, -2), aF=(0, -3), aB=(0, -3)), N(by=-2, wing='spread', lA=(-3, -5), lB=(3, -5), aF=(0, -4), aB=(0, -4)),
                 N(by=-1, wing='down', lA=(-4, -6), lB=(4, -6), aF=(-2, -8), aB=(-2, -8), hy=-1), N(bx=-2, wing='high', lA=(-5, -7), lB=(5, -7), aF=(-8, -14), aB=(-6, -14), hx=-2, hy=-2),
                 N(bx=5, by=2, wing='folded', lA=(-3, -2), lB=(3, -2), aF=(18, 10), aB=(14, 8), hx=6, hy=3), N(bx=7, by=3, wing='folded', aF=(24, 16), aB=(18, 12), hx=7, hy=4, lA=(3, 0), lB=(5, 0)),
                 N(by=7, wing='half', lA=(-3, 0), lB=(3, 0), aF=(8, 6), aB=(4, 6), hy=3), N(by=3, wing='half', aF=(2, 0), aB=(0, 0), hy=1)]
# WING GLIDE (crossover): take off, a long low glide over the opponent, land behind
A['special2'] = [N(by=5, wing='up', lA=(-2, 0), lB=(2, 0), aF=(-2, 2), aB=(-2, 2)), N(by=-1, wing='high', lA=(-2, -2), lB=(2, -2)), N(by=-2, wing='spread', lA=(-3, -5), lB=(3, -5), aF=(2, -3), aB=(2, -3)),
                 N(by=-2, wing='down', lA=(-3, -6), lB=(3, -6), aF=(4, -4), aB=(4, -4)), N(by=-2, wing='up', lA=(-3, -6), lB=(3, -6), aF=(4, -4), aB=(4, -4)), N(by=2, wing='half', lA=(-2, -2), lB=(2, -2)), N(by=6, wing='half', lA=(-3, 0), lB=(3, 0)), N(by=2, wing='half')]
A['block'] = [N(by=3, wing='folded', aF=(-4, -12), aB=(-14, -10), hx=-3, hy=3), N(by=4, wing='folded', aF=(-2, -14), aB=(-12, -12), hx=-4, hy=4), N(by=4, wing='folded', aF=(-2, -14), aB=(-12, -12), hx=-4, hy=4), N(by=3, wing='folded', aF=(-4, -12), aB=(-14, -10), hx=-3, hy=3)]
A['crouch'] = A['block']; A['lowblock'] = A['block']
A['hit'] = [N(bx=-4, by=1, wing='up', hx=-4, hy=-2, aF=(-4, -2), aB=(-4, -2), lA=(-2, 0), lB=(-2, 0)), N(bx=-5, by=2, wing='high', hx=-5, hy=-3, aF=(-5, -3), aB=(-5, -3), lA=(-3, 0), lB=(-3, 0)), N(bx=-2, by=1, wing='up', hx=-2, hy=-1), N(bx=-1, wing='half', hx=-1)]
A['guardbreak'] = [N(bx=-4, by=3, wing='high', hx=-6, hy=-3, aF=(-8, -8), aB=(-8, -8)), N(bx=-5, by=6, wing='up', hx=-7, hy=-1, aF=(-6, -4), aB=(-6, -4)), N(bx=-5, by=7, wing='half', hx=-7, hy=1, aF=(-4, 0), aB=(-4, 0)), N(bx=-3, by=4, wing='half', hx=-5, hy=0)]
A['ko'] = [N(bx=-3, by=1, wing='up', hx=-5, hy=-2, aF=(-4, -2), aB=(-4, -2)), N(bx=-5, by=4, wing='half', hx=-7, hy=1, aF=(-6, 2), aB=(-6, 2), lA=(-3, 0), lB=(3, 0)), N(bx=-7, by=8, wing='low', hx=-9, hy=5, aF=(-8, 5), aB=(-8, 5), lA=(-6, 0), lB=(5, 0)),
           N(bx=-8, by=12, wing='folded', hx=-10, hy=9, aF=(-9, 8), aB=(-9, 8), lA=(-9, 0), lB=(7, 0)), N(bx=-9, by=16, wing='folded', hx=-11, hy=13, aF=(-10, 10), aB=(-10, 10), lA=(-12, 0), lB=(9, 0)),
           N(bx=-9, by=19, wing=(26, 19), hx=-11, hy=16, aF=(-10, 12), aB=(-10, 12), lA=(-14, 0), lB=(10, 0)), N(bx=-9, by=20, wing=(27, 21), hx=-11, hy=17, aF=(-10, 13), aB=(-10, 13), lA=(-14, 0), lB=(10, 0)), N(bx=-9, by=20, wing=(27, 22), hx=-11, hy=17, aF=(-10, 13), aB=(-10, 13), lA=(-14, 0), lB=(10, 0))]
A['victory'] = [N(by=[0, -1, -2, -2, -1, 0][i], wing=['spread', 'up', 'high', 'high', 'up', 'spread'][i], aF=(0, [-4, -8, -12, -12, -8, -4][i]), aB=(0, [-4, -8, -12, -12, -8, -4][i]), hy=[0, -1, -2, -2, -1, 0][i], t1=(sw[i], 0), t3=(sw[(i + 2) % 8], 0)) for i in range(6)]
# presentation only (pre-match): wings tucked, slowly unfurl, blades rise
A['intro'] = [N(wing='folded', aF=(-4, -4), aB=(-10, -4), hx=-2, hy=2, by=2), N(wing='folded', aF=(-4, -5), aB=(-10, -5), hx=-2, hy=2, by=2, t1=(1, 0)), N(wing='half', aF=(-2, -6), aB=(-8, -6), hy=1, by=1), N(wing='low', aF=(0, -8), aB=(-6, -8), by=0),
              N(wing='spread', aF=(0, -12), aB=(-4, -12), hy=-1), N(wing='high', aF=(0, -14), aB=(-2, -14), hy=-2, by=-1)]
for name, fr in A.items():
    sheet = np.zeros((CH, CW * len(fr), 4), np.uint8)
    for i, p in enumerate(fr): sheet[:, i * CW:(i + 1) * CW] = frame(p)
    Image.fromarray(sheet).save(f'{OUT}/{name}.png')
print({k: len(v) for k, v in A.items()})
