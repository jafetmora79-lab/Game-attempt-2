"""Import the user's 10-frame Vesper dive concept sheet (assets/source/vesper_dive_concept.webp) as special1 (DIVING STRIKE, 9 frames: Prepare..Landing)."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
SRC = 'assets/source/vesper_dive_concept.webp'
CELL = (190, 146); BASE = 133
# (x0,x1,y0,y1, label rect)
TOP = [(40,405),(405,775),(775,1165),(1165,1560),(1560,1960)]
BOT = [(0,385),(385,800),(800,1185),(1185,1585),(1585,2000)]
def crops():
    im = Image.open(SRC).convert('RGBA'); a = np.array(im)
    out = []
    for row, (y0, y1, ly0, ly1, cols) in enumerate([(0, 352, 304, 350, TOP), (353, 667, 614, 667, BOT)]):
        for (x0, x1) in cols:
            c = a[y0:y1, x0:x1].copy()
            c[max(0, ly0 - y0):ly1 - y0, :, 3] = 0          # erase the numbered label pill
            out.append(c)
    return out
def main(scale=None):
    fr = crops()[:9]
    boxes = []
    for c in fr:
        m = c[:, :, 3] > 24
        m = ndi.binary_opening(m, iterations=1)
        ys, xs = np.where(m); boxes.append((xs.min(), xs.max() + 1, ys.min(), ys.max() + 1))
    if scale is None:
        scale = min(CELL[0] / max(b[1] - b[0] for b in boxes), (BASE + 4) / max(b[3] - b[2] for b in boxes))
        scale = min(scale, 0.5)
    print('scale', scale, [(b[1]-b[0], b[3]-b[2]) for b in boxes])
    sheet = Image.new('RGBA', (CELL[0] * 9, CELL[1]), (0, 0, 0, 0))
    for i, (c, b) in enumerate(zip(fr, boxes)):
        im = Image.fromarray(c[b[2]:b[3], b[0]:b[1]])
        w, h = max(1, round(im.width * scale)), max(1, round(im.height * scale))
        im = im.resize((w, h), Image.BOX)
        arr = np.array(im); arr[:, :, 3] = np.where(arr[:, :, 3] > 110, 255, 0)
        im = Image.fromarray(arr)
        x = int(84 - w * 0.45); y = BASE - h
        x = max(0, min(CELL[0] - w, x)); y = max(0, y)
        sheet.alpha_composite(im, (i * CELL[0] + x, y))
    # palette-reduce to keep a pixel-art look
    rgb = sheet.convert('RGB').quantize(40, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    arr = np.array(rgb); arr = np.dstack([arr, np.array(sheet)[:, :, 3]])
    Image.fromarray(arr).save('assets/sprites/vesper/special1.png')
if __name__ == '__main__':
    main()
