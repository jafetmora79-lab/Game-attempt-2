"""Shared helpers for the per-creature animation scripts (see stage2_anims.py for the first full example)."""
import math, os, shutil, json
from PIL import Image
def ease(t): return t * t * (3 - 2 * t)
def foot_target(wins, A, H, fx, fy, t, period):
    """Gait foot path in sprite space for one leg. wins = swing windows (start, end) in ticks inside `period`; stance runs touch-down (front = -x) -> lift-off (back) at constant speed, swing lifts H px."""
    t = t % period
    for (a, b) in wins:
        if a <= t < b: u = (t - a) / (b - a); return (fx + A - 2 * A * ease(u), fy - H * math.sin(math.pi * u))
    best = None
    for (a, b) in wins:
        for off in (-period, 0):
            e = b + off
            if e <= t and (best is None or e > best[0]): best = (e, a + off + period)
    start, nxt = best; u = (t - start) / (nxt - start); return (fx - A + 2 * A * u, fy)
def rel(rig, name, *deg):
    """absolute FK angles = rest angles + per-segment offsets in degrees"""
    return [rig.ang0[name][i] + math.radians(d) for i, d in enumerate(deg)]
def fill_cracks(im, maxw=2, passes=2):
    """Repaint hairline cracks left between rotated rig parts: a transparent pixel with ink on BOTH sides within `maxw` px (horizontally or vertically) takes the colour of the nearer-darker neighbour. Wider gaps (real negative space) are never touched."""
    W, H = im.size
    for _ in range(passes):
        px = im.load(); fills = []
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if px[x, y][3]: continue
                best = None
                for dx, dy in ((1, 0), (0, 1)):
                    for w in range(1, maxw + 1):
                        a = [(x - dx * i, y - dy * i) for i in range(1, maxw + 1)]; b = [(x + dx * i, y + dy * i) for i in range(1, maxw + 1)]
                        ca = next((px[p] for p in a[:maxw - w + 1] if 0 <= p[0] < W and 0 <= p[1] < H and px[p][3]), None); cb = next((px[p] for p in b[:w] if 0 <= p[0] < W and 0 <= p[1] < H and px[p][3]), None)
                        if ca and cb: best = ca if sum(ca[:3]) <= sum(cb[:3]) else cb; break
                    if best: break
                if best: fills.append((x, y, best))
        for x, y, c in fills: px[x, y] = (c[0], c[1], c[2], 255)
    return im
def drop_specks(im, minpx=36):
    """remove small detached ink fragments (stray slivers left by a limb layer) - anything under `minpx` pixels that is not part of the main body"""
    import numpy as np, scipy.ndimage as ndi
    a = np.array(im); m = a[..., 3] > 0; lab, n = ndi.label(m, structure=np.ones((3, 3)))
    if n < 2: return im
    sizes = ndi.sum(m, lab, range(1, n + 1)); big = max(sizes)
    for i, sz in enumerate(sizes, 1):
        if sz < minpx and sz < big: a[lab == i] = 0
    return Image.fromarray(a, 'RGBA')
def clean(im, W, H):
    px = im.load(); o = im.copy(); po = o.load()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if px[x, y][3] and not any(px[x + i, y + j][3] for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j): po[x, y] = (0, 0, 0, 0)
    return o
def export(tag, dirname, cell, anchor, rig, anims, base_painted_keep=True):
    """anims: {name: (n_frames, pose_fn)}; writes assets/sprites/<dirname>/<name>.png, keeps the painted sheet in assets/source/, writes the joint metadata and the rig layers."""
    W, H = cell; meta = {'cell': list(cell), 'anchor': list(anchor), 'anims': {}}
    for name, (n, fn) in anims.items():
        frames = [(clean(rig.render(fn(f)), W, H) if os.environ.get('RAW') else drop_specks(fill_cracks(clean(rig.render(fn(f)), W, H), 3))) for f in range(n)]; joints = [rig.joints(fn(f)) for f in range(n)]
        sheet = Image.new('RGBA', (W * n, H), (0, 0, 0, 0))
        for i, fr in enumerate(frames): sheet.paste(fr, (i * W, 0))
        keep = f'assets/source/{tag}_{name}_painted.png'
        if not os.path.exists(keep): shutil.copy(f'assets/sprites/{dirname}/{name}.png', keep)
        sheet.save(f'assets/sprites/{dirname}/{name}.png')
        meta['anims'][name] = {'frames': n, 'joints': [{k: [[round(x, 1), round(y, 1)] for x, y in v] for k, v in j.items()} for j in joints]}
    json.dump(meta, open(f'assets/source/{tag}_rig_meta.json', 'w'))
    os.makedirs(f'assets/source/{tag}_rig', exist_ok=True); rig.body_layer.save(f'assets/source/{tag}_rig/body.png')
    for (n, i), l in rig.layers.items(): l.save(f'assets/source/{tag}_rig/{n}_{i}.png')
    print(tag, 'animations written:', ', '.join(anims))
def idle_base(dirname, tag, cell):
    keep = f'assets/source/{tag}_idle_approved.png'
    if not os.path.exists(keep): Image.open(f'assets/sprites/{dirname}/idle.png').convert('RGBA').save(keep)
    return Image.open(keep).convert('RGBA').crop((0, 0, cell[0], cell[1]))

class Kit:
    """Per-creature helpers shared by stage3-5: FK 'swing forward' chains (sign measured from the rest geometry), intensity-curve attacks."""
    def __init__(self, R, chains, free, legs, order, scale):
        self.R, self.CH, self.free, self.legs, self.order, self.SC = R, chains, free, legs, order, scale
        def sg(n):
            a = rel(R, n, *[10] * (len(chains[n]) - 1)); p = R.chain_pts(n, R.rest[n][0], a); return 1 if p[-1][0] < R.rest[n][-1][0] else -1
        self.SGN = {n: sg(n) for n in free}
    def fk(self, n, amt, ph=0.0, lag=0.0):
        k = len(self.CH[n]) - 1; return rel(self.R, n, *[self.SGN[n] * (amt * (i + 1) / k + lag * math.sin(ph - 0.9 * i)) for i in range(k)])
    def swing(self, amt, ph=0.0, lag=4.0):
        return {n: self.fk(n, amt.get(n, 0), ph + 0.8 * i, lag) for i, n in enumerate(self.free)}
    def pose(self, body, tips, amt, ph=0.0, lag=4.0):
        return {'body': body, 'tips': tips, 'order': self.order, 'angs': self.swing(amt, ph, lag)}
    def prof(self, vals, dx=24, dy=0, roll=13, w=None, lift=5, back=0.65, legshare=0.55):
        w = dict({k: 1.0 for k in self.SC}, **(w or {})); foot = {k: self.CH[k][-1] for k in self.legs}; lead = self.legs[0]
        def fn(f):
            p = vals[f]; k = p if p > 0 else p * back
            body = (-dx * p, dy * (abs(p) if dy > 0 else p), -roll * p)
            tips = {n: (foot[n][0] - dx * p * legshare, foot[n][1] - (lift * max(0, p) if n == lead else 0)) for n in self.legs}
            return self.pose(body, tips, {n: self.SC[n] * w[n] * k for n in self.SC}, 0.0, 2.0)
        return fn
