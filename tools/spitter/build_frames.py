"""THE SPITTER frame sheets (0 PixelLab credits). Every frame is the approved sprite (assets/source/spitter/spitter_native.png) re-assembled from whole-pixel layers:
no rotation, no stretching, no bone rig. Parts = body, head, lower jaw, four legs, sac pulse (1 px erode / dilate of the yellow sacs). Frame by frame tables below.
Output: assets/sprites/spitter/<anim>.png (horizontal strips, 220x132 cells, feet anchor (100,118)) and spitter_meta.json (mouth point per frame for the projectile).  python tools/spitter/build_frames.py"""
import os, json, math, numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = ROOT + '/assets/sprites/spitter'; os.makedirs(OUT, exist_ok=True)
SP = np.asarray(Image.open(ROOT + '/assets/source/spitter/spitter_native.png').convert('RGBA')).copy(); H, W = SP.shape[:2]; CW, CH, OX, OY = 220, 152, 8, 6
yy, xx = np.mgrid[0:H, 0:W]
def rect(x0, x1, y0, y1): return (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
alpha = SP[:, :, 3] > 0
# ---- parts (disjoint) ---------------------------------------------------------------------------------------------------------------------------
LEGS = {'A': rect(0, 38, 88, 128), 'B': rect(39, 79, 86, 128), 'C': rect(80, 118, 90, 128), 'D': rect(119, 147, 90, 128)}
JAW = rect(147, 192, 86, 128) & alpha; HEAD = (rect(151, 192, 46, 86) | rect(138, 151, 62, 86)) & alpha
for k in LEGS: LEGS[k] = LEGS[k] & alpha & ~JAW
moving = HEAD | JAW
for k in LEGS: moving = moving | LEGS[k]
BASE = alpha & ~moving
def layer(mask):
    a = SP.copy(); a[~mask] = 0; return a
L = {'base': layer(BASE), 'head': layer(HEAD), 'jaw': layer(JAW)}; [L.__setitem__(k, layer(m)) for k, m in LEGS.items()]
def backfill(part, depth, shade):
    """REPAINT BEHIND A MOVING PART: the pixels of the part that lie within `depth` px of the body are copied into the body layer from the nearest body pixel (shaded a little darker, like an underside),
    so when the part moves away the joint is solid flesh instead of a hole. At rest the part covers them completely."""
    base_mask = BASE; dist = ndi.distance_transform_edt(~BASE); fill = part & (dist <= depth) & ~BASE
    flesh = base_mask & (SP[:, :, 0].astype(int) - SP[:, :, 1].astype(int) > 45) & (SP[:, :, 0] < 200)      # red flesh only: bone and glow never smear into a joint
    fd, fi = ndi.distance_transform_edt(~flesh, return_indices=True); fill = fill & (fd <= depth + 8)
    ys, xs = np.where(fill); col = SP[fi[0][ys, xs], fi[1][ys, xs], :3].astype(float) * shade; col = np.where(((xs + ys) % 2 == 0)[:, None], col, col * 0.9)      # flat shaded flesh with a light dither
    L['base'][ys, xs, :3] = np.clip(col, 0, 255).astype(np.uint8); L['base'][ys, xs, 3] = 255
# sacs: yellow pixels of the body (not the acid in the jaw)
R_, G_, B_ = SP[:, :, 0].astype(int), SP[:, :, 1].astype(int), SP[:, :, 2].astype(int)
SAC = (R_ > 120) & (G_ > 95) & (B_ < 100) & (G_ > R_ * 0.62) & rect(40, 100, 15, 70) & BASE
SAC = ndi.binary_closing(SAC, iterations=1) & BASE
DARK = (110, 16, 20, 255); EDGE = (168, 128, 14, 255)
def pulse(a, n):
    """n=+1 sacs swell by one pixel ring, n=-1 they contract by one pixel ring (whole-pixel colour edits on the body layer)"""
    a = a.copy()
    if n > 0:
        ring = ndi.binary_dilation(SAC, structure=np.ones((3, 3), bool)) & ~SAC & BASE
        # only grow where the neighbour is body-red (not bone / outline), so the swell stays inside the sac frame
        a[ring & (R_ > 90) & (G_ < 60)] = EDGE
    elif n < 0:
        rim = SAC & ~ndi.binary_erosion(SAC, structure=np.ones((3, 3), bool)); a[rim] = DARK
    return a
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
# ---- compose ------------------------------------------------------------------------------------------------------------------------------------
def paste(cv, lay, dx, dy):
    ys, xs = np.where(lay[:, :, 3] > 0)
    if not len(ys): return
    ty, tx = ys + OY + dy, xs + OX + dx; ok = (ty >= 0) & (ty < CH) & (tx >= 0) & (tx < CW)
    cv[ty[ok], tx[ok]] = lay[ys[ok], xs[ok]]
NECK = rect(138, 146, 56, 86); MOUTH = rect(152, 178, 80, 100)
def frame(p):
    """p keys: bx,by (body+sacs)  hx,hy (head)  jx,jy (extra jaw offset, relative to the head)  sac (-1,0,1)  A,B,C,D = (dx,dy) per leg  gx,gy whole offset"""
    cv = np.zeros((CH, CW, 4), np.uint8); gx, gy = p.get('gx', 0), p.get('gy', 0); bx, by = p.get('bx', 0) + gx, p.get('by', 0) + gy; hx, hy = p.get('hx', 0) + bx, p.get('hy', 0) + by; jx, jy = p.get('jx', 0) + hx, int(round(p.get('jy', 0) * 0.55)) + hy
    lg = lambda k: (p.get(k, (0, 0))[0] + gx, p.get(k, (0, 0))[1] + gy * 0)
    paste(cv, L['B'], *lg('B'))
    base = pulse(L['base'], p.get('sac', 0)); paste(cv, base, bx, by)
    for k in 'ACD': paste(cv, L[k], *lg(k))
    hc = np.zeros_like(cv); jc = np.zeros_like(cv); paste(hc, L['head'], hx, hy); paste(jc, L['jaw'], jx, jy)
    for x in range(CW):                                  # mouth cavity: dark fill only between the skull's lower edge and the dropped jaw, column by column
        hs = np.where(hc[:, x, 3] > 0)[0]; js = np.where(jc[:, x, 3] > 0)[0]
        if len(hs) and len(js):
            hb, jt = hs.max(), js.min()
            if 1 < jt - hb <= 14 and 156 <= x - OX - hx + 0 <= 178:
                for y in range(hb + 1, jt): cv[y, x] = (150, 34, 40, 255) if y == jt - 1 else (62, 10, 16, 255)
    for lay in (hc, jc): m = lay[:, :, 3] > 0; cv[m] = lay[m]
    inpaint(cv, bx, by)
    return cv
# ---- animation tables --------------------------------------------------------------------------------------------------------------------------------
def gait(f, n, sign=1, amp=8, lift=4):
    """four-legged diagonal gait. A+C vs B+D; stance moves the foot backwards (relative to the body) at the body's own pace so the feet do not skate"""
    out = {}
    for k, ph in zip('ACBD', (0, 0, 0.5, 0.5)):
        q = ((f + 0.5) / n + ph) % 1.0
        if q < 0.5: dx, dy = amp - 2 * amp * (q / 0.5), 0
        else: t = (q - 0.5) / 0.5; dx, dy = -amp + 2 * amp * t, -lift * math.sin(math.pi * t)
        out[k] = (int(round(dx * sign)), int(round(dy)))
    return out
A = {}; T = {}; META = {}
# idle: slow breathing, sacs swell and shrink, jaw drips open a little
A['idle'] = [dict(by=[0, 0, -1, -1, -1, 0, 0, 0][i], hy=[0, 0, 0, -1, -1, 0, 0, 0][i], sac=[0, 0, 1, 1, 1, 0, -1, -1][i], jy=[0, 0, 0, 1, 1, 1, 0, 0][i]) for i in range(8)]
walk = []
for i in range(8): g = gait(i, 8, 1); walk.append(dict(by=[0, -1, 0, -1, 0, -1, 0, -1][i], hx=[0, 1, 0, 0, 0, 1, 0, 0][i], sac=[0, 0, 1, 0, 0, 0, -1, 0][i], **g))
A['walk'] = walk
ret = []
for i in range(8): g = gait(i, 8, -1, 8, 3); ret.append(dict(bx=-1, by=[1, 0, 1, 0, 1, 0, 1, 0][i], hx=-2, hy=2, sac=[0, 1, 0, 0, 0, -1, 0, 0][i], **g))
A['retreat'] = ret
# acid spit (projectile): rear back, swell the sacs, jaw wide, head snaps forward on frame 4 (the glob leaves on that exact frame), follow through, recover
A['high'] = [dict(bx=0, by=1, hx=-2, hy=2, sac=1, jy=0), dict(bx=-1, by=2, hx=-3, hy=-1, sac=1, jy=2), dict(bx=-2, by=2, hx=-3, hy=-3, sac=1, jy=5), dict(bx=-2, by=1, hx=-2, hy=-4, sac=1, jy=7),
             dict(bx=2, by=0, hx=5, hy=0, sac=-1, jy=7), dict(bx=2, by=0, hx=4, hy=1, sac=-1, jy=5), dict(bx=1, by=0, hx=2, hy=1, sac=0, jy=2), dict(bx=0, by=0, hx=1, hy=0, sac=0, jy=0)]
# heavy chemical barrage: a long tell (head high, sacs swollen twice), then three globs on three frames, then a long recovery
A['special1'] = [dict(by=2, hx=-2, hy=2, sac=1, jy=0), dict(by=3, hx=-4, hy=0, sac=1, jy=2), dict(by=3, hx=-5, hy=-4, sac=1, jy=5), dict(by=2, hx=-6, hy=-8, sac=1, jy=8),
                 dict(bx=-1, by=1, hx=-5, hy=-10, sac=1, jy=10), dict(bx=2, by=0, hx=5, hy=-4, sac=-1, jy=10), dict(bx=2, by=0, hx=5, hy=-1, sac=-1, jy=9), dict(bx=2, by=0, hx=5, hy=1, sac=-1, jy=8),
                 dict(bx=0, by=1, hx=3, hy=3, sac=0, jy=3), dict(by=1, hx=0, hy=3, sac=0, jy=1)]
# bite: draw back, lunge (the body follows the head), jaw snaps shut on the contact frames, pull back
A['attack'] = [dict(bx=-1, by=1, hx=-2, hy=1, jy=2), dict(bx=-3, by=2, hx=-3, hy=0, jy=5), dict(bx=0, by=1, hx=3, hy=0, jy=8), dict(bx=5, by=0, hx=5, hy=1, jy=9, A=(4, 0), C=(4, 0), B=(4, 0), D=(4, 0)),
               dict(bx=9, by=0, hx=6, hy=3, jy=3, A=(8, 0), C=(8, 0), B=(8, 0), D=(8, 0)), dict(bx=8, by=0, hx=5, hy=3, jy=0, A=(8, 0), C=(8, 0), B=(8, 0), D=(8, 0)), dict(bx=4, by=0, hx=3, hy=2, jy=0, A=(4, 0), C=(4, 0), B=(4, 0), D=(4, 0)), dict(bx=0, by=0, hx=1, hy=1, jy=0)]
A['block'] = [dict(by=3, hx=-3, hy=3, jy=0, A=(1, 0), B=(1, 0), C=(0, 0), D=(-1, 0)), dict(by=4, hx=-5, hy=5, jy=0, bx=-1), dict(by=4, hx=-5, hy=5, jy=0, bx=-1, sac=1), dict(by=3, hx=-4, hy=4, jy=0)]
A['crouch'] = A['block']; A['lowblock'] = A['block']
A['hit'] = [dict(bx=-3, by=1, hx=-6, hy=-2, jy=4, sac=-1), dict(bx=-4, by=2, hx=-8, hy=-3, jy=5, sac=-1), dict(bx=-2, by=1, hx=-4, hy=-1, jy=3), dict(bx=-1, by=0, hx=-2, hy=0, jy=1)]
A['guardbreak'] = [dict(bx=-3, by=3, hx=-8, hy=-4, jy=6, sac=-1), dict(bx=-4, by=5, hx=-9, hy=-6, jy=7, sac=-1), dict(bx=-4, by=6, hx=-9, hy=-2, jy=6, sac=-1), dict(bx=-3, by=4, hx=-7, hy=-1, jy=4)]
A['ko'] = [dict(bx=-3, by=1, hx=-8, hy=-3, jy=6, sac=-1), dict(bx=-5, by=4, hx=-10, hy=-1, jy=8, sac=-1, A=(-2, 0), D=(2, 0)), dict(bx=-6, by=8, hx=-11, hy=3, jy=8, sac=-1, A=(-4, 0), B=(-2, 0), C=(2, 0), D=(4, 0)),
           dict(bx=-7, by=12, hx=-11, hy=6, jy=7, sac=-1, A=(-6, 0), B=(-3, 0), C=(3, 0), D=(6, 0)), dict(bx=-7, by=16, hx=-11, hy=10, jy=5, sac=-1, A=(-7, 0), B=(-4, 0), C=(4, 0), D=(7, 0)),
           dict(bx=-7, by=19, hx=-11, hy=13, jy=3, sac=-1, A=(-8, 0), B=(-4, 0), C=(5, 0), D=(8, 0)), dict(bx=-7, by=20, hx=-11, hy=15, jy=2, sac=-1, A=(-8, 0), B=(-4, 0), C=(5, 0), D=(8, 0)), dict(bx=-7, by=20, hx=-11, hy=15, jy=2, sac=-1, A=(-8, 0), B=(-4, 0), C=(5, 0), D=(8, 0))]
A['victory'] = [dict(by=[0, -1, -2, -2, -1, 0][i], hx=[0, 1, 2, 2, 1, 0][i], hy=[0, -3, -6, -6, -3, 0][i], jy=[0, 3, 7, 7, 3, 0][i], sac=[0, 1, 1, 1, 0, -1][i]) for i in range(6)]
for name, fr in A.items():
    sheet = np.zeros((CH, CW * len(fr), 4), np.uint8)
    for i, p in enumerate(fr): sheet[:, i * CW:(i + 1) * CW] = frame(p)
    Image.fromarray(sheet).save(f'{OUT}/{name}.png')
    # mouth point (feet-anchor space, facing right) of every frame = front-lower point of the head+jaw: where the acid leaves
    META[name] = [[int(100 + 0), 0] for _ in fr]
json.dump({k: len(v) for k, v in A.items()}, open(f'{OUT}/frames.json', 'w'))
print({k: len(v) for k, v in A.items()})
