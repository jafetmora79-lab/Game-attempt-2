"""SISTER VESPER: reduce the approved artwork (assets/reference/arenas/vesper_concept.webp, 1536x1024 RGBA, soft alpha) to the game's native pixel grid.
Scale 1/6 (938x720 -> ~157x120). Alpha is thresholded (no soft halo), colours are box-averaged from opaque pixels only, palette reduced to 40 colours (median cut), no dither.
Output assets/source/vesper/vesper_native.png (tight crop, faces LEFT like the artwork).  python tools/vesper/extract.py"""
import os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
a = np.asarray(Image.open(ROOT + '/assets/reference/arenas/vesper_concept.webp').convert('RGBA')).astype(float)
m = a[:, :, 3] > 150; lab, n = ndi.label(ndi.binary_closing(m, iterations=3)); sz = ndi.sum(m, lab, range(1, n + 1)); keep = lab == 1 + int(np.argmax(sz)); m = m & keep
ys, xs = np.where(m); S = 6; x0, y0 = xs.min() // S * S, ys.min() // S * S; x1, y1 = (xs.max() // S + 1) * S, (ys.max() // S + 1) * S
w, h = (x1 - x0) // S, (y1 - y0) // S
rgb = a[y0:y1, x0:x1, :3]; mm = m[y0:y1, x0:x1].astype(float)
num = (rgb * mm[:, :, None]).reshape(h, S, w, S, 3).sum((1, 3)); den = mm.reshape(h, S, w, S).sum((1, 3))
cov = den / (S * S); col = num / np.maximum(den, 1)[:, :, None]; A = cov >= 0.5
q = Image.fromarray(np.where(A[:, :, None], col, 40).astype(np.uint8)).quantize(colors=40, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
out = np.zeros((h, w, 4), np.uint8); out[:, :, :3] = np.asarray(q); out[:, :, 3] = A * 255
Image.fromarray(out).save(ROOT + '/assets/source/vesper/vesper_native.png'); print('native', w, h)
