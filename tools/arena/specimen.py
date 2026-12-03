"""Specimen 007 cleaned for the arena without regenerating it: the original frames are truecolour (about 5,000 colours, soft gradients from the
box-averaged source), so they sit apart from the 29-colour environment. This re-clusters them onto a small palette, removes lone noise pixels,
adds a 1px dark outline. Everything stays nearest-neighbour; the anatomy is untouched. python tools/pit/specimen.py"""
import glob, os
from PIL import Image
import numpy as np
RAW = '../../assets/wip/monster/raw/'; OUT = '../../assets/wip/pit/specimen007/'
def palette(frames, n=16):
    px = np.vstack([np.asarray(f)[np.asarray(f)[..., 3] > 0][:, :3] for f in frames])
    im = Image.fromarray(px.reshape(1, -1, 3).astype('uint8'), 'RGB')
    q = im.quantize(colors=n, method=Image.MEDIANCUT, dither=Image.NONE)
    p = np.array(q.getpalette()[:n * 3], int).reshape(-1, 3)
    return np.vstack([p, [[236, 128, 36], [255, 190, 70]]])           # the two eye oranges, too few pixels to survive clustering
def clean(f, pal):
    a = np.asarray(f.convert('RGBA')).copy(); h, w = a.shape[:2]; solid = a[..., 3] > 0
    idx = np.full((h, w), -1)
    ys, xs = np.where(solid)
    d = ((a[ys, xs, :3][:, None, :].astype(int) - pal[None]) ** 2).sum(2); idx[ys, xs] = d.argmin(1)
    for _ in range(2):                                                # lone-pixel noise: a pixel unlike nearly all its neighbours takes theirs
        new = idx.copy()
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if idx[y, x] < 0: continue
                nb = [idx[y + dy, x + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and idx[y + dy, x + dx] >= 0]
                if len(nb) < 6: continue
                vals, cnt = np.unique(nb, return_counts=True); m = vals[cnt.argmax()]
                if cnt.max() >= 5 and idx[y, x] != m and abs(pal[idx[y, x]] - pal[m]).sum() < 150: new[y, x] = m
        idx = new
    out = np.zeros((h + 2, w + 2, 4), 'uint8')
    for y in range(h):
        for x in range(w):
            if idx[y, x] >= 0: out[y + 1, x + 1] = (*pal[idx[y, x]], 255)
    sol = out[..., 3] > 0
    for y in range(h + 2):                                            # 1px outline in the arena's darkest tone
        for x in range(w + 2):
            if not sol[y, x] and any(0 <= y + dy < h + 2 and 0 <= x + dx < w + 2 and sol[y + dy, x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[y, x] = (10, 6, 8, 255)
    return Image.fromarray(out, 'RGBA')
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    fs = sorted(glob.glob(RAW + 'idle6_*.png'), key=lambda f: int(os.path.basename(f)[6:-4]))
    ims = [Image.open(f).convert('RGBA') for f in fs]; pal = palette(ims)
    for i, im in enumerate(ims): clean(im, pal).save(OUT + f'idle_{i}.png')
    print(len(ims), 'frames cleaned, palette', len(pal))
