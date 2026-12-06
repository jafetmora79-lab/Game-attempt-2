"""Cuts a floor's monster sheet (6 columns x 3 rows on magenta) into assets/expedition/monsters_l<N>.png + data/expedition_monsters.js.
Rows: boss, predator, scavenger. Columns: down, side A, side B, up, side attack, side stunned (side poses face right; the game mirrors them).
The boss is written 4 times, with 3, 2, 1 and 0 of its glowing organs left: a cut organ turns into a dark socket. Output pixels are screen pixels."""
import numpy as np
from PIL import Image
from scipy import ndimage

LEVELS = {1: 'assets/source/chatgpt/monsters_l1.webp'}
POSES = ['down', 'a', 'b', 'up', 'attack', 'stun']
SIZE = {'boss': ('w', 74), 'predator': ('h', 46), 'scavenger': ('w', 27)}   # screen px of the first side pose; every pose of a monster uses the same factor
OUTLINE = (10, 8, 10)


def cut(path):
    a = np.array(Image.open(path).convert('RGB')).astype(int)
    solid = ~((a[:, :, 0] > 170) & (a[:, :, 1] < 110) & (a[:, :, 2] > 170))
    solid = ndimage.binary_opening(solid)
    pink = (a[:, :, 0] - a[:, :, 1] > 60) & (a[:, :, 2] - a[:, :, 1] > 60) & (a[:, :, 0] > 60)     # magenta blended into the outline
    solid &= ~(pink & ndimage.binary_dilation(~solid, iterations=4))
    lab, _ = ndimage.label(solid, np.ones((3, 3)))
    cw, ch = a.shape[1] / 6.0, a.shape[0] / 3.0
    cells = {}
    for i, sl in enumerate(ndimage.find_objects(lab)):
        m = lab[sl] == i + 1
        if m.sum() < 150: continue
        cy, cx = (sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2
        cells.setdefault((int(cy / ch), int(cx / cw)), []).append((sl, i + 1))
    out = {}
    for key, parts in cells.items():                     # a drip or claw that is not connected belongs to the cell it sits in
        y0 = min(p[0][0].start for p in parts); y1 = max(p[0][0].stop for p in parts)
        x0 = min(p[0][1].start for p in parts); x1 = max(p[0][1].stop for p in parts)
        m = np.isin(lab[y0:y1, x0:x1], [p[1] for p in parts])
        out[key] = np.dstack([a[y0:y1, x0:x1], m * 255]).astype(np.uint8)
    assert len(out) == 18, 'expected 18 poses, found %d' % len(out)
    return out


def organs(im):
    """the glowing organs of a boss pose: one mask per organ, ordered rear first (left, or top in the front / back views)"""
    r, g, b = [im[:, :, i].astype(int) for i in range(3)]
    cyan = (b > 170) & (g > 110) & (r < 130) & (b - r > 90) & (im[:, :, 3] > 0)
    cyan = ndimage.binary_fill_holes(ndimage.binary_closing(cyan, iterations=7))
    cyan = ndimage.binary_dilation(cyan, iterations=5) & ((b - r > 40) | cyan | ((r > 180) & (g > 220) & (b > 220) & ndimage.binary_dilation(cyan, iterations=2)))
    lab, k = ndimage.label(cyan)
    blobs = [lab == i + 1 for i in range(k)]
    return [m for m in blobs if m.sum() > 500]


def damaged(im, left, pose):
    blobs = organs(im)
    vertical = pose in ('down', 'up')
    blobs.sort(key=lambda m: np.argwhere(m)[:, 0 if vertical else 1].mean())
    n = len(blobs)
    lit = 0 if left == 0 else max(1, min(n, left - (3 - n)))
    out = im.copy()
    for m in blobs[:n - lit]:
        lum = im[:, :, :3][m].mean(1) / 255.0                 # keep the shading, swap the glow for raw dark flesh
        out[m, :3] = np.stack([30 + 90 * lum, 6 + 24 * lum, 14 + 30 * lum], 1).astype(np.uint8)
    return out


def shrink(im, f, pal):
    """pixel-art reduction: every output pixel takes the most common palette colour of its block, so edges stay hard (no blur)"""
    h, w = im.shape[:2]
    oh, ow = max(1, round(h * f)), max(1, round(w * f))
    idx = np.array(Image.fromarray(im[:, :, :3]).quantize(palette=pal, dither=Image.NONE))
    rgb = np.array(pal.getpalette()[:768]).reshape(-1, 3)
    dark = rgb.sum(1) < 90
    solid = im[:, :, 3] > 0
    out = np.zeros((oh, ow, 4), np.uint8)
    for y in range(oh):
        ya, yb = int(y / f), max(int(y / f) + 1, int((y + 1) / f))
        for x in range(ow):
            xa, xb = int(x / f), max(int(x / f) + 1, int((x + 1) / f))
            m = solid[ya:yb, xa:xb]
            if m.size == 0 or m.mean() < 0.45: continue
            n = np.bincount(idx[ya:yb, xa:xb][m], minlength=256)
            d = n[:len(dark)][dark].sum()
            out[y, x, :3] = OUTLINE if d > 0.4 * n.sum() else rgb[n.argmax()]
            out[y, x, 3] = 255
    return out


def grime(im, kind):
    """the horror pass on a finished frame: colder and darker, lit from above, a dark inner edge, and blood. The glowing organs stay bright.
    The blood pattern is seeded per monster and placed relative to the frame, so it stays put between poses."""
    h, w = im.shape[:2]
    solid = im[:, :, 3] > 0
    c = im[:, :, :3].astype(float)
    glow = solid & (c[:, :, 2] - c[:, :, 0] > 70) & (c[:, :, 2] > 150)
    line = solid & (c.sum(2) < 60)
    skin = solid & ~line & ~glow
    pale = skin & (c[:, :, 0] > 215) & (c[:, :, 1] > 185)                                      # eyes, teeth and claw tips keep their shine
    lum = c.mean(2, keepdims=True)
    c = np.where(skin[:, :, None], lum + (c - lum) * np.where(c[:, :, :1] - c[:, :, 2:] > 50, 1.0, 0.7), c)      # drain the pale skin, keep the reds
    c[skin] *= (0.86, 0.82, 0.86)
    rng = np.random.RandomState({'boss': 7, 'predator': 11, 'scavenger': 23}[kind])
    blood = np.zeros((h, w), int)
    for _ in range({'boss': 34, 'predator': 16, 'scavenger': 8}[kind]):
        u, v, size, drip = rng.rand(), rng.rand() * 0.85, rng.randint(0, 3), rng.randint(0, 5)
        x, y, tone = int(u * (w - 1)), int(v * (h - 1)), 1 + rng.randint(0, 2)
        blood[y, x] = tone
        for _ in range(size * 3):
            blood[min(h - 1, max(0, y + rng.randint(-1, 2))), min(w - 1, max(0, x + rng.randint(-1, 2)))] = tone
        if size == 2: blood[y:min(h, y + drip + 1), x] = tone
    for tone, col in ((1, (112, 8, 16)), (2, (66, 2, 10))):
        c[skin & (blood == tone)] = col
    grain = rng.rand(h, w)
    c[skin & (grain < 0.07)] *= 0.62                                                              # pitted, frostbitten skin
    shade = np.linspace(1.1, 0.68, h)[:, None]                                                   # light from above
    c[skin] *= np.repeat(shade, w, 1)[skin][:, None]
    edge = skin & ndimage.binary_dilation(line | ~solid)
    c[edge & ~np.roll(~solid | line, 1, 0)] *= 0.74
    c[pale & (blood == 0)] = im[:, :, :3][pale & (blood == 0)] * np.array((0.95, 0.86, 0.74))
    out = im.copy()
    out[:, :, :3] = np.clip(c, 0, 255).astype(np.uint8)
    return out


def crumple(im, angle):
    """a side pose that has given way: flattened, spread and tipped onto its face"""
    pic = Image.fromarray(im, 'RGBA')
    pic = pic.resize((int(pic.width * 1.08), int(pic.height * 0.74)), Image.NEAREST).rotate(-angle, Image.NEAREST, expand=True)
    return np.array(pic.crop(pic.getbbox()))


def build():
    frames, meta = [], {}
    for level, path in LEVELS.items():
        cells = cut(path)
        px_ = np.concatenate([c[:, :, :3][c[:, :, 3] > 0] for c in cells.values()])          # palette from the monsters only, never the magenta
        pal = Image.fromarray(px_[None, ::3, :]).quantize(colors=48, method=Image.MEDIANCUT, dither=Image.NONE)
        meta[level] = {}
        for row, kind in enumerate(('boss', 'predator', 'scavenger')):
            axis, px = SIZE[kind]
            ref = cells[(row, 1)]
            f = px / float(ref.shape[1] if axis == 'w' else ref.shape[0])
            def add(name, im):
                frames.append((level, kind, name, grime(shrink(im, f, pal), kind)))
            for col, pose in enumerate(POSES[:5]):                    # the sheet's own "stunned" column is not used: it looks like napping
                for left in ((3, 2, 1, 0) if kind == 'boss' else (None,)):
                    if left is None: add(pose, cells[(row, col)])
                    else: add(pose + str(left), damaged(cells[(row, col)], left, pose))
            if kind == 'boss':
                for left in (3, 2, 1, 0):                             # knocked down: crumpled nose first, maw gaping, then a gasp
                    add('stun' + str(left), crumple(damaged(cells[(row, 4)], left, 'attack'), 11))
                    add('gasp' + str(left), crumple(damaged(cells[(row, 1)], left, 'a'), 8))
                add('dead', np.flipud(damaged(cells[(row, 1)], 0, 'a')))
            else:                                                     # knocked onto its back, legs kicking
                add('stun', np.flipud(cells[(row, 1)]))
                add('gasp', np.flipud(cells[(row, 2)]))
    W = 512; x = y = rowh = 0; place = []
    for fr in frames:
        h, w = fr[3].shape[:2]
        if x + w + 1 > W: x = 0; y += rowh + 1; rowh = 0
        place.append((x, y)); x += w + 1; rowh = max(rowh, h)
    for level in LEVELS:
        mine = [(fr, p) for fr, p in zip(frames, place) if fr[0] == level]
        sheet = Image.new('RGBA', (W, y + rowh), (0, 0, 0, 0))
        for fr, p in mine:
            h, w = fr[3].shape[:2]
            sheet.paste(Image.fromarray(fr[3], 'RGBA'), p)
            meta[level].setdefault(fr[1], {})[fr[2]] = [p[0], p[1], w, h]
        sheet = sheet.crop(sheet.getbbox())
        sheet.save('assets/expedition/monsters_l%d.png' % level, optimize=True)
    import json
    with open('data/expedition_monsters.js', 'w', newline='\n') as fh:
        fh.write('/* generated by tools/build_monsters.py: monster sprite rectangles per floor (assets/expedition/monsters_l<N>.png) */\n')
        fh.write('window.BTK = window.BTK || {}; window.BTK.EXPEDITION_MONSTERS = %s;\n' % json.dumps(meta, separators=(',', ':')))
    print({l: {k: len(v) for k, v in m.items()} for l, m in meta.items()})


if __name__ == '__main__':
    build()
