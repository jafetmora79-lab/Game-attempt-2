"""The user's Myceliarch sheet (assets/source/myceliarch_sheet.webp: transparent, 5 rows of 8 = idle / walk / jump / high attack / low attack; it faces LEFT, so it is mirrored).
retreat = the walk backwards, landing = the last two jump frames.
assets/source/myceliarch_sheet2.webp: bite, standing block, low block, damage, crouch.
assets/source/myceliarch_sheet3.webp: spore overload + exhaustion (special1), toxic discharge (special2), mycelium snare, unstable mutation. The older sheets that none of the user's art replaces are only padded to the wider cell.
Run after tools/anim/myceliarch.py. usage (from the repo root): python tools/anim/myceliarch_import.py"""
import glob, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from leech_import import shrink
OUT = 'assets/sprites/myceliarch/'
OLD_W, CW, CH, CX, BASE, SC, PITCH = 190, 260, 150, 130, 138, 1.13, 1500 / 8
ROWS = ['idle', 'walk', 'jump', 'high', 'low']
def cut():
    src = np.array(Image.open('assets/source/myceliarch_sheet.webp').convert('RGBA'))
    ink = src[:, :, 3] > 128; lab, k = ndi.label(ink); area = ndi.sum(ink, lab, range(1, k + 1)); box = ndi.find_objects(lab)
    body = [i for i in range(k) if area[i] > 1500]; assert len(body) == 40, len(body)
    mid = lambda s: ((s[1].start + s[1].stop) / 2, (s[0].start + s[0].stop) / 2)
    parts = {i: [i] for i in body}
    for j in range(k):                                    # spores and slime drops belong to the nearest body of their row (they fly ahead of it, on its left)
        if j in parts or area[j] < 6: continue
        x, y = mid(box[j])
        gap = lambda i: max(box[i][1].start - x, 0, x - box[i][1].stop) + max(box[i][0].start - y, 0, y - box[i][0].stop)
        parts[min(body, key=gap)].append(j)
    rows = [sorted([i for i in body if int(mid(box[i])[1] // 101) == r], key=lambda i: box[i][1].start) for r in range(5)]
    assert all(len(r) == 8 for r in rows), [len(r) for r in rows]
    out = []
    for row in rows:
        fr = []
        for i in row:
            y0 = min(box[j][0].start for j in parts[i]); y1 = max(box[j][0].stop for j in parts[i]); x0 = min(box[j][1].start for j in parts[i]); x1 = max(box[j][1].stop for j in parts[i])
            m = np.isin(lab[y0:y1, x0:x1], [j + 1 for j in parts[i]]); a = src[y0:y1, x0:x1].copy(); a[:, :, 3] = np.where(m, 255, 0)
            fr.append((a, x0, x1, y1, box[i]))
        out.append(fr)
    return out
def build(row):
    first = row[0][4]; ref = (first[1].start + first[1].stop) / 2; ground = max(f[4][0].stop for f in row); cells = []
    for k, (a, x0, x1, y1, _) in enumerate(row):
        img = shrink(a[:, ::-1], SC); px = int(round(CX + (ref + k * PITCH - x1) * SC)); py = int(round(BASE - (ground - y1) * SC)) - img.height
        assert -1 <= px and 0 <= py and px + img.width <= CW + 1, (k, px, py, img.size)
        c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); c.paste(img, (px, py), img); cells.append(c)
    return cells
# second sheet (same size and facing): bite / standing block / low block / damage / crouch, 8 drawn per row; the frames used are the user's counts
ROWS2 = [('attack', [1, 2, 3, 4, 5, 6]), ('block', [1, 2, 3, 4]), ('lowblock', [2, 3, 4, 5]), ('hit', [2, 3, 4, 5]), ('crouch', [1, 2, 3, 4])]
def second():
    src = np.array(Image.open('assets/source/myceliarch_sheet2.webp').convert('RGBA'))
    ink = src[:, :, 3] > 128; ink[349, :] = False        # the tall recoil frame touches the low block above it
    lab, k = ndi.label(ink); area = ndi.sum(ink, lab, range(1, k + 1)); box = ndi.find_objects(lab)
    body = [i for i in range(k) if area[i] > 1200]; assert len(body) == 40, len(body)
    body.sort(key=lambda i: box[i][0].stop)
    out = {}
    for (name, use), r in zip(ROWS2, range(5)):
        row = sorted(body[r * 8:r * 8 + 8], key=lambda i: box[i][1].start)
        ground = max(box[i][0].stop for i in row); w0 = box[row[0]][1].stop - box[row[0]][1].start; cells = []
        for k_ in use:
            i = row[k_]; sl = box[i]; a = src[sl].copy(); a[:, :, 3] = np.where(lab[sl] == i + 1, 255, 0)
            img = shrink(a[:, ::-1], SC); px = int(round(CX - w0 * SC / 2)); py = int(round(BASE - (ground - sl[0].stop) * SC)) - img.height   # every frame stands on the same back foot
            assert 0 <= py and px + img.width <= CW, (name, k_, px, py, img.size)
            c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); c.paste(img, (px, py), img); cells.append(c)
        out[name] = cells
    return out
# third sheet (drawn a little narrower, hence its own scale): spore overload / mycelium snare / toxic discharge / unstable mutation / exhaustion
SC3 = 1.16
def third():
    src = np.array(Image.open('assets/source/myceliarch_sheet3.webp').convert('RGBA'))
    ink = src[:, :, 3] > 128; lab, k = ndi.label(ink); area = ndi.sum(ink, lab, range(1, k + 1)); box = ndi.find_objects(lab)
    body = sorted([i for i in range(k) if area[i] > 1200], key=lambda i: box[i][0].stop); assert len(body) == 40, len(body)
    rows = []
    for r in range(5):
        row = sorted(body[r * 8:r * 8 + 8], key=lambda i: box[i][1].start)
        ground = max(box[i][0].stop for i in row); w0 = box[row[0]][1].stop - box[row[0]][1].start; cells = []
        for i in row:
            sl = box[i]; a = src[sl].copy(); a[:, :, 3] = np.where(lab[sl] == i + 1, 255, 0)
            img = shrink(a[:, ::-1], SC3); px = int(round(CX - w0 * SC3 / 2)); py = int(round(BASE - (ground - sl[0].stop) * SC3)) - img.height
            assert 0 <= py and px + img.width <= CW, (r, px, py, img.size)
            c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); c.paste(img, (px, py), img); cells.append(c)
        rows.append(cells)
    over, snare, discharge, mutation, tired = rows
    # SPORE OVERLOAD (14): gather, rise, burst (frames 5-6 are the hit), settle, then the exhaustion row as the long recovery
    return {'special1': [over[i] for i in (0, 1, 7, 2, 3, 4, 4, 5)] + tired[2:8], 'special2': discharge, 'snare': snare, 'mutation': mutation}
def save(name, cells):
    s = Image.new('RGBA', (CW * len(cells), CH), (0, 0, 0, 0))
    for i, c in enumerate(cells): s.paste(c, (i * CW, 0))
    s.save(OUT + name + '.png'); print(name, len(cells))
if __name__ == '__main__':
    import re
    counts = {m.group(1): int(m.group(2)) for m in re.finditer(r'(\w+): \{ frames: (\d+)', open('data/myceliarch.js').read())}
    new = {n: build(r) for n, r in zip(ROWS, cut())}
    new['retreat'] = new['walk'][::-1]; new['landing'] = [new['jump'][6]] * 3 + [new['jump'][7]] * 3
    new.update(second()); new.update(third())
    done = set(new)
    for f in glob.glob(OUT + '*.png'):                    # older drawings: same pixels, wider cell
        name = os.path.basename(f)[:-4]
        if name in done: continue
        im = Image.open(f).convert('RGBA'); n = counts[name]
        if im.width == n * CW: continue
        assert im.width == n * OLD_W, (name, im.width, n)
        cells = []
        for i in range(n):
            c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); c.paste(im.crop((i * OLD_W, 0, (i + 1) * OLD_W, CH)), ((CW - OLD_W) // 2, 0)); cells.append(c)
        save(name, cells)
    for name, cells in new.items(): save(name, cells)
