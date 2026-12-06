"""Import the user's Leech concept sheets (4x2 grids, 8 frames) as ko (9 frames: last held) and victory (16 frames: each doubled). Cell 200x104, ink matched to the IN-GAME idle sheet's scale and ground line (KO frame 1 is the standing pose; it must be as wide as idle)."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
CW, CH = 200, 104
def cells(path):
    a = np.array(Image.open(path).convert('RGBA')); m = a[:, :, 3] > 24
    if m.mean() > 0.9: m = a[:, :, :3].min(2) < 238
    H, W = m.shape; p = m.sum(1); ys_ = int(np.argmin(p[H // 2 - 60:H // 2 + 60]) + H // 2 - 60); out = []
    for y0, y1 in [(0, ys_), (ys_, H)]:
        pc = m[y0:y1].sum(0); cu = [0] + [int(np.argmin(pc[k * W // 4 - 40:k * W // 4 + 40]) + k * W // 4 - 40) for k in (1, 2, 3)] + [W]
        for c in range(4):
            mm = m[y0:y1, cu[c]:cu[c + 1]]
            lab, n = ndi.label(ndi.binary_dilation(mm, iterations=3)); sz = ndi.sum(mm, lab, range(1, n + 1)); mm = mm & (lab == 1 + int(np.argmax(sz)))
            ys, xs = np.where(mm); sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
            out.append((a[y0:y1, cu[c]:cu[c + 1]][sl], mm[sl]))
    return out
def build(path, order, name, sc, cx, base):
    cs = cells(path); sheet = Image.new('RGBA', (CW * len(order), CH), (0, 0, 0, 0))
    for i, k in enumerate(order):
        f, mm = cs[k]; img = Image.fromarray(np.dstack([f[:, :, :3], np.where(mm, 255, 0).astype(np.uint8)]))
        w, h = max(1, round(img.width * sc)), max(1, round(img.height * sc)); img = img.resize((w, h), Image.BOX)
        ar = np.array(img); ar[:, :, 3] = np.where(ar[:, :, 3] > 110, 255, 0); img = Image.fromarray(ar)
        x = max(0, min(CW - w, int(cx - w / 2))); sheet.alpha_composite(img, (i * CW + x, max(0, base - h)))
    q = sheet.convert('RGB').quantize(48, dither=Image.NONE).convert('RGB'); ar = np.dstack([np.array(q), np.array(sheet)[:, :, 3]])
    Image.fromarray(ar).save(f'assets/sprites/leech/{name}.png'); bg = Image.new('RGBA', sheet.size, (40, 40, 50, 255)); bg.alpha_composite(Image.fromarray(ar)); bg.save(f'docs/leech_{name}.png')
if __name__ == '__main__':
    idle = np.array(Image.open('assets/sprites/leech/idle.png').convert('RGBA'))[:, :CW, 3] > 0
    ys, xs = np.where(idle); iw = xs.max() - xs.min() + 1; cx = (xs.min() + xs.max()) / 2; base = ys.max() + 1
    ko0 = cells('assets/source/leech_ko_concept.webp')[0]; sc = iw / ko0[0].shape[1]; print('idle w', iw, 'cx', cx, 'base', base, 'scale', sc)
    build('assets/source/leech_ko_concept.webp', [0, 1, 2, 3, 4, 5, 6, 7, 7], 'ko', sc, cx, base)
    build('assets/source/leech_victory_concept.webp', [k for k in range(8) for _ in (0, 1)], 'victory', sc, cx, base)
