"""The Sovereign's float (walk/retreat/run) and final-defeat (ko) sheets from the owner's art -> game strips.
4 x 3 sheets, 12 frames, native facing RIGHT. Same colour match and outline as special_import.py. Run from the repo root: python tools/anim/sov_strip_import.py"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import numpy
from PIL import Image
import special_import as S

OUT = 'assets/sprites/sovereign/'; CW, CH = 170, 150; CX = 85.5; GROUND = 142; FLOAT = 2
JOBS = {'down': ('sovereign_down_round.webp', False), 'walk': ('sovereign_float_walk.webp', True), 'ko': ('sovereign_defeat_final.webp', False)}


def build(anim, src, floating):
    sheet = Image.open('assets/source/' + src).convert('RGB'); cols, rows = 4, 3
    art = S.mask_magenta(sheet); cells = S.blobs(art, cols, rows); ROW = sheet.height / float(rows)
    idle_img = Image.open(OUT + 'idle.png').convert('RGBA'); stand = idle_img.crop((0, 0, CW, CH)); ib = stand.getbbox()
    palette = []
    for n, c in idle_img.getcolors(1 << 20):
        if c[3] > 200 and c[:3] not in palette: palette.append(c[:3])
    palette += [(74, 6, 14), (112, 10, 22), (150, 18, 32), (188, 34, 46), (232, 214, 176), (205, 172, 126), (255, 255, 255), (255, 200, 150), (255, 90, 70)]
    PAL = numpy.array(palette, dtype='int64'); cache = {}

    def nearest(c):
        if c not in cache:
            d = 2 * (PAL[:, 0] - c[0]) ** 2 + 4 * (PAL[:, 1] - c[1]) ** 2 + 3 * (PAL[:, 2] - c[2]) ** 2; cache[c] = palette[int(d.argmin())]
        return cache[c]

    def piece(key):
        pts = cells[key]; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
        out = Image.new('RGBA', (box[2] - box[0], box[3] - box[1])); s = art.load(); d = out.load()
        for x, y in pts: d[x - box[0], y - box[1]] = s[x, y]
        return out, box

    first, _ = piece((0, 0)); K = (((ib[2] - ib[0]) * (ib[3] - ib[1])) / float(first.width * first.height)) ** 0.5
    lut = S.tone_table(S.shrink(first, K), stand)

    def finish(im):
        p = im.load(); w, h = im.size
        for y in range(h):
            for x in range(w):
                if p[x, y][3]:
                    r, g, b = p[x, y][:3]
                    if r > 235 and g > 200 and b > 190: p[x, y] = (255, 255, 255, 255); continue      # the white-hot core stays white
                    p[x, y] = nearest((lut[0][r], lut[1][g], lut[2][b])) + (255,)
        return im

    frames = []; bottoms = []
    for n in range(12):
        im, box = piece((n // cols, n % cols)); frames.append(im); bottoms.append(box[3] - (n // cols) * ROW)
    top = max(bottoms); strip = Image.new('RGBA', (CW * 12, CH))
    for n, im in enumerate(frames):
        small = finish(S.shrink(im, K)); a = numpy.array(small)
        tan = (a[..., 3] > 0) & (a[..., 0] > 200) & (a[..., 1] > 150); xs = numpy.nonzero(tan)[1]
        cx = xs.mean() if len(xs) > 20 else small.width / 2.0
        x = round(CX - cx); rise = round((top - bottoms[n]) * K * 0.15) if floating else 0
        y = GROUND - small.height - (FLOAT + rise if floating else 0)
        if x < 0 or x + small.width > CW or y < 0: print('  %s frame %d clipped: x %d..%d y %d' % (anim, n + 1, x, x + small.width, y))
        cell = Image.new('RGBA', (CW, CH)); cell.alpha_composite(small, (max(0, min(CW - small.width, x)), max(0, y))); strip.alpha_composite(cell, (n * CW, 0))
    print(anim, 'scale %.3f' % K); return strip


def lean(strip, deg, dx=0):
    """tilt every frame about the feet: negative leans the head forward (right), positive leans it back"""
    out = Image.new('RGBA', strip.size)
    for i in range(strip.width // CW):
        c = strip.crop((i * CW, 0, (i + 1) * CW, CH)).rotate(deg, resample=Image.NEAREST, center=(CX, GROUND - 2)); cell = Image.new('RGBA', (CW, CH)); cell.alpha_composite(c, (max(0, dx), 0), (max(0, -dx), 0, CW - max(0, dx), CH)); out.alpha_composite(cell, (i * CW, 0))
    return out


def pick(strip, order, W=CW):
    out = Image.new('RGBA', (W * len(order), CH))
    for i, n in enumerate(order): out.alpha_composite(strip.crop((n * W, 0, (n + 1) * W, CH)), (i * W, 0))
    return out


def gem():
    """the gem tearing out of the final heap: 8 frames, 4 x 2, one common scale and placement taken from the end of the `ko` strip"""
    sheet = Image.open('assets/source/sovereign_gem_break.webp').convert('RGB'); art = S.mask_magenta(sheet); cw, ch = sheet.width // 4, sheet.height // 2
    ko = numpy.array(Image.open(OUT + 'ko.png').convert('RGBA'))[:, 11 * CW:12 * CW]; kx = numpy.nonzero(ko[..., 3] > 0)[1]; kb = numpy.nonzero(ko[..., 3] > 0)[0].max()
    f0 = art.crop((0, 0, cw, ch)); b0 = f0.getbbox(); K = (kx.max() - kx.min() + 1) / float(b0[2] - b0[0])
    stand = Image.open(OUT + 'idle.png').convert('RGBA').crop((0, 0, CW, CH)); lut = S.tone_table(S.shrink(f0.crop(b0), K), stand)
    idle_img = Image.open(OUT + 'idle.png').convert('RGBA'); palette = []
    for n, c in idle_img.getcolors(1 << 20):
        if c[3] > 200 and c[:3] not in palette: palette.append(c[:3])
    palette += [(74, 6, 14), (112, 10, 22), (150, 18, 32), (188, 34, 46), (232, 214, 176), (205, 172, 126), (255, 255, 255), (255, 200, 150), (255, 90, 70)]
    PAL = numpy.array(palette, dtype='int64')
    def nearest(c):
        d = 2 * (PAL[:, 0] - c[0]) ** 2 + 4 * (PAL[:, 1] - c[1]) ** 2 + 3 * (PAL[:, 2] - c[2]) ** 2; return palette[int(d.argmin())]
    ox = round((kx.min() + kx.max()) / 2.0 - (b0[0] + b0[2]) / 2.0 * K); oy = kb + 1 - round(b0[3] * K)
    strip = Image.new('RGBA', (CW * 8, CH))
    for n in range(8):
        small = S.shrink(art.crop(((n % 4) * cw, (n // 4) * ch, (n % 4 + 1) * cw, (n // 4 + 1) * ch)), K); p = small.load()
        for y in range(small.height):
            for x in range(small.width):
                if p[x, y][3]:
                    r, g, b = p[x, y][:3]; p[x, y] = ((255, 255, 255, 255) if r > 235 and g > 200 and b > 190 else nearest((lut[0][r], lut[1][g], lut[2][b])) + (255,))
        cell = Image.new('RGBA', (CW, CH)); cell.alpha_composite(small, (ox, oy)) if oy >= 0 and ox >= 0 else print('gem frame', n, 'offset', ox, oy); strip.alpha_composite(cell, (n * CW, 0))
    strip.save(OUT + 'gem.png'); print('gem scale %.3f offset %d,%d' % (K, ox, oy))


# chest-core landmark of every transition frame, in the source cell (443 px), found by hand and refined on the gem's red pixels; the crown gem and the pelvis were used to check proportions
CHEST = {'sovereign_float_transition_v2.webp': [(249, 149), (257, 159), (282, 167), (335, 176), (338, 189), (302, 179), (262, 157), (252, 148)],
         'sovereign_retreat_transition_v2.webp': [(246, 149), (222, 144), (181, 141), (140, 149), (146, 151), (169, 150), (235, 148), (245, 152)]}
IDLE_CHEST = (98, 58)      # the idle's chest core in its cell
SCALE = 0.341              # one scale for every frame: idle crown-to-chest 23 px over the source's 67 px


def transition(src, names, W=CW, shift=0):
    """idle <-> float transitions: 8 frames, 4 x 2. Frames 1-4 start the float, 5-8 end it. One scale for all frames; every frame is placed by its chest core, never by its bounding box"""
    sheet = Image.open('assets/source/' + src).convert('RGB'); art = S.mask_magenta(sheet); cw, ch = sheet.width // 4, sheet.height // 2
    idle_img = Image.open(OUT + 'idle.png').convert('RGBA'); stand = idle_img.crop((0, 0, CW, CH))
    f0 = art.crop((0, 0, cw, ch)); b0 = f0.getbbox(); K = SCALE
    lut = S.tone_table(S.shrink(f0.crop(b0), K), stand); palette = []
    for n, c in idle_img.getcolors(1 << 20):
        if c[3] > 200 and c[:3] not in palette: palette.append(c[:3])
    palette += [(74, 6, 14), (112, 10, 22), (150, 18, 32), (188, 34, 46), (232, 214, 176), (205, 172, 126), (255, 255, 255), (255, 200, 150), (255, 90, 70)]
    PAL = numpy.array(palette, dtype='int64')
    def nearest(c):
        d = 2 * (PAL[:, 0] - c[0]) ** 2 + 4 * (PAL[:, 1] - c[1]) ** 2 + 3 * (PAL[:, 2] - c[2]) ** 2; return palette[int(d.argmin())]
    strip = Image.new('RGBA', (W * 8, CH))
    for n in range(8):
        cell_src = art.crop(((n % 4) * cw, (n // 4) * ch, (n % 4 + 1) * cw, (n // 4 + 1) * ch)); small = S.shrink(cell_src, K); p = small.load()
        for y in range(small.height):
            for x in range(small.width):
                if p[x, y][3]:
                    r, g, b = p[x, y][:3]; p[x, y] = ((255, 255, 255, 255) if r > 235 and g > 200 and b > 190 else nearest((lut[0][r], lut[1][g], lut[2][b])) + (255,))
        sx, sy = CHEST[src][n]; ox = IDLE_CHEST[0] + shift - round(sx * K); oy = IDLE_CHEST[1] - round(sy * K)
        a = numpy.array(small)[..., 3] > 0; xs = numpy.nonzero(a.any(0))[0]; ys = numpy.nonzero(a.any(1))[0]
        if xs.min() + ox < 0 or xs.max() + ox >= W or ys.min() + oy < 0 or ys.max() + oy >= CH: print(src, 'frame', n + 1, 'clipped', xs.min() + ox, xs.max() + ox, ys.min() + oy, ys.max() + oy)
        cell = Image.new('RGBA', (W, CH)); cell.alpha_composite(small, (max(0, ox), max(0, oy)), (max(0, -ox), max(0, -oy), small.width, small.height)); strip.alpha_composite(cell, (n * W, 0))
    pick(strip, [0, 1, 2, 3], W).save(OUT + names[0] + '.png'); pick(strip, [4, 5, 6, 7], W).save(OUT + names[1] + '.png'); print(src, 'scale %.3f' % K)


if __name__ == '__main__':
    w = build('walk', *JOBS['walk']); lean(w, -4).save(OUT + 'walk.png')
    lean(pick(w, list(range(11, -1, -1))), 2, 6).save(OUT + 'retreat.png')      # floating backwards: the same cycle in reverse
    lean(pick(w, [0, 2, 3, 5, 6, 8, 9, 11]), -7).save(OUT + 'run.png')
    build('ko', *JOBS['ko']).save(OUT + 'ko.png')
    build('down', *JOBS['down']).save(OUT + 'down.png')
    gem()
    transition('sovereign_float_transition_v2.webp', ('start', 'stop'), 230, 20)
    transition('sovereign_retreat_transition_v2.webp', ('rstart', 'rstop'), 230, 20)
