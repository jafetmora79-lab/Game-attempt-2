"""Training creature bases from the approved concept sheet (no credits): block-sample to native pixels, hard alpha, no colour keying.
python tools/extract_creatures.py"""
import numpy as np, scipy.ndimage as ndi, os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
a = np.array(Image.open(os.path.join(ROOT, 'assets/source/feeding_refs/creatures_concept.png')).convert('RGBA'))
m = a[..., 3] > 0; lab, _ = ndi.label(ndi.binary_dilation(m, iterations=12)); lab = lab * m
objs = sorted([s for s in ndi.find_objects(lab) if s and (lab[s] > 0).sum() > 5000], key=lambda s: s[1].start)
TARGET = {'crawler': 48, 'shellback': 60, 'skitter': 76}
for name, s in zip(['crawler', 'shellback', 'skitter'], objs):
    sub = a[s]; H, W = sub.shape[:2]; tw = TARGET[name]; cell = W / tw; th = int(round(H / cell)); out = np.zeros((th, tw, 4), np.uint8)
    for y in range(th):
        for x in range(tw):
            y0, y1, x0, x1 = int(y * cell), max(int((y + 1) * cell), int(y * cell) + 1), int(x * cell), max(int((x + 1) * cell), int(x * cell) + 1)
            blk = sub[y0:y1, x0:x1].reshape(-1, 4); op = blk[blk[:, 3] > 128]
            if len(op) * 2 < len(blk): continue
            c = blk.shape[0]; core = sub[y0 + (y1 - y0) // 4:y1 - (y1 - y0) // 4 or y1, x0 + (x1 - x0) // 4:x1 - (x1 - x0) // 4 or x1].reshape(-1, 4); core = core[core[:, 3] > 128]
            out[y, x, :3] = np.median(core if len(core) else op, axis=0)[:3]; out[y, x, 3] = 255
    d = os.path.join(ROOT, 'assets/sprites', name); os.makedirs(d, exist_ok=True)
    Image.fromarray(out).save(os.path.join(d, 'base.png')); print(name, out.shape[1], 'x', out.shape[0])
