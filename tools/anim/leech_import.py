"""Import the user's Leech sheet (assets/source/leech_sheet_v2.webp: transparent background, rows = idle / ko / victory, 4 frames each).
One scale for every frame (the first idle frame becomes IDLE_W px wide, the size the other animations are drawn at), the artist's alignment inside each column is kept, each row stands on the ground line.
idle: each frame x4 (16), ko: 4 frames spread over 9 (last one held), victory: each frame x4 (16). attack (the bite): assets/source/leech_bite_sheet.webp, one row of 8. Run tools/sprite_scale_check.py afterwards."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
CW, CH, CX, BASE, IDLE_W = 200, 104, 82, 96, 121
def frames(path='assets/source/leech_sheet_v2.webp', nrows=3, per=4):
    src = np.array(Image.open(path).convert('RGBA')).astype(int)
    rgb = src[:, :, :3]; bg = src[:, :, 3] <= 128                                                                   # the sheet has a real transparent background
    ink, k = ndi.label(~bg); area = ndi.sum(~bg, ink, range(1, k + 1)); boxes = ndi.find_objects(ink)
    big = sorted([i for i in range(k) if area[i] > 5000], key=lambda i: (boxes[i][0].stop // 200 if nrows > 1 else 0, boxes[i][1].start))
    assert len(big) == nrows * per, 'expected %d creatures, found %d' % (nrows * per, len(big))
    out = []
    for i in big:
        sl = boxes[i]; a = np.dstack([rgb[sl], np.where(ink[sl] == i + 1, 255, 0)]).astype(np.uint8); out.append((a, sl[1].start, sl[0].stop))
    return [sorted(out[r * per:r * per + per], key=lambda f: f[1]) for r in range(nrows)]
def shrink(a, sc):
    w, h = max(1, round(a.shape[1] * sc)), max(1, round(a.shape[0] * sc))
    pm = a.astype(float); pm[:, :, :3] *= pm[:, :, 3:] / 255                                                       # premultiplied, so transparent pixels never bleed into the edge
    s = np.array([np.array(Image.fromarray(pm[:, :, c].astype(np.float32), 'F').resize((w, h), Image.BOX)) for c in range(4)]).transpose(1, 2, 0)
    al = s[:, :, 3]; col = np.clip(s[:, :, :3] / np.maximum(al, 1)[:, :, None] * 255, 0, 255)
    return Image.fromarray(np.dstack([col, np.where(al > 110, 255, 0)]).astype(np.uint8), 'RGBA')
def save(name, sheet):
    sheet.save('assets/sprites/leech/%s.png' % name); bgim = Image.new('RGBA', sheet.size, (40, 40, 50, 255)); bgim.alpha_composite(sheet); bgim.save('docs/leech_%s.png' % name)
def strip(path, name, n):
    """a one-row strip: its first frame is the standing pose (IDLE_W wide), the artist's alignment inside each column is kept"""
    row = frames(path, 1, n)[0]; sc = IDLE_W / row[0][0].shape[1]; pitch = np.mean([(row[c][1] - row[0][1]) / c for c in range(1, n)])
    x0 = row[0][1]; base = max(f[2] for f in row); sheet = Image.new('RGBA', (CW * n, CH), (0, 0, 0, 0))
    for k, (a, x, bottom) in enumerate(row):
        img = shrink(a, sc); px = int(round(CX - IDLE_W / 2 + (x - x0 - k * pitch) * sc)); py = int(round(BASE - (base - bottom) * sc)) - img.height
        assert px >= 0 and py >= 0 and px + img.width <= CW, (name, k, px, py, img.size)
        sheet.alpha_composite(img, (k * CW + px, py))
    save(name, sheet); print(name, 'scale', round(sc, 3))
def main():
    rows = frames(); sc = IDLE_W / rows[0][0][0].shape[1]
    pitch = np.mean([(rows[0][c][1] - rows[0][0][1]) / c for c in (1, 2, 3)])
    x0 = rows[0][0][1]; left = CX - IDLE_W / 2
    for name, row, order in (('idle', 0, [k for k in range(4) for _ in range(4)]), ('ko', 1, [0, 0, 1, 1, 2, 2, 3, 3, 3]), ('victory', 2, [k for k in range(4) for _ in range(4)])):
        base = max(f[2] for f in rows[row]); sheet = Image.new('RGBA', (CW * len(order), CH), (0, 0, 0, 0))
        for i, k in enumerate(order):
            a, x, bottom = rows[row][k]; img = shrink(a, sc)
            px = int(round(left + (x - x0 - k * pitch) * sc)); py = int(round(BASE - (base - bottom) * sc)) - img.height
            assert px >= 0 and py >= 0 and px + img.width <= CW, (name, k, px, py, img.size)
            sheet.alpha_composite(img, (i * CW + px, py))
        out = sheet                                                                                                 # no palette reduction: it dulled the small bright eyes
        save(name, out)
    print('scale', round(sc, 3), 'pitch', round(float(pitch), 1))
    strip('assets/source/leech_bite_sheet.webp', 'attack', 8)
if __name__ == '__main__': main()
