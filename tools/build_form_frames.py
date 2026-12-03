"""Builds the Stage I-V idle/walk/evolution source frames (148x112 canvas, feet y=106, centre x=73) directly from the reference-extracted bases
(exact_stageN.png) so every frame keeps the reference design: nothing is re-drawn by a generator.
 idle  : the base, 9 identical frames (the breathing is done later by build_forms.py)
 walk  : stepping - the leg zone is split into vertical bands that lift in alternation, the body bobs, the upper body sways one pixel
 evolve: shake + whiten the old form, ordered-dither dissolve into the new form, settle (13 frames)
python tools/build_form_frames.py  then  python tools/build_forms.py"""
import os
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(ROOT, 'assets/source/monster_stages/')
FEET, CX, CW, CH = 106, 73, 148, 112
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
def base(n): return np.array(Image.open(D + f'exact_stage{n}.png').convert('RGBA'))
def canvas(a, dx=0, dy=0):
    h, w = a.shape[:2]; cv = np.zeros((CH, CW, 4), np.uint8); x0, y0 = CX - w // 2 + dx, FEET - h + 1 + dy
    for y in range(h):
        for x in range(w):
            if a[y, x, 3] and 0 <= y0 + y < CH and 0 <= x0 + x < CW: cv[y0 + y, x0 + x] = a[y, x]
    return cv
def tidy(a, minpx=6):
    import scipy.ndimage as ndi
    m = a[..., 3] > 0; lab, k = ndi.label(ndi.binary_dilation(m, structure=np.ones((3, 3)), iterations=1)); lab = lab * m
    if k < 2: return a
    s = ndi.sum(m, lab, range(1, k + 1)); big = int(np.argmax(s)) + 1; out = a.copy()
    for i, v in enumerate(s, 1):
        if i != big and v < minpx: out[lab == i] = 0
    return out
def walk_frames(n, a, count=8):
    h, w = a.shape[:2]; alpha = a[..., 3] > 0; ys = np.where(alpha.any(1))[0]; top = ys[0]
    legy = top + int(h * 0.52); lift = {1: 1, 2: 2}.get(n, 3)
    cols = np.where(alpha[legy:].any(0))[0]; xs = np.sort(cols); nb = 4 if n > 1 else 3
    edges = [xs[int(len(xs) * i / nb)] for i in range(nb)] + [w]
    frames = []
    for t in range(count):
        ph = 2 * np.pi * t / count; out = np.zeros_like(a)
        bob = int(round(0.55 * np.sin(2 * ph + 0.6)))
        # upper body: rows move together with a smooth one-pixel sway (adjacent rows never differ by more than 1)
        for y in range(top, legy):
            sway = int(round((1 if n >= 2 else 0) * np.sin(ph + (y - top) / max(1, legy - top) * 2.2)))
            yy = y + bob
            if 0 <= yy < h:
                row = a[y]; sh = np.roll(row, sway, axis=0)
                if sway > 0: sh[:sway] = 0
                elif sway < 0: sh[sway:] = 0
                out[yy] = np.where(sh[:, 3:4] > 0, sh, out[yy])
        # legs: each band lifts in turn (alternating), the foot row stays on the ground otherwise
        for b in range(nb):
            x0, x1 = edges[b], edges[b + 1]; up = int(round(max(0, np.sin(ph + b * np.pi)) * lift))
            seg = a[legy:, x0:x1]
            for dy in range(seg.shape[0]):
                yy = legy + dy - up + bob
                if 0 <= yy < h:
                    blk = seg[dy]; out[yy, x0:x1] = np.where(blk[:, 3:4] > 0, blk, out[yy, x0:x1])
        # close the seam rows between the body and lifted legs by repeating the row above any 1px gap under a lifted band
        for y in range(legy - 1, min(h, legy + 2)):
            for x in range(w):
                if out[y, x, 3] == 0 and y > 0 and y + 1 < h and out[y - 1, x, 3] and out[y + 1, x, 3]: out[y, x] = out[y - 1, x]
        frames.append(tidy(out))
    return frames
def tintwhite(a, k):
    o = a.copy(); m = o[..., 3] > 0; o[..., :3][m] = (o[..., :3][m] * (1 - k) + np.array([255, 245, 230]) * k).astype(np.uint8); return o
def evolve_frames(A, B):
    fr = []; N = 13; ca, cb = canvas(A), canvas(B)
    for t in range(N):
        if t < 4: k = [0.0, 0.2, 0.4, 0.65][t]; dx = [0, 1, -1, 1][t]; f = tintwhite(canvas(A, dx, 0), k)
        elif t < 9:
            p = (t - 4) / 4.0; mask = np.zeros((CH, CW), bool)
            for y in range(CH):
                for x in range(CW): mask[y, x] = p > BAYER[y % 4, x % 4]
            fa, fb = tintwhite(ca, 0.8), tintwhite(cb, 0.8 - 0.4 * p); f = np.where(mask[..., None], fb, fa)
            f[(f[..., 3] == 0)] = 0
        else: k = [0.5, 0.3, 0.15, 0.05][t - 9] if t - 9 < 4 else 0; dx = [1, -1, 1, 0][t - 9] if t - 9 < 4 else 0; f = tintwhite(canvas(B, dx, 0), k)
        fr.append(f)
    return fr
if __name__ == '__main__':
    for n in range(1, 6):
        a = base(n); I = canvas(a)
        for i in range(9): Image.fromarray(I).save(D + f'idle{n}_{i}.png')
        W = [canvas(f) if False else f for f in walk_frames(n, a)]
        cvs = [canvas(w) for w in W]; cvs.append(cvs[0])         # 9th frame closes the loop
        for i, c in enumerate(cvs): Image.fromarray(c).save(D + f'walk{n}_{i}.png')
        if n < 6:
            ev = evolve_frames(base(n), base(n + 1))
            for i, f in enumerate(ev): Image.fromarray(f).save(D + f'evolve{n}_{n + 1}_{i}.png')
        print('stage', n, a.shape)
    # stage V -> VI uses the 007 base
    ev = evolve_frames(base(5), base(6))
    for i, f in enumerate(ev): Image.fromarray(f).save(D + f'evolve5_6_{i}.png')
