"""Extracts The Leech from the approved reference sheet: recovers the pixel grid, then removes the background by flood-fill
from the border (never by deleting dark colours globally), so internal shadows, teeth and the mouth interior survive."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, out = sys.argv[1], sys.argv[2]
box = (20, 120, 720, 530)
a = np.asarray(Image.open(src).convert('RGB').crop(box)).astype(float)
H, W = a.shape[:2]
best = None
for s in np.arange(5.15, 5.45, 0.01):
    for oy in np.arange(0, s, 0.5):
        for ox in np.arange(0, s, 0.5):
            xs = np.arange(ox, W - s, s); ys = np.arange(oy, H - s, s)
            tot = 0
            for yy in ys[::3]:
                for xx in xs[::3]:
                    blk = a[int(yy):int(yy + s), int(xx):int(xx + s)]
                    tot += blk.var(axis=(0, 1)).sum()
            if best is None or tot < best[0]: best = (tot, s, ox, oy)
_, s, ox, oy = best; print('grid', s, ox, oy)
xs = np.arange(ox, W - s, s); ys = np.arange(oy, H - s, s)
nat = np.zeros((len(ys), len(xs), 3), np.uint8)
for j, yy in enumerate(ys):
    for i, xx in enumerate(xs):
        blk = a[int(yy + s * .25):int(yy + s * .75) + 1, int(xx + s * .25):int(xx + s * .75) + 1]
        nat[j, i] = np.median(blk.reshape(-1, 3), axis=0)
# background = low-saturation dark/grey connected to the border
f = nat.astype(float); mx = f.max(2); mn = f.min(2); sat = (mx - mn)
bgish = (sat < 26) & (mx < 140)
lab, n = ndi.label(bgish)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(border))
alpha = (~bg).astype(np.uint8) * 255
# keep the largest component (the creature), drop specks
l2, n2 = ndi.label(alpha > 0)
sizes = ndi.sum(alpha > 0, l2, range(1, n2 + 1)); keep = 1 + int(np.argmax(sizes))
alpha = ((l2 == keep) * 255).astype(np.uint8)
rgba = np.dstack([nat, alpha]); ys_, xs_ = np.where(alpha > 0)
rgba = rgba[ys_.min():ys_.max() + 1, xs_.min():xs_.max() + 1]
Image.fromarray(rgba, 'RGBA').save(out); print(rgba.shape)
