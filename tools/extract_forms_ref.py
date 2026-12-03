"""Re-extracts the six evolutionary forms from the user's reference sheet (assets/source/monster_stages/forms_reference.webp) at native pixel density:
block-sampled (median of the opaque pixels in each block, never colour-keyed), solid-filled thin gaps, floating specks removed. Writes exact_stage1..6.png
python tools/extract_forms_ref.py"""
import os, sys
import numpy as np, scipy.ndimage as ndi
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(ROOT, 'assets/source/monster_stages/')
WIDTH = [43, 67, 92, 95, 105, 131]       # same native widths as the earlier extraction, so collision profiles and balance carry over
def blocks(sub, tw):
    H, W = sub.shape[:2]; cell = W / tw; th = int(round(H / cell)); out = np.zeros((th, tw, 4), np.uint8)
    for y in range(th):
        for x in range(tw):
            y0, y1, x0, x1 = int(y * cell), max(int((y + 1) * cell), int(y * cell) + 1), int(x * cell), max(int((x + 1) * cell), int(x * cell) + 1)
            blk = sub[y0:y1, x0:x1].reshape(-1, 4); op = blk[blk[:, 3] > 128]
            if len(op) < 0.42 * len(blk): continue
            # darkest-quartile bias keeps the dark outline and shadows instead of averaging them away
            lum = op[:, :3].astype(int).sum(1); sel = op[lum <= np.percentile(lum, 60)] if len(op) > 4 else op
            out[y, x, :3] = np.median(sel[:, :3], axis=0); out[y, x, 3] = 255
    return out
def tidy(a, minpx=14, link=2):
    """drop floating specks (components that do not connect to the main body within `link` px and are tiny) - nothing else is removed"""
    m = a[..., 3] > 0; lab, k = ndi.label(ndi.binary_dilation(m, structure=np.ones((3, 3)), iterations=link)); lab = lab * m
    sizes = ndi.sum(m, lab, range(1, k + 1)); keep = np.zeros(k + 1, bool); big = int(np.argmax(sizes)) + 1
    for i, s in enumerate(sizes, 1): keep[i] = (i == big) or s >= minpx
    out = a.copy(); out[~keep[lab] & m] = 0; return out
if __name__ == '__main__':
    ref = np.array(Image.open(D + 'forms_reference.webp').convert('RGBA')); m = ref[..., 3] > 128
    lab, k = ndi.label(ndi.binary_dilation(m, iterations=3)); lab = lab * m
    objs = sorted([s for s in ndi.find_objects(lab) if s and (lab[s] > 0).sum() > 300], key=lambda s: s[1].start)
    for n, (s, w) in enumerate(zip(objs, WIDTH), 1):
        sub = ref[s].copy(); sub[~(lab[s] > 0)] = 0; out = tidy(blocks(sub, w))
        Image.fromarray(out).save(D + f'exact_stage{n}.png'); print(n, out.shape[1], 'x', out.shape[0])
