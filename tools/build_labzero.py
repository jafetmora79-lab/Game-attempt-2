"""Join the three ChatGPT panels of Rotmaw's room into assets/arena/labzero/world.png (1200x270). No mirroring, no repeats:
the panels overlap where they draw the same lamp pillar, and each is cut along the least visible seam inside that overlap."""
import os
import numpy as np
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = os.path.join(root, 'assets', 'source', 'arena_labzero')
L, C, R = (np.asarray(Image.open(os.path.join(src, n + '.webp')).convert('RGB')).astype(float) for n in ('left', 'centre', 'right'))
H, W = L.shape[:2]
CX, RX = 1165, 1165 + 1167                       # source x where the centre and right panels start: left pillar 1265 = centre pillar 100, centre pillar 1432 = right pillar 265
def join(a, b, bx):
    """a covers [0, a.width); b starts at bx. Returns the joined picture."""
    ov = a.shape[1] - bx
    A, Bv = a[:, bx:], b[:, :ov]
    # ease the colour difference between the two panels across the overlap side of b
    gain = (A.mean((0, 1)) + 1) / (Bv.mean((0, 1)) + 1)
    ramp = np.clip(1 - np.arange(b.shape[1]) / 700.0, 0, 1)[None, :, None]
    b = np.clip(b * (1 + (gain - 1)[None, None, :] * ramp), 0, 255)
    Bv = b[:, :ov]
    diff = np.abs(A - Bv).sum(2)
    diff[:, :8] += 400; diff[:, -8:] += 400
    cost = diff.copy(); back = np.zeros((H, ov), int)
    for y in range(1, H):
        prev = cost[y - 1]
        st = np.stack([np.r_[np.inf, prev[:-1]], prev, np.r_[prev[1:], np.inf]])
        k = st.argmin(0); cost[y] += st[k, np.arange(ov)]; back[y] = np.arange(ov) + k - 1
    seam = np.zeros(H, int); seam[-1] = cost[-1].argmin()
    for y in range(H - 1, 0, -1): seam[y - 1] = back[y, seam[y]]
    alpha = np.clip((np.arange(ov)[None, :] - seam[:, None]) / 24.0 + 0.5, 0, 1)[:, :, None]      # short feather around the seam
    out = np.zeros((H, bx + b.shape[1], 3))
    out[:, :a.shape[1]] = a; out[:, a.shape[1]:] = b[:, ov:]
    out[:, bx:a.shape[1]] = A * (1 - alpha) + Bv * alpha
    return out
full = join(join(L, C, CX), R, RX)
img = Image.fromarray(np.clip(full, 0, 255).astype(np.uint8))
k = 1200 / img.width; CUT = 35                       # rows dropped from the ceiling so the fighters' floor line (236) sits just behind the drain grate
img = img.resize((1200, round(H * k)), Image.LANCZOS).crop((0, CUT, 1200, CUT + 270))
img = img.quantize(160, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
img.save(os.path.join(root, 'assets', 'arena', 'labzero', 'world.png'))
print('scale', k, img.size)
