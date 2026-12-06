"""Import the user's Sovereign concept sheets: idle (6), attack (6), tentacle attack -> special1 (6), move forward -> walk (12) and retreat (the walk reversed).
Per-sheet scale is set so frame 0 matches the rig idle's ink height; ink-mass-centred on the anchor x, bottom on the ground line (142). Cell 170x150."""
import numpy as np, sys
from PIL import Image
from scipy import ndimage as ndi
CW, CH, CX, BASE, TARGET_H = 170, 150, 85, 142, 125
def cells(path, cols, strict=False, strict_frames=(), cut_frames={}):
    a = np.array(Image.open(path).convert('RGBA')); m = a[:, :, 3] > 24
    if m.mean() > 0.9: m = a[:, :, :3].min(2) < 236
    H, W = m.shape; p = m.sum(1); lo, hi = H // 2 - H // 8, H // 2 + H // 8; ys_ = int(np.argmin(p[lo:hi]) + lo); out = []
    rows = [(0, H)] if W / H > 2.5 else [(0, ys_), (ys_, H)]      # single-strip sheets (6 x 1) or two-row grids
    d = W // cols // 3
    for y0, y1 in rows:
        ms = m[y0:y1]; pc = ms.sum(0); cu = [0] + [int(np.argmin(pc[k * W // cols - d:k * W // cols + d]) + k * W // cols - d) for k in range(1, cols)] + [W]
        lab, n = ndi.label(ndi.binary_dilation(ms, iterations=2)); owner = np.full(ms.shape, -1)
        cell = lambda x: max(0, min(cols - 1, int(np.searchsorted(cu, x, side='right') - 1)))
        for i, sl in enumerate(ndi.find_objects(lab), 1):
            comp = (lab[sl] == i) & ms[sl]; xs = np.where(comp.any(0))[0] + sl[1].start
            if len(xs) == 0: continue
            if xs.max() - xs.min() > 1.3 * W / cols:      # two frames touch: fall back to the column cut for this piece
                ys_, xs_ = np.where(comp); owner[ys_ + sl[0].start, xs_ + sl[1].start] = [cell(x + sl[1].start) for x in xs_]
            else:
                ys_, xs_ = np.where(comp); owner[ys_ + sl[0].start, xs_ + sl[1].start] = cell(float((comp.sum(0) * (np.arange(comp.shape[1]) + sl[1].start)).sum() / comp.sum()))   # the whole piece goes to the frame its centre is in
        for c in range(cols):
            mm = (owner == c) & ms
            lab2, n2 = ndi.label(ndi.binary_dilation(mm, iterations=2)); sz = ndi.sum(mm, lab2, range(1, n2 + 1)); big = 1 + int(np.argmax(sz))
            keep = [big] if (strict or len(out) in strict_frames) else [i + 1 for i, s_ in enumerate(sz) if i + 1 == big or s_ > 0.004 * sz.max()]
            mm = mm & np.isin(lab2, keep)
            if len(out) in cut_frames:      # drop everything right of the last gold (hand/claw) pixel: removes the detached comet that touches the hand
                px = a[y0:y1]; gold = mm & (px[:, :, 0] > 190) & (px[:, :, 1] > 130) & (px[:, :, 2] < 175); mm[:, np.where(gold.any(0))[0].max() + 2:] = False
            ys, xs = np.where(mm); sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
            out.append((a[y0:y1][sl], mm[sl]))
    return out
def build(path, cols, order, name, strict=False, strict_frames=(), cut_frames={}):
    cs = cells(path, cols, strict, strict_frames, cut_frames); sc = TARGET_H / cs[0][0].shape[0]; sheet = Image.new('RGBA', (CW * len(order), CH), (0, 0, 0, 0)); widest = 0
    for i, k in enumerate(order):
        f, mm = cs[k]; img = Image.fromarray(np.dstack([f[:, :, :3], np.where(mm, 255, 0).astype(np.uint8)]))
        w, h = max(1, round(img.width * sc)), max(1, round(img.height * sc)); img = img.resize((w, h), Image.BOX)
        ar = np.array(img); ar[:, :, 3] = np.where(ar[:, :, 3] > 110, 255, 0); img = Image.fromarray(ar)
        al = ar[:, :, 3] > 0; feet = float((al.sum(0) * np.arange(w)).sum() / al.sum())   # centre of ink mass: steady between frames (feet-centring jittered)
        x = int(round(CX - feet)); widest = max(widest, w)
        if x < 0 or x + w > CW: x = max(0, min(CW - w, x)); print('  clamp', name, i, 'w', w)
        sheet.alpha_composite(img, (i * CW + x, max(0, BASE - h)))
    q = sheet.convert('RGB').quantize(48, dither=Image.NONE).convert('RGB'); ar = np.dstack([np.array(q), np.array(sheet)[:, :, 3]])
    Image.fromarray(ar).save(f'assets/sprites/sovereign/{name}.png'); bg = Image.new('RGBA', sheet.size, (40, 40, 50, 255)); bg.alpha_composite(Image.fromarray(ar)); bg.save(f'docs/sovereign_{name}.png')
    print(name, len(order), 'frames, scale %.3f, widest %d' % (sc, widest))
if __name__ == '__main__':
    S = 'assets/source/sovereign_'
    build(S + 'idle_concept.webp', 3, list(range(6)), 'idle', True)
    build(S + 'attack_concept.webp', 3, list(range(6)), 'attack')
    build(S + 'tentacle_concept.webp', 3, list(range(6)), 'impale')
    build(S + 'discharge_concept.webp', 6, list(range(6)), 'special2', False, (4,), {4: 0.74})   # frame 4 drops the detached orb: the projectile is spawned by the engine
    build(S + 'phase_concept.webp', 6, list(range(6)), 'phase', False, (3,))
    build(S + 'extinction_concept.webp', 6, list(range(6)), 'special1', False, (3,))
    build(S + 'leap_concept.webp', 6, [9, 10, 11], 'leap', True)   # only the last three (upright recovery) frames of the supplied 12-frame sheet; the long backward tilt is not used
    build(S + 'walk_concept.webp', 6, list(range(12)), 'walk', True)
    build(S + 'walk_concept.webp', 6, list(range(11, -1, -1)), 'retreat', True)
