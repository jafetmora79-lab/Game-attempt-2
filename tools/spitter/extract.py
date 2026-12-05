"""THE SPITTER: the approved artwork is 1536x1024 pixel art drawn on an exact 8x grid (192x128 native).
Take the centre sample of every 8x8 block (= the native pixel, no resampling blur), find the silhouette from block-to-block contrast, keep the largest component.
Output assets/source/spitter/spitter_native.png (192x128 RGBA). python tools/spitter/extract.py"""
import os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); os.makedirs(ROOT + '/assets/source/spitter', exist_ok=True)
a = np.asarray(Image.open(ROOT + '/assets/reference/arenas/spitter_full.png').convert('RGB')).astype(float); bs = 8
cen = a[bs // 2::bs, bs // 2::bs]; d = np.zeros(cen.shape[:2])
for dy, dx in [(0, 1), (1, 0), (0, -1), (-1, 0)]: d = np.maximum(d, np.abs(cen - np.roll(cen, (dy, dx), (0, 1))).sum(2))
m = ndi.binary_fill_holes(ndi.binary_closing(d > 40, iterations=1)); lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1)); m = lab == 1 + int(np.argmax(sz))
out = np.zeros(cen.shape[:2] + (4,), np.uint8); out[:, :, :3] = cen; out[:, :, 3] = m * 255
Image.fromarray(out).save(ROOT + '/assets/source/spitter/spitter_native.png'); print('ok', out.shape)
